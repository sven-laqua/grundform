// Writes two sections of the style guide (docs/index.html) on every build, between the markers
// <!-- generated:colour --> and <!-- generated:files --> and their closing pairs: the colour
// section from the tokens, so the page can't drift from tokens/tokens.json, and the files list
// with this build's sizes. The output is static HTML and SVG: the page does no colour maths in
// the browser. The sections' copy lives here too, so edit it here, not in the page.
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { atLuminance, contrast, hexToOklch, luminance, VIEWS } from './colour.mjs';
import { LADDER, nearestStep, SOURCES } from './ramps.mjs';
import { entries, rampsOf, resolver } from './tokens.mjs';

const root = new URL('../', import.meta.url);
const pageUrl = new URL('docs/index.html', root);
const f1 = x => x.toFixed(1);
const deg = hex => Math.round(hexToOklch(hex)[2]);
// Label colour on a swatch: whichever of white and black reads better; paper on black.
const textOn = hex => hex.toUpperCase() === '#000000' ? '#F3EFE7' : contrast(hex, '#FFFFFF') >= contrast(hex, '#000000') ? '#FFFFFF' : '#000000';

// ---- Marker shapes: Kandinsky's three for the primaries, then the helpers' two ----
const SHAPE = { blue: 'circle', red: 'square', yellow: 'triangle', green: 'diamond', purple: 'plus', ink: 'none' };
function marker(shape, x, y, s, style) {
  const p = n => n.toFixed(1);
  switch (shape) {
    case 'circle': return `<circle cx="${p(x)}" cy="${p(y)}" r="${p(s)}" style="${style}"/>`;
    case 'square': return `<rect x="${p(x - s)}" y="${p(y - s)}" width="${p(2 * s)}" height="${p(2 * s)}" style="${style}"/>`;
    case 'triangle': return `<path d="M${p(x)} ${p(y - 1.2 * s)}L${p(x + 1.2 * s)} ${p(y + 0.9 * s)}L${p(x - 1.2 * s)} ${p(y + 0.9 * s)}Z" style="${style}"/>`;
    case 'diamond': return `<path d="M${p(x)} ${p(y - 1.3 * s)}L${p(x + 1.3 * s)} ${p(y)}L${p(x)} ${p(y + 1.3 * s)}L${p(x - 1.3 * s)} ${p(y)}Z" style="${style}"/>`;
    case 'plus': return `<path d="M${p(x - 1.2 * s)} ${p(y)}H${p(x + 1.2 * s)}M${p(x)} ${p(y - 1.2 * s)}V${p(y + 1.2 * s)}" style="fill:none;${style}"/>`;
    case 'cross': { // the plus as a filled shape, for when it needs an outline
      const L = 1.3 * s, w = 0.45 * s;
      const pts = [[-w, -L], [w, -L], [w, -w], [L, -w], [L, w], [w, w], [w, L], [-w, L], [-w, w], [-L, w], [-L, -w], [-w, -w]];
      return `<path d="M${pts.map(([dx, dy]) => `${p(x + dx)} ${p(y + dy)}`).join('L')}Z" style="${style}"/>`;
    }
    default: return '';
  }
}
// A small legend glyph: the marker in the series colour, or a 3px line for unmarked ink.
const glyph = (shape, colour) => `<svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">${shape === 'none'
  ? `<path d="M3 11H19" style="stroke:${colour};stroke-width:3"/>`
  : shape === 'plus' ? marker('plus', 11, 11, 6, `stroke:${colour};stroke-width:3`) : marker(shape, 11, 11, 6, `fill:${colour}`)}</svg>`;

