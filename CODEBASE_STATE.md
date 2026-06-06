# Codebase State

Living map. **This document is English-only.** All entries must be written in English.

> **What lives here vs. in code.**
> This file is the human-curated *map* of the project — directory structure, component APIs, service functions, store APIs, and design patterns. It is **not** a duplicated registry that must be kept in sync line-by-line; canonical truth is always in code. When this file conflicts with code, trust code and update this file.
>
> Agents: read §14.4–§14.7 before writing any new component or utility to avoid reinventing existing functionality.

---

## §14.0 Technology Stack

> `d-components` is a **library** (not the old webapp). The stack below is what the library and its playground actually use. Versions are confirmed against `package.json`; peers are host-provided and bundled by neither the library nor `dist`.

| Layer | Technology | Version | Where |
|-------|------------|---------|-------|
| **UI Framework** | Vue 3 (`<script setup lang="ts">`) | ^3.4.0 | peer |
| **Language** | TypeScript (strict) | ^5.4.0 | dev |
| **Build Tool** | Vite (library mode, `build.lib`) | ^5.3.0 | dev |
| **Type Emit** | vite-plugin-dts | ^3.9.0 | dev |
| **Type Check** | vue-tsc | ^2.0.0 | dev |
| **Reference Adapter (UI library)** | PrimeVue | ^4.0.0 | peer |
| **UI Theming** | @primeuix/themes (Aura preset) | ^2.0.0 | peer |
| **CSS Framework** | Tailwind CSS | ^4.0.0 | peer (host compiles; library ships no CSS) |
| **Package Manager** | pnpm (`pnpm-lock.yaml`) | — | — |

**Playground-only** (its own `package.json`, never in the library bundle): `@tailwindcss/vite` ^4, `tailwindcss-primeui` (v4-compatible). Tailwind v4 has no `postcss` / `autoprefixer` step (Lightning CSS is built in). See `docs/DECISION_LOG.md` (2026-06-02 rows on CSS strategy & Tailwind v4 toolchain).

> Lint/format toolchain (ESLint 9 flat config + Prettier) and the playground are **decided but not yet scaffolded** (landing after the build chain is verified). `@primevue/forms` is intentionally NOT a peer — validation is engine-level (DECISION_LOG 2026-06-02).

---

## §14.1 Directory Map

*Last updated: 2026-06-02. Folder-level only — files are canonical in code (§0).*

> **Current state: scaffolding.** The repo holds the build chain + an empty source skeleton. No SPEC §1.1 components are implemented yet; first real code is SPEC §17 step 1 (`d-data-model-editor/`). The detailed `src/` tree previously shown here described the **old webapp** and did not match disk — removed.

```text
.
├── package.json               # @d-components/core, v0.0.0, library mode, peers + build devDeps
├── tsconfig.json              # strict, @ → ./src, emitDeclarationOnly
├── tsconfig.node.json         # config for vite.config.ts
├── vite.config.ts             # build.lib (es), multi-entry per §16, peers externalized, dts
├── README.md                  # install + dev (links SPEC)
│
├── docs/                      # SPEC / DECISION_LOG / WIP / trouble-shooting (source of truth)
│
└── src/
    ├── index.ts               # top-level barrel re-export
    ├── vite-env.d.ts          # *.vue module shim + vite/client types
    ├── _smoke/                # ⚠ TEMPORARY build-chain probe — delete before §17 step 1
    └── components/            # §16 boundaries; dependency direction enforced in index comments
        ├── data/              # DDataTable, DDataDetail, DDataModelEditor (+internals) — to fill
        ├── search-param/      # SearchParam — to fill (may import data/, never reverse)
        ├── display/           # DTitle — deferred (SPEC §1.1)
        └── dialog/            # ModelDialog etc. — deferred (SPEC §1.1)
```

> **Planned (decided, not yet created):** `playground/` (own `package.json`, Tailwind v4 + PrimeVue, links the library as a consumer), `eslint.config.js` + Prettier config, `vitest` setup. Tracked in WIP §3.


---

## §14.2 Source-of-Truth Pointers

| Looking for… | Read here |
|---|---|
| Route paths + names | `src/router/route.ts`; guards in `index.ts` |
| Store names + state | `src/store/*.ts` |
| TypeScript interfaces | `src/models/*.ts` |
| Environment variables | `src/properties/env.ts` |
| Constants | `src/constants/index.ts`; role constants in `utils/role.ts` |
| Mock data/services | `src/mock/` |

