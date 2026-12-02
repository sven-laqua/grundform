// Checks the palette and prints the numbers its rules rest on: `node scripts/check.mjs`.
// 1. Contrast of every ramp step on Grundform's six surfaces.
// 2. Chart colours (viz.chart): how far apart the series stay in full colour and for the three
//    kinds of colour blindness (Machado 2009, full severity), as distance in OKLab. Greyscale is
//    the lightness gap between the first-tier series, which the marker shapes back up.
// 3. The helper search: every green and purple hue at the helper step, against blue, red and ink
//    on both grounds; the pair kept is the one whose closest pair, under every view, is furthest apart.
// 4. Scales (viz.sequential, viz.diverging): how far apart neighbouring classes stay under every view.
// 5. The v0.1.0 chart order, to show why orange left it.
// Benchmarks are the Laqua Studio palette v0.4's own figures, measured with this script on
// 2026-12-02. That palette is private, so only its numbers are kept here.
import { atLuminance, contrast, deltaE, hexToOklab, hexToOklch, seenAs, VIEWS } from './colour.mjs';
import { LADDER, SOURCES } from './ramps.mjs';
import { entries, loadTokens, rampsOf, resolver } from './tokens.mjs';

const t = loadTokens(), c = t.color, resolve = resolver(t), R = rampsOf(t);
const views = [null, ...Object.keys(VIEWS)];
const viewName = v => v ?? 'full colour';
const f2 = x => x.toFixed(2), f3 = x => x.toFixed(3);
const BENCH = {
  chart: { worst: 0.100, grey: { light: 0.178, dark: 0.124 } },
  sequential: 0.059, // v0.4's weakest kept neighbour pair
  diverging: { kept: 0.112, dropped: 0.054 }, // its seven-class set on dark, and the nine it dropped
};
const FLOOR = 0.055; // just above the set v0.4 dropped; anything lower is flagged

// ---- 1. Contrast per step ----
const surfaces = {
  'paper bg': c.light.bg.$value, 'surface': c.light.surface.$value, 'surface-2': c.light['surface-2'].$value,
  'black bg': c.dark.bg.$value, 'surface ': c.dark.surface.$value, 'surface-2 ': c.dark['surface-2'].$value,
};
console.log('1. Contrast of each step (lowest across hues). Text needs 4.5, marks and large text 3.\n');
console.log('step  ' + Object.keys(surfaces).map(g => g.padStart(10)).join(''));
LADDER.forEach((_, i) => {
  const row = Object.values(surfaces).map(g => Math.min(...Object.values(R).map(r => contrast(r[i], g))));
  console.log(String(i + 1).padStart(4) + '  ' + row.map(x => (f2(x) + (x >= 4.5 ? ' T' : x >= 3 ? ' M' : '  ')).padStart(10)).join(''));
});
console.log('      T = passes for text, M = passes for marks and large text only\n');

// ---- 2. Chart sets ----
const NAMES = ['blue', 'red', 'ink', 'green', 'purple'];
const ground = { light: c.light.bg.$value, dark: c.dark.bg.$value };
const chartOf = mode => resolve(c.viz.chart[mode].$value).map((hex, i) => [NAMES[i], hex]);
function separation(series, bg) {
  const out = {};
  for (const v of views) {
    let min = Infinity, pair = '';
    for (let i = 0; i < series.length; i++) for (let j = i + 1; j < series.length; j++) {
      const d = deltaE(seenAs(series[i][1], v), seenAs(series[j][1], v));
      if (d < min) { min = d; pair = `${series[i][0]}–${series[j][0]}`; }
    }
    out[viewName(v)] = { min, pair };
  }
  const first = series.slice(0, 3).map(([, h]) => hexToOklab(h)[0]);
  out.grey = Math.min(...first.flatMap((a, i) => first.slice(i + 1).map(b => Math.abs(a - b))));
  out.onGround = Math.min(...series.map(([, h]) => contrast(h, bg)));
  return out;
}
const worst = s => Math.min(...views.map(v => s[viewName(v)].min));
const line = (label, s) => console.log(`   ${label.padEnd(8)}` + views.map(v => `${viewName(v)} ${f3(s[viewName(v)].min)} (${s[viewName(v)].pair})`.padEnd(32)).join('')
  + `grey gap ${f3(s.grey)}  lowest contrast on ground ${f2(s.onGround)}`);

console.log('2. Chart colours (viz.chart): closest pair under each view, as distance in OKLab.');
console.log(`   v0.4's own set: closest pair ${f3(BENCH.chart.worst)}, grey gap ${f3(BENCH.chart.grey.light)} on paper and ${f3(BENCH.chart.grey.dark)} on dark.\n`);
const sep = { light: separation(chartOf('light'), ground.light), dark: separation(chartOf('dark'), ground.dark) };
line('paper', sep.light);
line('black', sep.dark);
const sameStep = Math.abs(hexToOklab(R.blue[5])[0] - hexToOklab(R.red[5])[0]);
console.log(`   Why blue is step 8 on black: blue 6 and red 6, nearest today's dark primary and accent, have a grey gap of ${f3(sameStep)}.\n`);

