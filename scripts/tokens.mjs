// Loads tokens/tokens.json and resolves references such as "{color.ramp.blue.4}" to the value
// they name, so outputs carry hexes while the source names steps. Used by build, check and guide.
import { readFileSync } from 'node:fs';

export const loadTokens = () => JSON.parse(readFileSync(new URL('../tokens/tokens.json', import.meta.url), 'utf8'));

export function resolver(t) {
  const lookup = path => path.split('.').reduce((o, k) => o?.[k], t);
  const resolve = v => {
    if (Array.isArray(v)) return v.map(resolve);
    if (typeof v !== 'string' || !/^\{[^}]+\}$/.test(v)) return v;
    const target = lookup(v.slice(1, -1));
    if (!target || !('$value' in target)) throw new Error(`unresolved reference ${v}`);
    return resolve(target.$value);
  };
  return resolve;
}

// The entries of a token group, without its $type, $description and other $-keys.
export const entries = group => Object.entries(group ?? {}).filter(([k]) => !k.startsWith('$'));

// color.ramp as { hue: [hex step 1, ..., hex step 10] }.
export const rampsOf = t => Object.fromEntries(entries(t.color.ramp).map(([hue, s]) => [hue, entries(s).map(([, v]) => v.$value)]));