**Conflict rule.** Before adding a new route / component / store, grep to confirm it does not already exist. Code is canonical — do not maintain a parallel registry here.

---

## §14.3 Architecture Notes

### Layer Dependencies

```text
Pages → Components, Stores, Services
Components → (UI only, no business logic)
Stores → Models
Services → Axios (request/)
Utils → (pure functions, no Vue imports)
```

### Conventions

| Area | Convention |
|---|---|
| Component | `<script setup lang="ts">` + `defineProps<T>()` |
| Store | Pinia Setup Store (or Options Store) |
| Service | Returns Axios Promise directly; page handles `resp.data` |
| API prefix | `/v1/` for queries, `/admin/` for mutations |
| CSS | Tailwind atomic classes + `@layer components` for BEM patterns |
| Responsive | `useDisplay()` from `utils/hook.ts` |
| Date | `parseTimeFormatted()` from `utils/date-util.ts` |
| Toast | `showSuccess/Error/Warn/Info()` from `utils/toast.ts` |

---

## §14.4 Component Reference

> Check this section before implementing anything new. Props are sourced from code; verify against source if in doubt.

### DDataTable — Universal Data Table

**Path:** `src/components/data/d-data-table.vue`

```typescript
interface DDataTableProp {
  data: any[]
  fields: DDataTableField[]
  pageable?: boolean           // default: true
  operations?: DDataTableOperation[]
  size?: string                // default: "normal"
  loading?: boolean
}

// v-model:paging
interface DDataTablePagingModel {
  first: number; total: number; size: number; current: number; pages: number
}

// Column config
interface DDataTableField {
  name: string              // data key
  text: string              // column header
  atomName?: string
  bold?: boolean
  minWidth?: number
  sortable?: boolean
  colorFunc?: (item, data) => any
  colorTranscriptStyle?: "badge" | "badges" | "progress"
  computeFunc?: (item, data?) => any
}

// Action buttons
interface DDataTableOperation {
  type: "add" | "edit" | "delete" | "detail" | "custom" | "info"
  text: string
  customRoot?: string          // Tailwind root class for type="custom"
  hideCondition?: (data) => boolean
  operation?: (data) => any
}
```

`opButtonStyle(type, customRoot?)` — utility fn in `src/components/data/data-table.ts`

---

### SearchParam — Search Parameter Bar

**Path:** `src/components/search-param/search-param.vue`

```typescript
interface SearchParamProp {
  title: string
  searchParams?: KeywordFieldOption[]
}
// Emits: "search" → (paramData: Record<string, unknown>)

interface FilterKeywordOption {
  title: string
  fieldName: string
  type: "text" | "select" | "tree-select" | "date" | "toggle"
  value?: any
  span?: number                // column span, default 1
  loading?: boolean
  options?: OptionMap[] | TreeGroupOption[]
  onChange?: (value) => void
  multipleToggle?: boolean     // toggle type only
  props?: Record<string, unknown>  // extra props forwarded to the PrimeVue control
}

// Grouped tree options (for tree-select)
interface TreeGroupOption { parent: OptionMap; children: OptionMap[] }

// OptionMap: { name: string; value: any; quickPinyin?: string }
```

**Usage example:**

```typescript
const searchParams = ref<KeywordFieldOption[]>([
  { title: "Keyword",    fieldName: "keyword",   type: "text" },
  { title: "Category",  fieldName: "category",  type: "select", options: [...] },
  { title: "Date Range", fieldName: "dateRange", type: "date" },
])
// <SearchParam title="Search" :search-params="searchParams" @search="onSearch" />
```

---

### ModelDialog — Universal CRUD Dialog

**Path:** `src/components/dialog/model-dialog.vue`

> Handles its own API calls (add/edit). Form rendering is driven by `ModelField[]` config.

```typescript
// v-model: visible (boolean), modelData (Record<string, any>)

interface ModelDialogProp {
  modelFields: ModelField[]
  mode: "add" | "edit" | string
  modelName: string
  addApiUrl?: string
  editApiUrl?: string
  customUrl?: Record<string, any>       // mode → apiUrl mapping
  onBeforeSubmit?: (model) => boolean | string
}
// Emits: "submitted" → (mode, newData?)

interface ModelField {
  type: "text"|"password"|"number"|"date"|"normal-select"|"query-select"|"memo"|"multi-select"
  label: string
  fieldName: string
  required?: boolean
  viewFieldName?: string      // form binding key (defaults to fieldName)
  primaryKey?: boolean
  apiUrl?: string             // data source for query-select
  isDict?: boolean
  options?: OptionMap[]
  hideCondition?: () => boolean
  unchangeable?: boolean
}
```