export function writeGuide(t) {
  const c = t.color, resolve = resolver(t), R = rampsOf(t);
  const chart = { light: resolve(c.viz.chart.light.$value), dark: resolve(c.viz.chart.dark.$value) };
  const canvas = { light: c.light.bg.$value, dark: c.dark.bg.$value };
  const helperStep = SOURCES.green.step;
  const H = [];

  // Filters for the page's "View as" switch: Machado (2009) at full severity, in linear RGB.
  H.push(`<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">`
    + `<filter id="f-grey" color-interpolation-filters="linearRGB"><feColorMatrix type="saturate" values="0"/></filter>`
    + Object.entries({ protan: 'protanopia', deutan: 'deuteranopia', tritan: 'tritanopia' }).map(([id, v]) => {
      const m = VIEWS[v];
      return `<filter id="f-${id}" color-interpolation-filters="linearRGB"><feColorMatrix type="matrix" values="${[0, 1, 2].map(r => `${m[r * 3]} ${m[r * 3 + 1]} ${m[r * 3 + 2]} 0 0`).join(' ')} 0 0 0 1 0"/></filter>`;
    }).join('') + `</svg>`);

  // ---- Core hues ----
  const CORE = [['red', 'Red'], ['red-deep', 'Red deep'], ['blue', 'Blue'], ['blue-deep', 'Blue deep'], ['yellow', 'Yellow'], ['yellow-deep', 'Yellow deep'], ['black', 'Black'], ['paper', 'Paper']];
  H.push(`<h3>Core hues</h3>
  <p>Screen-calibrated from the poster reds, blues and yellows in the references. The deep variants are for pressed states and for text on tinted backgrounds.</p>
  <div class="swatches">${CORE.map(([k, name]) => { const hex = c.core[k].$value; return `
    <div class="sw" style="background:${hex};color:${textOn(hex)}"><b>${name}</b><span>${hex}</span></div>`; }).join('')}
  </div>`);

  // ---- Helpers ----
  const helpers = [['green', 'Green'], ['purple', 'Purple']].map(([k, name]) => [k, name, R[k][helperStep - 1]]);
  H.push(`<h3>Helpers</h3>
  <p>Itten's colour circle, taught at the Bauhaus, sets the secondaries between the primaries they are mixed from. Grundform admits two of them, and only in charts: green and purple come after blue, red and ink, each with its own marker. They never carry the interface, a ground, the point or a scale. Orange is left out, because it sits too close to red for colour-blind readers.</p>
  <div class="swatches">${helpers.map(([k, name, hex]) => `
    <div class="sw" style="background:${hex};color:${textOn(hex)}">${glyph(SHAPE[k], textOn(hex))}<b>${name} ${helperStep}</b><span>${hex} · ${deg(hex)}°</span></div>`).join('')}
  </div>`);

  // ---- Theme roles ----
  const ROLES = [['bg', 'Canvas'], ['surface', 'Surface (cards, sheets)'], ['surface-2', 'Surface 2 (inputs, chips)'], ['ink', 'Ink / rules'], ['ink-2', 'Ink 2 (secondary text)'], ['ink-3', 'Ink 3 (placeholders)'], ['hairline', 'Hairline dividers'], ['primary', 'Primary action'], ['accent', 'Accent / danger'], ['warn', 'Warning / focus ring'], ['success', 'Success']];
  const roleBox = (mode, title) => `
    <div class="themebox theme-${mode}">
      <h4>${title}</h4>${ROLES.map(([k, label]) => { const hex = c[mode][k].$value; return `
      <div class="row"><div class="chip" style="background:${hex}"></div><span>${label}</span><code>${hex}</code></div>`; }).join('')}
    </div>`;
  H.push(`<h3>Theme roles</h3>
  <p>Dark-mode primaries are lifted two steps so they hold contrast against black; text-on-colour flips to black accordingly. Both columns pass WCAG AA for body text on their canvas and on-colour pairs.</p>
  <div class="two">${roleBox('light', 'Light')}${roleBox('dark', 'Dark')}
  </div>`);

  // ---- Ramps ----
  const near = {
    red: nearestStep(luminance(c.core.red.$value)), blue: nearestStep(luminance(c.core.blue.$value)),
    yellow: nearestStep(luminance(c.core.yellow.$value)), neutral: nearestStep(luminance(c.light['ink-3'].$value)),
    green: helperStep, purple: helperStep,
  };
  const name = k => k[0].toUpperCase() + k.slice(1);
  H.push(`<h3>Ramps</h3>
  <p>Ten steps per hue, 1 darkest to 10 lightest. Every hue has the same lightness at each step, so a step's contrast holds whatever the hue, and a rule can name a step instead of a hex. The figure on each swatch is its contrast against the current canvas. The outlined step is the one nearest the core colour, or for the helpers their chart step; the core colours sit between steps and stay as they are.</p>
  <div class="ramps">${Object.entries(R).map(([k, steps]) => `
    <div class="ramp"><b>${name(k)}</b><div class="steps">${steps.map((hex, i) => {
      const cl = contrast(hex, canvas.light), cd = contrast(hex, canvas.dark);
      return `<div class="st${i + 1 === near[k] ? ' near' : ''}" style="background:${hex};color:${textOn(hex)}" title="${k} ${i + 1} · ${hex} · ${f1(cl)}:1 on paper, ${f1(cd)}:1 on black"><span>${i + 1}</span><span class="cr"><span class="l">${f1(cl)}</span><span class="d">${f1(cd)}</span></span></div>`;
    }).join('')}</div></div>`).join('')}
  </div>
  <p class="note">Steps 1 to 5 carry text on paper and white; 6 to 10 on black and the dark surface; 5 and 6 carry lines and marks on both. On surface 2, move one step further out: text up to step 4 on paper, from step 7 on black.</p>`);

  // ---- Hue circle ----
  const W = 600, HT = 480, cx = 300, cy = 240, r0 = 124, r1 = 172;
  const P = (r, h) => [cx + r * Math.sin(h * Math.PI / 180), cy - r * Math.cos(h * Math.PI / 180)];
  const xy = (r, h) => P(r, h).map(n => n.toFixed(1)).join(' ');
  const ring = Array.from({ length: 24 }, (_, i) => {
    const a = i * 15, b = a + 15;
    return `<path d="M${xy(r1, a)}A${r1} ${r1} 0 0 1 ${xy(r1, b)}L${xy(r0, b)}A${r0} ${r0} 0 0 0 ${xy(r0, a)}Z" fill="${atLuminance(LADDER[helperStep - 1], a + 7.5, 0.10)}"/>`;
  }).join('');
  const BANDS = { green: [140, 170], purple: [290, 330] };
  const bands = Object.entries(BANDS).map(([k, [a, b]]) => {
    const [tx, ty] = P(80, (a + b) / 2);
    return `<path d="M${xy(112, a)}A112 112 0 0 1 ${xy(112, b)}" style="fill:none;stroke:var(--ink-3);stroke-width:3"/>`
      + `<text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="middle" dominant-baseline="middle" style="font-size:16px;fill:var(--ink-3)">${k} band</text>`;
  }).join('');
  const marks = [['red', c.core.red.$value], ['yellow', c.core.yellow.$value], ['green', R.green[helperStep - 1]], ['blue', c.core.blue.$value], ['purple', R.purple[helperStep - 1]]].map(([k, hex]) => {
    const h = hexToOklch(hex)[2], [mx, my] = P(148, h), [lx, ly] = P(198, h);
    const anchor = lx > cx + 12 ? 'start' : lx < cx - 12 ? 'end' : 'middle';
    const shape = marker(SHAPE[k] === 'plus' ? 'cross' : SHAPE[k], mx, my, 10, `fill:${hex};stroke:var(--ink);stroke-width:2`);
    return shape + `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="${anchor}" dominant-baseline="middle" style="font-size:19px;font-weight:500;fill:var(--ink)">${name(k)} <tspan style="font-weight:400;fill:var(--ink-2)">${Math.round(h)}°</tspan></text>`;
  }).join('');
  const label = `Hue circle at step ${helperStep}: ${['red', 'yellow', 'green', 'blue', 'purple'].map(k => `${k} at ${Math.round(hexToOklch(k === 'green' || k === 'purple' ? R[k][helperStep - 1] : c.core[k].$value)[2])}°`).join(', ')}; the bands that read as green run from 140° to 170° and as purple from 290° to 330°.`;
  H.push(`<h3>Hue circle</h3>
  <p>Where Grundform's hues sit, drawn at step ${helperStep}'s lightness. It is an instrument, not a palette: only the marked colours are in the system. Kandinsky paired blue with the circle, red with the square and yellow with the triangle; the helpers take the diamond and the plus. The inner arcs are the bands that still read as green and as purple, and the search for the helpers stays inside them. Switch "View as" to see why green sits where it does: for protanopes and deuteranopes it runs towards red.</p>
  <figure class="wheel"><svg viewBox="0 0 ${W} ${HT}" role="img" aria-label="${label}"><g style="stroke:var(--bg);stroke-width:2">${ring}</g>${bands}`
    + `<text x="${cx}" y="${cy - 9}" text-anchor="middle" style="font-size:16px;fill:var(--ink-3)">OKLCH hue</text><text x="${cx}" y="${cy + 11}" text-anchor="middle" style="font-size:16px;fill:var(--ink-3)">at step ${helperStep}</text>${marks}</svg></figure>`);

  // ---- Data visualisation ----
  const NAMES = ['Blue', 'Red', 'Ink', 'Green', 'Purple'], KEYS = ['blue', 'red', 'ink', 'green', 'purple'];
  const sv = i => `var(--chart-${i + 1})`;
  const legend = labels => `<div class="series">${labels.map((l, i) => `<span>${glyph(SHAPE[KEYS[i]], sv(i))}${l}</span>`).join('')}</div>`;
  // Chart A: peers, with a point. Grouped bars, a yellow chip under the option that matters.
  const A = { groups: ['Option A', 'Option B', 'Option C'], data: [[62, 48, 70], [80, 41, 56], [54, 67, 47]], point: 1 };
  const ax = { l: 40, r: 508, t: 16, b: 216 }, yv = v => ax.b - (ax.b - ax.t) * v / 100;
  const grid = [25, 50, 75, 100].map(v => `<path d="M${ax.l} ${yv(v)}H${ax.r}" style="stroke:var(--hairline);stroke-width:1"/><text x="${ax.l - 8}" y="${yv(v)}" text-anchor="end" dominant-baseline="middle" style="font-size:16px;fill:var(--ink-3)">${v}</text>`).join('');
  const gw = (ax.r - ax.l) / 3, bw = 30, gap = 6;
  const bars = A.data.map((vals, g) => {
    const gx = ax.l + gw * (g + 0.5), x0 = gx - (3 * bw + 2 * gap) / 2;
    return vals.map((v, i) => `<rect x="${(x0 + i * (bw + gap)).toFixed(1)}" y="${yv(v).toFixed(1)}" width="${bw}" height="${(ax.b - yv(v)).toFixed(1)}" style="fill:${sv(i)}"/>`).join('')
      + `<text x="${gx.toFixed(1)}" y="${ax.b + 22}" text-anchor="middle" style="font-size:17px;fill:var(--ink-2)">${A.groups[g]}</text>`
      + (g === A.point ? `<rect x="${(gx - 62).toFixed(1)}" y="${ax.b + 32}" width="124" height="26" style="fill:var(--warn)"/><text x="${gx.toFixed(1)}" y="${ax.b + 50}" text-anchor="middle" style="font-size:15px;font-weight:600;fill:var(--on-warn)">Recommended</text>` : '');
  }).join('');
  const chartA = `<svg viewBox="0 0 520 280" role="img" aria-label="Grouped bars for three options, three measures each in blue, red and ink; a yellow chip marks option B as recommended.">${grid}${bars}<path d="M${ax.l} ${ax.b}H${ax.r}" style="stroke:var(--rule);stroke-width:2"/></svg>`;
  // Chart B: five series, each with its marker.
  const B = [[78, 80, 77, 82, 84, 83, 86, 85, 88, 90], [64, 62, 66, 63, 67, 70, 68, 71, 70, 73], [52, 54, 51, 53, 50, 52, 54, 53, 55, 58], [36, 39, 42, 40, 44, 47, 45, 46, 44, 43], [24, 22, 21, 24, 23, 20, 22, 21, 23, 25]];
  const bx = i => ax.l + 12 + (ax.r - ax.l - 24) * i / 9;
  const lines = B.map((vals, s) => `<path d="${vals.map((v, i) => `${i ? 'L' : 'M'}${bx(i).toFixed(1)} ${yv(v).toFixed(1)}`).join('')}" style="fill:none;stroke:${sv(s)};stroke-width:3;stroke-linejoin:round"/>`
    + vals.map((v, i) => SHAPE[KEYS[s]] === 'plus' ? marker('plus', bx(i), yv(v), 5, `stroke:${sv(s)};stroke-width:2.5`)
      : marker(SHAPE[KEYS[s]], bx(i), yv(v), SHAPE[KEYS[s]] === 'diamond' ? 4.2 : 4.5, `fill:${sv(s)}`)).join('')).join('');
  const years = [0, 3, 6, 9].map(i => `<text x="${bx(i).toFixed(1)}" y="${ax.b + 22}" text-anchor="middle" style="font-size:17px;fill:var(--ink-2)">${2017 + i}</text>`).join('');
  const chartB = `<svg viewBox="0 0 520 280" role="img" aria-label="Five lines over ten years: blue with circles, red with squares, ink unmarked, green with diamonds and purple with plus signs.">${grid}${lines}<path d="M${ax.l} ${ax.b}H${ax.r}" style="stroke:var(--rule);stroke-width:2"/>${years}</svg>`;
  H.push(`<h3>Data visualisation</h3>
  <p>Five series at most, filled in this order: blue, red, ink, then the helpers green and purple, each with its own marker. Blue and red follow the theme, blue ${chartStep('blue', 'light')} and red ${chartStep('red', 'light')} on paper, blue ${chartStep('blue', 'dark')} and red ${chartStep('red', 'dark')} on black, so the two stay apart in greyscale too. Bars are square-cornered; lines are 3px; axes are a 2px rule with hairline gridlines. The ECharts themes in <code>dist/</code> carry the same order.</p>
  ${legend(NAMES)}
  <div class="two charts">
    <figure><div class="chart">${chartA}</div>${legend(['Cost', 'Time', 'Effort'])}<figcaption>Peers, with a point. Blue, red and ink tell three measures apart; a yellow chip, not a yellow line, marks the option that matters. Illustrative data.</figcaption></figure>
    <figure><div class="chart">${chartB}</div><figcaption>When three won't do. The helpers join after ink, each with its marker. Past five series, a chart wants small multiples rather than another colour. Illustrative data.</figcaption></figure>
  </div>`);

  function chartStep(hue, mode) {
    const hex = chart[mode][KEYS.indexOf(hue)];
    return R[hue].indexOf(hex) + 1;
  }

  // ---- Scales ----
  const strip = (n, cols) => `<div class="cls"><span>${n}</span><div class="strip">${cols.map(h => `<i style="background:${h}" title="${h}"></i>`).join('')}</div></div>`;
  const setsOf = group => entries(group).map(([n, s]) => [n, resolve(s.$value)]);
  const byMode = (group, ends, extra = {}) => ['light', 'dark'].map(mode => `<div class="${mode === 'light' ? 'l' : 'd'}">${setsOf(group[mode]).map(([n, cols]) => strip(n, cols)).join('')}`
    + `<div class="ends"><span>${ends[0]}</span><span>${ends[1]}</span></div>${extra[mode] ? `<p class="capnote">${extra[mode]}</p>` : ''}</div>`).join('');
  H.push(`<h3>Scales</h3>
  <p>Magnitude and change need scales rather than series. Every scale is read from the ramps: its classes are steps, so they keep the ramps' even lightness and need no new colours. Scales grow away from the ground, light to dark on paper and dark to light on black; the classes reverse, the colours don't.</p>
  <div class="scales">
    <div class="scale"><div><b>Sequential, blue</b><small>How much. The default.</small></div><div class="classes">${byMode(c.viz.sequential.blue, ['Low', 'High'])}</div></div>
    <div class="scale"><div><b>Sequential, neutral</b><small>Context layers, under a point or a series.</small></div><div class="classes">${byMode(c.viz.sequential.neutral, ['Low', 'High'])}</div></div>
    <div class="scale"><div><b>Diverging</b><small>Which way, and how far, from a real midpoint.</small></div><div class="classes">${byMode(c.viz.diverging, ['One way', 'The other'], { dark: 'Seven classes at most on black: a ninth would put a dark red beside the midpoint, where protanopes can\'t tell them apart.' })}</div></div>
    <div class="scale"><div><b>No data</b><small>Hatched neutral, never a class colour, so a gap can't be read as a low value.</small></div><div class="classes"><svg class="nodata" viewBox="0 0 160 28" role="img" aria-label="Hatched swatch for no data"><defs><pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" style="fill:var(--surface)"/><rect width="1.5" height="6" style="fill:var(--hatch)"/></pattern></defs><rect x="0.5" y="0.5" width="159" height="27" fill="url(#hatch)" style="stroke:var(--hairline)"/></svg></div></div>
  </div>`);

  // ---- Standards ----
  H.push(`<h3>Standards</h3>
  <p>Short, and each with its reason, so the reason travels with the rule.</p>
  <ul class="rules">
    <li><strong>Name steps, not hexes.</strong> Steps 1 to 5 carry text on paper, 6 to 10 on black; 5 and 6 carry lines and marks on both. A rule written in steps survives a new hue.</li>
    <li><strong>Pair colour with shape.</strong> Blue with the circle, red with the square, yellow with the triangle, as Kandinsky had them; then green with the diamond and purple with the plus. Ink goes unmarked. Where a shape won't fit, label directly. Colour never works alone.</li>
    <li><strong>Helpers come second.</strong> Fill in order: blue, red, ink, then green and purple. Helpers never carry the interface, a ground, the point or a scale, so the first tier keeps its meaning.</li>
    <li><strong>Five series at most.</strong> For before and after, pair a hue with a lighter step of itself, blue 4 with blue 8. Past five, use small multiples.</li>
    <li><strong>Mark the point with an area.</strong> One yellow chip or band for the thing that matters, with ink text on it. Never a yellow line: yellow on paper is ${f1(contrast(c.core.yellow.$value, canvas.light))}:1.</li>
    <li><strong>Blue for how much.</strong> Sequential scales are blue, and neutral carries context. In Grundform red means alert, so a red scale would read as danger.</li>
    <li><strong>Scales grow away from the ground.</strong> Light to dark on paper, dark to light on black, so the largest values always stand out most.</li>
    <li><strong>A diverging scale needs a real midpoint.</strong> Zero, a target, last year; the legend names both ends. Blue one way, red the other, and red takes the side convention gives it, as with warmer temperatures.</li>
    <li><strong>Five or seven classes.</strong> Nine is the ceiling on paper and seven on black.</li>
    <li><strong>Green in the interface means success.</strong> The chart green (${deg(R.green[helperStep - 1])}°) and the success green (${deg(c.light.success.$value)}°) are different colours on purpose, so a success state never reads as a data series.</li>
  </ul>`);

  let page = readFileSync(pageUrl, 'utf8');
  for (const [name, body] of Object.entries({ colour: H.join('\n\n  '), files: filesBlock() })) {
    const re = new RegExp(`<!-- generated:${name}[\\s\\S]*?<!-- /generated:${name} -->`);
    if (!re.test(page)) throw new Error(`docs/index.html has no <!-- generated:${name} --> block`);
    page = page.replace(re, () => `<!-- generated:${name} — written by scripts/guide.mjs on every build. Do not edit by hand. -->\n  ${body}\n  <!-- /generated:${name} -->`);
  }
  writeFileSync(pageUrl, page);
  console.log('wrote the colour and files sections of docs/index.html');
}

