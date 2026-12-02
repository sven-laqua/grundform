# Backlog

Open work for Grundform. The rules live in `DESIGN.md`; what shipped is in the README's changes section.

## v0.3: rules an agent can check

- **Rule anatomy.** Give every rule in `DESIGN.md` an ID, a scope, an authority (invariant, requirement, default or preference), its reason, and how it's checked. "Five series at most" is a requirement; "blue for how much" is a default, with exceptions recorded where they apply (red for flood severity when blue already means water).
- **A checker for generated pages.** Grow `scripts/check.mjs` so it reads a generated HTML page and flags the rules it can test mechanically, about ten to start: series order and count, red sequential scales, text contrast by step, one loud thing per screen.
- **One small experiment, with the bar set first.** A task manager, built by the same model in three setups: tokens only; tokens and the style guide; tokens, the rules and the checker. Ten runs each and one measure: corrections needed before the result is acceptable. Write down beforehand which result would change the plan.
- **Remove the deprecated tokens**, kept for one version in v0.2.0: core `orange` and `cyan`, `viz.categorical`, `viz.sequential-red`, `viz.sequential-blue`.

## Later, if people ask

- **A Figma variables file.** A generated `grundform.figma.json` with the colours in a light and a dark mode, the ramps, chart colours 1 to 5, spacing, radius and type sizes as numbers, and the font as a string. Figma variables take only colours, numbers, strings and booleans, so the chart and scale lists stay out. Test the import before the site lists it.