---

### DDataDetail — Detail Field Renderer

**Path:** `src/components/data/d-data-detail/d-data-detail.vue`

```typescript
interface DDataDetailViewProp {
  data: Record<string, any>
  config: DDataDetailFieldConfig[]
}

interface DDataDetailFieldConfig {
  key: string
  label: string
  type: "text" | "badge" | "badges" | "progress" | "link" | string
  props?: Record<string, unknown>
  span?: number
}
```

---

### DDataModelEditor — Pure Form Renderer (No API)

**Path:** `src/components/data/d-data-model-editor/index.ts`

> Unlike ModelDialog: no API calls, suitable when custom submit logic is needed.

```typescript
// Types share ModelField / ModelFieldType with ModelDialog (see types.ts)
interface DDataModelEditorProp {
  modelFields: ModelField[]
  mode: ModelMode
  loading: boolean
  suggestedOptions: any[]
}
// Emits: "doOptionSearch" → (event, field)
```

---

### Other Dialogs

| Component | Path | Purpose |
|---|---|---|
| `ConfirmDialogPlus` | `dialog/confirm-dialog-plus.vue` | Confirm dialog with loading state |
| `DetailDialog` | `dialog/detail-dialog.vue` | Read-only detail view |
| `MapDialog` | `dialog/map-dialog.vue` | Map point-selection |

---

### Composable: usePageable

**Path:** `src/composables/pageable.ts`

```typescript
const { pagingParam, resetPagination, goToPage, updateTotal } = usePageable({
  defaultSize?: number,          // default 10
  onPageChange?: (page, size) => void,
  onPageSizeChange?: (size) => void,
})
// pagingParam.value: { current, size, first, total, pages }
```

---

### Utils Quick Reference

| Function | Source | Description |
|---|---|---|
| `useDisplay()` | `utils/hook.ts` | Reactive breakpoints: `{ width, xsAndDown, smAndDown, mdAndDown, lgAndDown, xlAndUp }` |
| `showSuccess/Error/Warn/Info(summary, detail?)` | `utils/toast.ts` | Toast notifications |
| `checkRole(userRole, funcRole)` | `utils/role.ts` | Permission check; `ROLES.ADMIN` etc. |
| `parseTimeFormatted(date, fmt?)` | `utils/date-util.ts` | Format date via dayjs |
| `parseTime(date)` | `utils/date-util.ts` | Parse to Date object |
| `earlier(dateA, dateB)` | `utils/date-util.ts` | Return the earlier of two dates |
| `dictColorTranscript(item)` | `utils/dict-transcript.ts` | Dict item color mapping |

---

## §14.5 Code Style Guide

### Import Paths

Cross-folder imports use the `@/` alias (→ `./src`); relative `./` is only for same-module siblings (files in the same component folder). Never use upward relative chains (`../`, `../..`). Authoritative rule: `AGENTS.md` §5 (Import paths) + §6 (Forbidden). The `@/` alias is wired in `tsconfig.json` `paths`, `vite.config.ts` `resolve.alias`, and `vite-plugin-dts` (`aliasesToRelative: true`) — keep all three in sync.

```typescript
// ✅ cross-folder → alias
import { OptionMap } from "@/components/data";
import SmokeProbe from "@/_smoke/smoke-probe.vue";
// ✅ same-module sibling → relative
import type { ModelField } from "./types";
// ❌ never — upward chain to another folder
import { OptionMap } from "../../data";
```

### Pinia Store Pattern

```typescript
export const useUserStore = defineStore("userStore", () => {
  const auth = ref<Auth>({} as Auth);
  function logout() { auth.value = {} as Auth; }
  return { auth, logout };
}, { persist: { storage: sessionStorage } });
```

### Page Component Structure

1. Imports (Vue, stores, services, components)
2. Store initialization
3. State definitions (dialog state, form data, operations)
4. Query functions (`queryList()`, `loadDict()`)
5. Lifecycle (`onMounted` + async)
6. Template (SearchParam → DDataTable → ModelDialog)

**Meta Config-Driven Page Pattern** — extract `searchParams / dataFields / MODEL_FIELDS / detailConfig` into a standalone `config.ts`; the page only orchestrates behavior. Example: `src/pages/device/info-inquiry/config.ts`. See §14.8 for the design pattern description.

---

## §14.6 Service Functions

**Base class:** `src/services/index.ts`

```typescript
Service.get(apiURL, withCredential?)
Service.post(apiURL, withCredential?, data)
```