// ---- Files: what someone needs to reuse Grundform, with sizes from this build ----
// Links are relative to docs/ so the page works from a checkout; site.mjs rewrites them for the site.
function filesBlock() {
  const { version } = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'));
  const tag = `v${version}`, repo = 'https://github.com/sven-laqua/grundform';
  const size = path => { const b = statSync(new URL(path, root)).size; return b < 1024 ? `${b} B` : `${Math.round(b / 1024)} KB`; };
  const GROUPS = [
    ['Source', [
      ['tokens/tokens.json', 'Design tokens in the W3C format (DTCG): the one source every other file is generated from.'],
      ['DESIGN.md', 'The rules, for people and for agents. Point an app\'s CLAUDE.md at it.'],
    ]],
    ['For the web', [
      ['dist/tokens.css', 'CSS custom properties. Light by default; dark by system preference or data-theme.'],
      ['dist/theme.css', 'Tailwind v4 theme. Import it after tokens.css.'],
      ['dist/grundform.preset.cjs', 'Tailwind v3 preset.'],
    ]],
    ['For charts and native code', [
      ['dist/echarts-theme.light.json', 'ECharts theme for light screens, with the chart order and the blue scale.'],
      ['dist/echarts-theme.dark.json', 'ECharts theme for dark screens.'],
      ['dist/tokens.flat.json', 'Every token as a flat key and value, for React Native, Flutter, Swift or Kotlin.'],
    ]],
  ];
  const rows = files => files.map(([path, text]) => `
      <a class="file" href="../${path}" download><i aria-hidden="true"></i><span><b>${path.split('/').pop()}</b><small>${text}</small></span><em>${size(path)}</em></a>`).join('');
  return `<p>Every colour, size and rule on this page lives in these files, generated from one source and free to use under the MIT licence. Pin an app to a release: this site always shows the latest.</p>
  <div class="files">${GROUPS.map(([title, files]) => `
    <div><h3>${title}</h3><div class="flist">${rows(files)}
    </div></div>`).join('')}
  </div>
  <h3 style="margin-top:var(--s6)">Use it in an app</h3>
  <ul class="rules">
    <li><strong>Single-file app or PWA.</strong> Copy <code>tokens.css</code> into the page and note the release in a comment. Don't link to it from another site: a service worker can't keep a file from another site for offline use.</li>
    <li><strong>Vite and Tailwind v4.</strong> Install the release with <code>npm install github:sven-laqua/grundform#${tag}</code>, then import <code>grundform/tokens.css</code> and <code>grundform/theme.css</code>.</li>
  </ul>
  <p class="getall"><a class="btn" href="${repo}/archive/refs/tags/${tag}.zip">Download everything (${tag}, zip)</a><a href="${repo}">Source on GitHub</a></p>`;
}
