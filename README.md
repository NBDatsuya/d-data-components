# @d-components/core

Metadata-driven Vue 3 + TypeScript UI component library. Renders business forms, tables, and detail views from JSON config, and stays **UI-library-agnostic**: the engine parses metadata and dispatches by `type`; concrete controls come from a swappable adapter layer (PrimeVue 4 is the reference adapter).

> Status: **scaffolding** (v0.0.0, private). No components implemented yet — see [`docs/SPEC.md`](./docs/SPEC.md) for the contract and [`docs/WIP.md`](./docs/WIP.md) for the build-out backlog.

## Install (once published)

```sh
pnpm add @d-components/core
```

Peer dependencies (provided by the host app): `vue` ^3.4, `primevue` ^4, `@primevue/themes` ^4, `tailwindcss` ^4.

The library ships **no CSS**. Components emit Tailwind class strings; the host's Tailwind v4 compiles them — point it at the package:

```css
/* host style entry */
@import "tailwindcss";
@source "../node_modules/@d-components/core";
```

## Develop

```sh
pnpm install
pnpm build       # vue-tsc type-check + vite library build (ES + .d.ts)
```

See [`docs/SPEC.md`](./docs/SPEC.md) for the component contracts and [`AGENTS.md`](./AGENTS.md) for the contribution rules.