| Module | Function | API |
|---|---|---|
| **auth** | `postLogin(loginData)` | `POST /v1/auth/login` |
| | `getMyProfile(id)` | `GET /admin/auth/get/{id}` |
| **city** | `refreshCityPageable(param, page)` | `GET /v1/city/list` |
| | `refreshCityList(param)` | `GET /v1/city/list` |
| | `getAccessibleCityList(userId)` | `GET /v1/auth/accessible-center/{id}` |
| | `deleteCity(id)` | `POST /admin/city/del` |
| **center** | `refreshCenterListForSearchParam(keywords?)` | `GET /v1/center/info-list` |
| | `refreshCenterListForAdmin(includeDeleted?)` | `GET /admin/center/all` |
| | `deleteCenter(id)` | `POST /admin/center/del` |
| **dict** | `getDictById(id)` | `GET /v1/dict/id-{id}` |
| | `getDictByKey(key)` | `GET /v1/dict/key-{key}` |
| | `deleteDictById(id)` | `POST /admin/dict/delete` |
| | `getDictPageable(param, page)` | `GET /v1/dict/all-pageable` |
| **device-info** | `deleteDeviceInfo(id)` | `POST /admin/device/info/delete` |
| | `getDeviceInfoPageable(param, page, showDeleted, cityRange)` | `GET /v1/device/info/all` |
| **device-status-serial** | `getSerialFileData(serial)` | `GET /admin/device-fix-form/status-serial-{n}` |
| | `getSerialPictureData(serial)` | `GET /admin/device-fix-pic/status-serial-{n}` |
| | `getDeviceFixDataPageable(param, page, cityList)` | `GET /admin/device-fix-form/all` |
| **station** | `getAllStationInfoPageable(param, page, cityRange)` | `GET /v1/station/info/all` |
| | `getAvailableStationInfoPageable(param, page, cityRange)` | `GET /v1/station/info/available` |
| | `getStationInfoById(id)` | `GET /v1/station/info/{id}` |
| | `getStationGeoById(id)` | `GET /v1/station/geo/{id}` |
| | `getStationGeoPageable(param, page, cityRange)` | `GET /v1/station/geo/all` |

---

## §14.7 Store Reference

### useUserStore (`src/store/user.ts`, sessionStorage)

```typescript
// State
auth: Auth          // { id, username, realName, roleMask, token, expiredAt }
accessibleCities: any[]

// Methods
isSignedIn(): boolean
doSignIn(authData: Auth)
logout()
setCityList(cityList)
clearCityList()
```

### useDictStore (`src/store/dict.ts`, localStorage)

```typescript
// Methods
setDict(data)
getDict(dictName: string): Record<string, string>
translate(dictName: string): (key: string) => string
// Usage: dictStore.translate("category")("1") → display label
```

### useGeoInfoStore (`src/store/geo-info.ts`)

```typescript
stationPositions: any[]
setList(list)
getList(): any[]
```

### useDeviceStatusUpdateStore (`src/store/device-status-update-store.ts`, sessionStorage)

```typescript
unfinishedList: { source: DeviceStatus, target: DeviceStatus, editTime }[]
push(source, target)
remove(deviceId: number)
clear()
```

---

## §14.8 Design Patterns

### Layered Renderer Pattern

For components that dynamically render different controls by field type. Keeps `.vue` files clean by moving `h()` logic out of the SFC.

**Components using this pattern:**

- `src/components/search-param/` — search parameter bar
- `src/components/data/d-data-detail/` — detail field renderer
- `src/components/data/d-data-model-editor/` — model form renderer

**Layered structure:**

```text
component/
├── component.types.ts      # Types only — no Vue / UI dependencies
├── component.constant.ts   # Constants (optional)
├── component.components.ts # h() factories, one export per field type
│                           # Only file that imports PrimeVue controls
├── component.renderer.ts   # Pure logic: layout calc, param processing
│                           # renderField() = pure switch dispatcher
└── component.vue           # Reactive state + RenderList closure + CSS
```

**Dependency direction:** `types` ← `components` ← `renderer` ← `vue`

**Key constraints:**

- `renderer.ts` must not import UI components (pure logic only)
- `components.ts` must not import `renderer.ts` (prevents circular dependency)
- `renderField()` is the only entry point that bridges the two

### Config-Driven Page Pattern

Extract `searchParams / dataFields / MODEL_FIELDS / detailConfig` into a standalone `config.ts`; the page only orchestrates behavior.

**Example:** `src/pages/device/info-inquiry/config.ts`
