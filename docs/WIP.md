# WIP (Work In Progress)

> In-progress claims, pending decisions, and the build-out backlog for `d-components`.
> Mixed English/Chinese is fine here (unlike `AGENTS.md` / `CODEBASE_STATE.md`, which are English-only).
> When an item lands, strike it through (`~~…~~`) rather than deleting.

---

## 1. Pending Decisions (blocked, need input)

These mirror the **PENDING** rows in [`DECISION_LOG.md`](./DECISION_LOG.md). Resolve there first, then update SPEC.

| # | Topic | Blocked on | SPEC ref |
| --- | --- | --- | --- |
| P1 | `filter-select` api initial load: `load('')` (full list + backfill) **vs** `load(value)` (reverse-lookup). Pick one of the two semantics. | Backend contract: does an empty keyword return the full list? | §6.3 |
| P2 | `filter-select` `maxDisplay` truncates only the initial list, not filter results. Tied to P1 (dropdown load semantics). | Resolves together with P1. | §6.3 |

---

## 2. Rename Queue (apply when implementing, not before)

Confirmed renames. **Old name → New name.** These are public API, so they only change in code at implementation time; SPEC text is updated in the same pass.

| # | Old | New | Where | Status |
| --- | --- | --- | --- | --- |
| R1 | `maxSelectedLabelsToDisplay` / `maxSelectedLabels` | `maxVisibleSelections` | SearchParam `select` (§10.3) | ✅ decided |
| R2 | `colorTranscriptStyle` | `displayAs` | `DDataTableField` (§8.1/§8.4) | ✅ decided |
| R3 | `parseTimeFormattedForSerialize` | `serializeTime` | date util (§10.4) | ✅ decided |
| R4 | `labelLikeField` (tentative) | `matchFields` | `FilterSelectField` fuzzy match (§6.3) | ✅ decided |
| R5 | `colorFunc` + `computeFunc` | _TBD — defer to the cell-render refactor_ | `DDataTableField` (§8.1/§8.4) | ⏸ deferred, name decided during refactor |

**Kept as-is (considered, not changing):** `colorClass` (§9.1), `multipleToggle` (§4.3 — bound to `toggle`, intentionally not shortened to `multiple` to avoid future collision with other types).

---

## 3. Build-out Backlog (project scaffolding)

> ~~Current state: the repo has **only `docs/` + root markdown** — no `src/`, no `package.json`, no build/test config.~~ **Updated 2026-06-02:** the build chain + empty source skeleton now exist (`package.json`, `tsconfig*`, `vite.config.ts`, `src/`). Remaining unchecked items below are the next round (playground / tailwind / lint / test), to land after the build chain is verified green.

### 3.1 Project init & dependencies

- [x] `package.json` — `@d-components/core`, `version: 0.0.0`, `type: "module"`, `private`.
- [x] Declare **peerDependencies**: `vue`, `primevue`, `@primevue/themes`, `tailwindcss`. (`@primevue/forms` intentionally NOT a peer — validation is engine-level, see DECISION_LOG 2026-06-02.) Library bundles none of these.
- [x] devDependencies: `vite`, `@vitejs/plugin-vue`, `vue-tsc`, `typescript`, `vite-plugin-dts`. _(Playground peers + auto-import deferred to the playground's own `package.json`, next round.)_
- [ ] `unplugin-vue-components` + `unplugin-auto-import` — for SFC `<template>` auto-import (`h()` render fns still import via the adapter, SPEC §3.5). _(Deferred — not needed for the build-chain smoke.)_
- [x] Package manager: **pnpm** (decided 2026-06-02). Commit `pnpm-lock.yaml`.

### 3.2 TypeScript & build config

- [x] `tsconfig.json` — strict mode on (`no any`). `@` alias → `./src`. (+ `tsconfig.node.json` for `vite.config.ts`.)
- [x] `vite.config.ts` in **library mode** (`build.lib`): **single package**. Sub-entries (`data`, `search-param`, `display`, `dialog`) mirror §16 boundaries; `formats: ['es']`, all peers externalized via `rollupOptions.external` (incl. deep `primevue/*`).
- [x] `.d.ts` generation: `vite-plugin-dts`. **Types are the product.**
- [x] Preserve module structure (`preserveModules`, no single-bundle) so consumers can tree-shake.

### 3.3 Tailwind & theming

- [x] **CSS decision resolved (2026-06-02):** library ships **no CSS**; the host's **Tailwind v4** compiles the library's class strings (via `@source`). `tailwindcss` is a peer. Tooling (`@tailwindcss/vite`, `tailwindcss-primeui`) lives in the playground — **no `postcss`/`autoprefixer`** (Tailwind v4). See DECISION_LOG.
- [x] Confirmed: the library emits **no host-global CSS** dependency (AGENTS §9).
- [ ] _(next round)_ Wire the playground's Tailwind v4 entry (`@import "tailwindcss"` + `@source`).

### 3.4 Playground (the consumer-side dev harness)

- [ ] `playground/` — tiny Vite app, **own `package.json`** (decided 2026-06-02), imports the library as a consumer (workspace link) and drives HMR. _(Folder exists but empty; scaffolding deferred to next round.)_
- [ ] Register PrimeVue + Aura theme + the dictionary data the demos need (injected via prop per the dict decision, not a store).

### 3.5 Testing

- [ ] `vitest` + `@vue/test-utils` + `jsdom`. Contract-first: per-`type` render dispatch, v-model round-trip, `buildResolver` (incl. empty-array required check), async-validation merge. _(Next round.)_
- [ ] _(decision)_ snapshot vs explicit assertions → `DECISION_LOG.md`.

### 3.6 Source tree skeleton

- [x] **Single package.** Created `src/components/{data,search-param,display,dialog}/` per SPEC §7, plus top-level `src/index.ts` re-export. Each folder `index.ts` stubbed.
- [x] **§16 dependency direction enforced in code** (via each `index.ts` header comment): `data/` must not import `search-param/` / `dialog/`; `search-param/` may import `data/`.
- [ ] First real code follows **SPEC §17 order**, step 1 (`d-data-model-editor/types.ts`). _(Blocked only on deleting the temporary `src/_smoke/` probe once the build chain is verified.)_

### 3.7 Repo hygiene

- [x] `.gitignore` (node_modules, dist, .vite cache; non-pnpm lockfiles ignored).
- [x] `README.md` — install + minimal usage; links to `docs/SPEC.md`.
- [ ] _(decision recorded — implementation next round)_ lint/format: **ESLint 9 flat config + Prettier** (decided 2026-06-02). Files + devDeps land after the build chain is green.

> **Sequencing:** ~~3.1 → 3.2 → 3.6 (skeleton) unblocks SPEC §17 step 1.~~ **Done.** Next: verify build chain green → delete `_smoke/` → SPEC §17 step 1. 3.3 / 3.4 / 3.5 / 3.7-lint land in parallel once the chain is confirmed. None of this touches `AGENTS.md`.