// ---- 3. Helper search ----
const helperStep = 6, helperChroma = SOURCES.green.chroma;
const helper = hue => atLuminance(LADDER[helperStep - 1], hue, helperChroma);
// Hue bands that still read as green and as purple. Outside them the search drifts to teal and
// lavender, which separate a little better but stop being Itten's secondaries.
const BANDS = { green: [140, 170], purple: [290, 330] };
const GREENS = Array.from({ length: 61 }, (_, i) => 120 + i), PURPLES = Array.from({ length: 71 }, (_, i) => 270 + i);
const gCache = new Map(GREENS.map(h => [h, helper(h)])), pCache = new Map(PURPLES.map(h => [h, helper(h)]));
const withHelpers = (mode, g, p) => [...chartOf(mode).slice(0, 3), ['green', g], ['purple', p]];
const score = (g, p) => Math.min(...['light', 'dark'].map(m => worst(separation(withHelpers(m, g, p), ground[m]))));
const ranked = [];
for (const gh of GREENS) for (const ph of PURPLES) ranked.push({ gh, ph, s: score(gCache.get(gh), pCache.get(ph)) });
ranked.sort((a, b) => b.s - a.s);
const at = (gh, ph) => ranked.find(r => r.gh === gh && r.ph === ph)?.s;
const inBand = (h, [lo, hi]) => h >= lo && h <= hi;
const banded = ranked.find(r => inBand(r.gh, BANDS.green) && inBand(r.ph, BANDS.purple));
const successHue = Math.round(hexToOklch(c.core.green.$value)[2]);
const withSuccess = ranked.find(r => r.gh === successHue);
const tok = { gh: SOURCES.green.hue, ph: SOURCES.purple.hue };
console.log(`3. Helper search at step ${helperStep}, chroma ${helperChroma}: worst-case distance over both grounds and all views\n`);
console.log(`   in the tokens: green ${tok.gh}°, purple ${tok.ph}°  ${f3(at(tok.gh, tok.ph))}`);
console.log(`   best within the bands (green ${BANDS.green.join('–')}°, purple ${BANDS.purple.join('–')}°): ${banded.gh}°/${banded.ph}° ${f3(banded.s)}`);
console.log(`   best unconstrained: ${ranked[0].gh}°/${ranked[0].ph}° ${f3(ranked[0].s)}, teal and lavender`);
console.log(`   v0.4's hues 165°/315° ${f3(at(165, 315))} · today's success green ${successHue}° with its best purple ${f3(withSuccess.s)}\n`);

// ---- 4. Scales ----
console.log(`4. Scales: closest neighbouring classes under every view (flagged below ${FLOOR}).`);
console.log(`   v0.4 kept sequential neighbours down to ${f3(BENCH.sequential)}; it kept a diverging midpoint at ${f3(BENCH.diverging.kept)} and dropped one at ${f3(BENCH.diverging.dropped)}.\n`);
function neighbours(cols) {
  let min = Infinity, where = '';
  for (const v of views) cols.slice(1).forEach((col, i) => {
    const d = deltaE(seenAs(cols[i], v), seenAs(col, v));
    if (d < min) { min = d; where = `classes ${i + 1}–${i + 2}, ${viewName(v)}`; }
  });
  return { min, where };
}
const report = (label, cols) => {
  const { min, where } = neighbours(cols);
  console.log(`   ${label.padEnd(30)} ${f3(min)} (${where})${min < FLOOR ? '  LOW' : ''}`);
};
for (const [hue, modes] of entries(c.viz.sequential)) for (const [mode, sets] of entries(modes))
  for (const [n, set] of entries(sets)) report(`sequential ${hue} ${mode} ${n}`, resolve(set.$value));
for (const [mode, sets] of entries(c.viz.diverging)) for (const [n, set] of entries(sets)) report(`diverging ${mode} ${n}`, resolve(set.$value));

// ---- 5. v0.1.0 chart order ----
console.log('\n5. The v0.1.0 chart order (red, blue, yellow, orange, cyan, black, grey): closest pairs\n');
const old = ['red', 'blue', 'yellow', 'orange', 'cyan'].map(n => [n, c.core[n].$value]).concat([['black', '#000000'], ['grey', c.light['ink-3'].$value]]);
for (const v of views) {
  const pairs = [];
  for (let i = 0; i < old.length; i++) for (let j = i + 1; j < old.length; j++)
    pairs.push([deltaE(seenAs(old[i][1], v), seenAs(old[j][1], v)), `${old[i][0]}–${old[j][0]}`]);
  pairs.sort((a, b) => a[0] - b[0]);
  console.log(`   ${viewName(v).padEnd(13)} ${pairs.slice(0, 3).map(([d, n]) => `${n} ${f3(d)}`).join(', ')}`);
}
console.log(`   On the dark theme v0.1.0 drew its black series on a black ground: contrast ${f2(contrast('#000000', c.dark.bg.$value))}.`);
