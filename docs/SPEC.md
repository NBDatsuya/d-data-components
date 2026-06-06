# Specification: d-components 组件库

> **定位**：本规格书是 `d-components` 组件库 **4 个元数据驱动核心引擎**（§5–§10）的单一权威来源（SSoT）——把本文档交给具备 Vue 3 + TypeScript 能力的模型，应能完整复现这 4 个引擎。
> §11–§14 为**暂不实现（deferred）**的参考章节，不在复现范围内（见 §1.1）。

---

## 1. Objective & Scope

`d-components` 是一套面向后台管理系统、基于**元数据配置（Metadata-Driven）**自动渲染业务表单、表格、详情与搜索条的 UI 组件库。

**设计主线**：用 JSON 配置（`ModelField[]` / `DDataDetailFieldConfig[]` / `KeywordFieldOption[]`）描述"渲染什么"，引擎按 `type` 派发给渲染器（`h()` + `switch`），渲染器从 **adapter（适配层）** 取得具体控件并实例化——配置、引擎与控件三者解耦。

**adapter 是架构核心**：引擎与渲染器只认元数据 `type`，从不直接绑定某个控件库；`type → 具体控件` 的绑定全部集中在 adapter（`adapter-import.ts` / `*.components.ts`）。**本规格以 PrimeVue 4 作为参考适配实现（the case）**——即 adapter 把每个 `type` 绑到一个 PrimeVue 控件。更换控件库 = 重写 adapter 一层，引擎、渲染分发、校验、布局逻辑均不改动。

### 1.1 组件清单

> **实现范围（Scope）**：本库暂时只交付 **4 个元数据驱动核心引擎**——`DDataModelEditor`（+ 内部 `FilterSelectField`）、`DDataDetail`、`DDataTable`（+ 内部 `DDataField`）、`SearchParam`。
> 其余组件（`DDataExchange` §11、`DImportDialog` §12、Dialogs §13、`DTitle` §14）**不纳入本库（deferred）**：成熟开源组件已足够，不必自造。相关章节仅作参考，不在交付清单内。

| 组件                | 路径                             | 职责                                      | 范围 |
| ------------------- | -------------------------------- | ----------------------------------------- | ---- |
| `DDataTable`        | `data/d-data-table.vue`          | 响应式数据表格 + 分页器                   | ✅ 核心 |
| `DDataField`        | `data/d-data-field.vue`          | DDataTable 内部单元格渲染器（非独立使用） | ✅ 核心（内部） |
| `DDataDetail`       | `data/d-data-detail/`            | 键值详情展示网格                          | ✅ 核心 |
| `DDataModelEditor`  | `data/d-data-model-editor/`      | 元数据驱动表单编辑器（核心引擎）          | ✅ 核心 |
| `FilterSelectField` | `data/d-data-model-editor/filter-select-field.vue` | filter-select 数据源 SFC（非独立使用） | ✅ 核心（内部） |
| `SearchParam`       | `search-param/search-param.vue`  | 元数据驱动搜索条                          | ✅ 核心 |
| `DDataExchange`     | `data/d-data-exchange.vue`       | 导出/导入/下载模板按钮栏                  | ⏸ 暂不实现 |
| `DImportDialog`     | `data/d-import-dialog.vue`       | 文件导入弹窗（上传 + 进度 + 结果展示）    | ⏸ 暂不实现 |
| `ModelDialog`       | `dialog/model-dialog.vue`        | CRUD 弹窗编排器                           | ⏸ 暂不实现 |
| `ConfirmDialogPlus` | `dialog/confirm-dialog-plus.vue` | Headless 确认弹窗（普通 + 危险两组）      | ⏸ 暂不实现 |
| `DetailDialog`      | `dialog/detail-dialog.vue`       | 通用详情弹窗容器                          | ⏸ 暂不实现 |
| `DTitle`            | `display/d-title.vue`            | 页面/区块标题组件                         | ⏸ 暂不实现 |

---

## 2. Core Concepts

- **Metadata Config（元数据配置）**：单个字段的配置元数据，定义数据类型、交互行为、数据源及校验规则。是所有元数据驱动组件的基础数据单元。
- **Engine（引擎层）**：核心容器组件（如 `DDataModelEditor`），负责收集元数据、管理表单状态、执行校验、按 `type` 派发渲染。
- **Renderer（渲染器）**：实现具体 `type` 渲染逻辑的纯函数，通过 `h()` 实现、`switch` 按 `type` 分发，**严禁模板 `v-if` 链**。
- **Adapter（适配层，架构核心）**：`type → 具体控件` 的唯一绑定点（`adapter-import.ts` / `*.components.ts`）。渲染器从 adapter 取控件，引擎/渲染器都不直接耦合任何控件库。本规格的 adapter 以 **PrimeVue 4** 为参考实现（the case）；换库即换 adapter。
- **Inline Functional Component（内联函数式组件）**：在 `<script setup>` 中定义 `const RenderList = () => ...`，在不拆分子组件的前提下实现循环渲染。

---

## 3. Architectural Design

### 3.1 分层架构

每个元数据驱动组件都遵循同一套分层：引擎管状态/校验/派发，渲染器按 `type` 用 `switch` 选择，控件实例从 adapter 取得。

```
配置（ModelField[] / DDataDetailFieldConfig[] / KeywordFieldOption[]）
        │  解析配置 · 管理 modelValue · 执行校验
        ▼
┌─────────────────────────────────────────────────────────────┐
│  引擎层（如 DDataModelEditor + editor-renderer）              │
│  按 field.type 派发，不认识任何具体控件                       │
└──────────────────────┬──────────────────────────────────────┘
                       │ type → 渲染器（switch 分发）
                       ▼
┌─────────────────────────────────────────────────────────────┐
│  渲染器（field-renderers.ts / *.renderer.ts）                │
│  switch(type) → h(adapter[type])                             │
└──────────────────────┬──────────────────────────────────────┘
                       │ 从 adapter 取控件，注入 modelValue / onUpdate:modelValue
                       ▼
┌─────────────────────────────────────────────────────────────┐
│  adapter（适配层，type → 控件绑定）                          │
│  参考实现：PrimeVue 4（+ 少量自定义 SFC，如 FilterSelectField）│
│  控件遵循 v-model 契约，消费 props，上报值变更                 │
└─────────────────────────────────────────────────────────────┘
```

- **引擎层**只关心解析配置、管理 `modelValue`、执行校验、按 `type` 派发，不关心控件长相。
- **渲染器**用 `switch(type)` 选择并 `h()` 实例化 adapter 提供的控件，**严禁模板 `v-if` 链**。
- **adapter** 是唯一与控件库耦合的层。换库只动这一层。

### 3.2 Adapter 契约

adapter 负责把每个 `type` 绑定到一个具体控件，并集中维护这些控件的 import（渲染函数中 `resolveComponent()` 失效，见 §3.5，故必须直接 import）。本规格的参考 adapter 绑定到 PrimeVue 4：

```typescript
// adapter-import.ts — 适配层（本规格以 PrimeVue 为参考实现）
export { default as InputText } from "primevue/inputtext";
export { default as Password } from "primevue/password";
export { default as InputNumber } from "primevue/inputnumber";
export { default as Select } from "primevue/select";
export { default as DatePicker } from "primevue/datepicker";
export { default as Textarea } from "primevue/textarea";
export { default as MultiSelect } from "primevue/multiselect";
export { default as Message } from "primevue/message";
```

换控件库时，只需把上面的 import 改绑到另一套等价控件，并保证它们满足 §6 的控件契约；渲染器的 `switch` 与引擎层不变。

### 3.3 渲染分发规则

字段类型分发通过 `h()` + `switch` 实现，控件从 adapter 取得，不在模板中写 `v-if` 链：

```typescript
// field-renderers.ts
import { InputText /* …其余控件 */ } from "./adapter-import"; // ← 控件来自 adapter
import FilterSelectField from "./filter-select-field.vue";    // 自定义 SFC

export function renderFieldByType(field: ModelField, ctx: FieldBindingContext): VNode | null {
  switch (field.type) {
    case 'text':          return h(InputText, { ... });        // adapter 提供
    case 'filter-select': return h(FilterSelectField, { ... }); // 自定义 SFC
    default:              return null;
  }
}

// ❌ 禁止：模板 v-if 链
// <InputText v-if="field.type==='text'" />
// <FilterSelectField v-else-if="field.type==='filter-select'" />
```

### 3.4 内联函数式组件

复杂列表渲染通过 `<script setup>` 内的内联 functional component 完成：

```typescript
// ✅ 正确：内联 functional component
const FieldRows = () => props.modelFields
  .map(field => renderFieldRow(field, ...))
  .filter(node => node !== null)
```

```vue
<template>
  <Form><FieldRows /></Form>
</template>
```

### 3.5 渲染函数中的控件 import 约束

**`resolveComponent()` 在 `.ts` 渲染函数中失效**（仅 SFC template 的编译阶段生效）。因此 adapter（§3.2）里所有给 `h()` 用的控件都必须**直接 import**，不能依赖自动注册——这正是 adapter 集中管理 import 的原因。

> SFC `<template>` 内仍可通过 `unplugin-vue-components` 自动注入控件，无需手动 import；该约束只针对 `h()` 渲染函数。

---

## 4. Metadata Schema Definition

### 4.1 ModelField（DDataModelEditor 使用）

```typescript
export const modelFieldTypes = [
  "text",
  "password",
  "number",
  "date",
  "normal-select",
  "filter-select", // 带筛选的单选下拉（字典或异步 API）
  "memo",
  "multi-select"
] as const;

export type ModelFieldType = (typeof modelFieldTypes)[number];

// 保留已知字面量的编辑器补全，同时仍接受任意字符串（运行时等价于 string）
export type LiteralUnion<T extends string> = T | (string & {});
export type ModelMode = LiteralUnion<"add" | "edit">;

// FilterSelectConfig：filter-select 字段的数据源配置
export type FilterSelectConfig =
  // dict 模式：字典对象映射（key→label）由调用方直接通过配置传入。
  // 组件库不查询任何 store、不做翻译——纯展示传入的数据。
  | { type: "dict"; dict: Record<string, string> }
  | {
      type: "api";
      load: (query: string) => Promise<Record<string, any>[]>;
      idField?: string; // 默认 'id'
      labelField?: string; // 默认 'name'
      labelOnly?: boolean; // 默认 false；false 时显示 "id - label"
      maxDisplay?: number; // 初始列表条数上限；不填则显示全部
      placeholder?: string; // filter 搜索框 placeholder，默认 '输入关键字搜索'
    };
// 异步搜索 API，load 函数由调用方提供，内部防抖 500ms

export type ModelField = {
  // ── 必填 ──────────────────────────────────────────
  type: ModelFieldType; // 映射到渲染器的 key
  label: string; // 界面显示的标签文本
  fieldName: string; // API 提交时使用的 key

  // ── 校验 ──────────────────────────────────────────
  required?: boolean; // 触发内置必填校验
  // 自定义校验（可同步可异步）：返回错误信息或 null；返回 Promise 时引擎自动 await。
  // 第二参数为整张表单当前值，支持跨字段校验（如确认密码）。详见 §5.5。
  validationRule?: (value: any, allValues?: Record<string, any>) => string | null | Promise<string | null>;

  // ── 数据映射 ──────────────────────────────────────
  viewFieldName?: string; // 表单绑定的 key（与 fieldName 不同时使用）
  primaryKey?: boolean; // edit 模式下显示为只读，不进入 FormField

  // ── 数据源 ────────────────────────────────────────
  config?: FilterSelectConfig; // filter-select 专用，字典或异步 API 配置
  options?: OptionMap[]; // normal-select / multi-select 静态选项

  // ── 行为控制 ──────────────────────────────────────
  hideCondition?: () => boolean; // 返回 true 时整行隐藏
  // 只读控制（统一规则，详见 §5.4）：
  //   boolean        → 所有模式统一只读 / 可编辑
  //   按模式映射对象 → 每个模式给 boolean 或 () => boolean（未列出的模式视为 false）
  // 注：primaryKey 字段无视本字段（见 §5.2）
  readonly?: boolean | Partial<Record<ModelMode, boolean | (() => boolean)>>;
};
```

> `OptionMap` 定义：`{ name: string; value: string | number }`

### 4.2 DDataDetailFieldConfig（DDataDetail 使用）

```typescript
export type DDataDetailViewFieldType = LiteralUnion<"text" | "badge" | "badges" | "progress" | "link">;

export interface DDataDetailFieldConfig {
  key: string; // data 对象的 key
  label: string;
  type: DDataDetailViewFieldType;
  props?: Record<string, any>; // 传给渲染器的额外配置（见 §9.1）
  span?: number; // 网格列跨度（仅 md+ 生效）
}
```

### 4.3 FilterKeywordOption（SearchParam 使用）

```typescript
// "boolean" 为预留类型（计划支持单一布尔筛选，待实现）
export type FilterKeywordOptionType = "text" | "boolean" | "select" | "tree-select" | "date" | "toggle";

export type SearchParamLayoutType = "submit" | "placeholder";

export interface FilterKeywordOption {
  title: string;
  fieldName: string;
  type: FilterKeywordOptionType;

  placeholder?: string;
  defaultValue?: unknown; // 清空时重置到此值，初始值也用此值
  span?: number; // 列跨度，默认 1
  loading?: boolean;
  options?: OptionMap[] | TreeGroupOption[];
  lazyLoadFunc?: () => OptionMap[]; // ⚠️ legacy：同步返回却名为 lazy、暂无调用点，待删/重设计
  tooltip?: string;
  onChange?: (value: unknown) => void; // 值变更回调（参数为新值本身）
  multipleToggle?: boolean; // toggle 是否支持多选
  props?: Record<string, unknown>; // 透传给底层 PrimeVue 组件
  collapsible?: boolean; // true → 放入"更多筛选"折叠区
}

export interface SearchParamLayoutOption {
  type: SearchParamLayoutType;
  span?: number;
}

export type KeywordFieldOption = FilterKeywordOption | SearchParamLayoutOption;
```

> `TreeGroupOption` 定义：`{ parent: OptionMap; children: OptionMap[] }`

---

## 5. MetadataForm Component Specification（DDataModelEditor）

`DDataModelEditor` 是承载配置驱动的核心组件，对应 §3.1 的「引擎层 + 渲染分发」：解析 `ModelField[]`、管理表单状态、执行校验、按 `type` 派发渲染。

### 5.1 输入（Props）

```typescript
export interface DDataModelEditorProp {
  modelFields: ModelField[]; // 元数据配置数组
  mode: ModelMode; // 当前操作模式
  loading: boolean; // true 时显示 ProgressSpinner，隐藏 Form
  columns?: 1 | 2 | 3; // 表单列数，默认 1
}
```

`v-model`（默认）：`modelData: Record<string, any>` — 双向绑定表单数据。

### 5.2 内部行为（Internal Mechanics）

1. **布局分发**：遍历配置项，通过 `renderFieldRow` 为每个字段构建包裹结构：
   - `primaryKey`（特殊只读，**完全无视 `readonly`、不可被其 override**）：`add` 模式 → **隐藏不渲染**（`null`）；`edit` 模式 → 锁死的只读 `InputText`（disabled，不含 `FormField`、不参与校验）；其它非 `edit` 模式同 `add`（隐藏）
   - `hideCondition()` 返回 true → `null`（跳过渲染）
   - `type === 'memo'` → 字段包裹容器加 class `'editor-field field-memo'`（占满整行）
   - 其他 → `FormField > [原子组件] + Message`（错误提示）

2. **状态同步**：原子组件触发值变更时，`onChange` 回调同时更新 PrimeVue Form 内部状态和 `modelData[key]`，并清除该字段过期的异步错误。

3. **多列布局**：外层 `.model-editor-form` = `grid-template-columns: repeat(columns ?? 1, minmax(0,1fr))`；每行 `.editor-field` = `grid-template-columns: 6rem minmax(0,1fr)`（标签固定 6rem + 控件自适应）；`memo`（`.field-memo`）= `grid-column: span columns` 占满整行；错误 `Message` = `grid-column: 2`。

> ⚠️ **耦合边界（重要）**：adapter 只解耦**控件**（§3）。`DDataModelEditor` 的**表单引擎本身建立在 PrimeVue 的 `@primevue/forms` 之上**——`Form` 容器、`FormField` 包裹、`resolver` 校验回调、`slotScope.props.onChange/onBlur`、内部 values 状态，都是 PrimeVue Forms 的契约。也就是说：
>
> - **换控件库**（InputText → 别的输入框）→ 只动 adapter，引擎不变；
> - **换表单库**（弃用 `@primevue/forms`）→ 需重写引擎层（`editor-renderer.ts` 的 `buildResolver` / `renderFieldRow`、`d-data-model-editor.vue` 的 Form 编排与异步校验合并），**不在 adapter 的解耦范围内**。
>
> 因此本规格把 `@primevue/forms` 视为引擎层的既定依赖，而非可插拔项；§5 全节的 `Form` / `FormField` / `resolver` / `slotScope` 均指 PrimeVue Forms。

### 5.3 文件职责（分层结构）

```
d-data-model-editor/
├── types.ts                  ← 所有类型的单一来源（§4.1）
├── adapter-import.ts         ← 组件库 UI 直接导入适配器（render fn 专用）
├── field-renderers.ts        ← Atomic Component 层：8 种控件渲染函数，switch 分发
├── filter-select-field.vue   ← filter-select 字段的 SFC 组件（dict + api 两种模式）
├── editor-renderer.ts        ← 引擎层：buildResolver + renderFieldRow
├── d-data-model-editor.vue   ← 入口 SFC：内联 FieldRows，expose validate
└── index.ts                  ← 公共导出
```

### 5.4 各字段类型的原子组件映射

> ⚙️ **本表「原子组件」「特殊行为」两列是 PrimeVue 参考 adapter 的细节**（控件名、`feedback`、`pt.root`、placeholder 文案等均为 PrimeVue 专有）。换控件库时随 adapter 整体替换，引擎层只认 `type`。这里**先按 PrimeVue 标记**，不抽象为通用契约。

| type            | 原子组件                   | 特殊行为                                 |
| --------------- | -------------------------- | ---------------------------------------- |
| `text`          | `InputText`                | —                                        |
| `password`      | `Password`                 | `feedback: false`                        |
| `number`        | `InputNumber`              | —                                        |
| `filter-select` | `FilterSelectField`（SFC） | 见 §6.3；v-model 绑定原始 ID 值          |
| `normal-select` | `Select`                   | 静态选项来自 `field.options`；placeholder `required ? '请选择' : '空选择'` |
| `date`          | `DatePicker`               | placeholder `'点选日期'`                 |
| `memo`          | `Textarea`                 | `rows=2, autoResize=false`；CSS 占满整行 |
| `multi-select`  | `MultiSelect`              | `pt.root: 'max-w-full'`（PrimeVue）；值为 `string[]` |

**只读（readonly）统一规则**（取代旧版各 type 各异的 readonly 列）：所有字段类型一视同仁，由 `field.readonly` 单一决定——

- `readonly: boolean` → 所有模式统一禁用 / 启用；
- 按模式映射对象 → 取当前 `mode` 对应项：是函数则调用取布尔，否则直接用布尔；该 `mode` 未列出视为 `false`。

控件 `disabled = resolveReadonly(field.readonly, mode)`：

```ts
function resolveReadonly(ro: ModelField['readonly'], mode: ModelMode): boolean {
  if (ro == null) return false;
  if (typeof ro === 'boolean') return ro;
  const v = ro[mode];
  return typeof v === 'function' ? v() : !!v;
}
```

> **`primaryKey` 是特例**：完全不读 `readonly`（不可被其 override）。`add` 及其它非 `edit` 模式 → 隐藏不渲染；`edit` 模式 → 锁死只读——见 §5.2。

### 5.5 校验架构（单一 validationRule，可同步可异步）

校验只有**一个**字段 `validationRule`，返回 `string | null | Promise<string | null>`。引擎按"返回值是不是 Promise"自动分流——同步返回走 PrimeVue resolver 即时标红，Promise 返回走异步轨。

`buildResolver(modelFields)` 生成 PrimeVue Form 的（同步）resolver：

1. 跳过 `primaryKey` 字段和 `hideCondition()` 为 true 的字段
2. 取字段名：`modelFieldName(field)` = `field.viewFieldName ?? field.fieldName`
3. 若 `required` 且值为空（`undefined` / `null` / `''` / **空数组 `[]`**）→ `errors[key] = [{ message: '${label}不能为空' }]` 并 **continue**（不再跑自定义规则）
4. 否则调 `validationRule(value, values)`（**第二参数是整张表单的值**）：
   - 返回 `string | null`（同步）→ 直接收集，随 resolver 即时反映；
   - 返回 `Promise` → resolver 无法同步等待，标记该字段 pending，转交下方异步轨。
5. 返回 `{ errors, values }` 给 PrimeVue Form

**异步轨**（仅当某字段 `validationRule` 返回 Promise 时启用）：

```
字段 blur     → 值非空则 asyncErrors[key] = await validationRule(value, values)（抛错置 null）
字段值变更    → asyncErrors[key] = null（清除过期异步错误）
validate()    → 并发重跑所有"返回 Promise"的可见字段，await Form.validate()，
                把 asyncErrors 合并进 Form 的 errors，返回统一错误表
```

UI 表现：必填字段 `<label>` 末尾附红色 `*`；必填为空时仅标红控件（`invalid`），**不显示 Message**；只有 `validationRule` 返回错误信息（同步或异步）才显示 `Message`。控件 `invalid` = `Form.invalid || !!asyncError`，同步与异步错误复用同一个 `Message` 渲染。

### 5.6 Expose

```typescript
defineExpose({
  validate: () => Promise<{ errors: Record<string, any[]>; values?: any }>
  // 合并了 validationRule 的同步错误与 Promise（异步）错误
});
```

### 5.7 index.ts 导出

```typescript
export { default as DDataModelEditor } from "./d-data-model-editor.vue";
export type { ModelFieldType, ModelField, ModelMode, FilterSelectConfig } from "./types";
export { modelFieldTypes } from "./types";
// 注意：DDataModelEditorProp 不导出（仅内部使用）
```

---

## 6. Atomic Component Requirements

adapter 提供的控件（PrimeVue 内建天然满足；自定义 SFC——如 §6.3 的 `FilterSelectField`——也必须满足）需遵循以下契约：

### 6.1 标准 V-Model 契约

统一接收 `modelValue` 并触发 `update:modelValue`，不得使用其他双向绑定方式：

```typescript
// ✅ 正确
const props = defineProps<{ modelValue: string }>();
const emit = defineEmits<{ (e: "update:modelValue", v: string): void }>();
```

### 6.2 只取所需 props

渲染器只把控件需要的 props 透传给它（例如 `text` 控件只接 `modelValue` / `placeholder` / `disabled`，不会收到 `config` / `options`）。控件对收到的多余字段也应保持健壮、不报错。

### 6.3 FilterSelectField（filter-select 专用 SFC）

`filter-select` 类型委托给 `filter-select-field.vue` SFC（不在 render 函数层直接用 PrimeVue 组件）。

**Props：**

```typescript
{
  modelValue: any              // 原始 ID 值（提交时直接使用）
  config: FilterSelectConfig   // 数据源配置（dict 或 api）
  invalid?: boolean
  disabled?: boolean
}
emit: 'update:modelValue'
```

**数据源模式：**

```
dict 模式（config.type === 'dict'）：
  挂载 → Object.entries(config.dict) → OptionItem[]（{ id: key, name: label }）
  组件库不查任何 store、不翻译——纯展示调用方通过 prop 传入的字典对象映射
  filter 纯前端（不触发 load），按下方“模糊匹配字段”比对
```

**模糊匹配字段（设计意图，⚠️ 字段名 / 位置 TBD，本版先不落实现）**

filter 比对的字段**不写死**，而是由一个可配置的字段名数组驱动（暂名 `labelLikeField`，名字待定），命中任一字段即保留：

```ts
// labelLikeField?: string[]   // 例：["name", "id", "quickPinyin", "quickThai"]
options.filter(item =>
  labelLikeField.some(f => String(item[f] ?? "").includes(query))
)
```

> 约束：dict 模式的选项来自 `Record<string,string>`，每项**只有 `id` 和 `name`** 两个字段，`labelLikeField` 实际只能取这两者；`quickPinyin` / `quickThai` 等附加匹配字段需 api 模式（`load()` 返回对象自带）或更丰富的数据源才有意义。`OptionItem.quickPinyin` 保留为可选，留待后续接入。

**api 模式 · 初始加载（⚠️ 实现前需在两种语义中择一）**

挂载时做一次初始加载，准备好"当前值对应的选项"与"默认候选列表"。取决于后端对空关键字的约定，二选一：

- **方案 A（全量回填）**：`load('')` 取权限内完整列表 → 若存在 `modelValue`，把命中项置顶 → 按 `maxDisplay` 截断。适合选项集有限的字段（县区、中心站）。
- **方案 B（按值反查）**：有值时 `load(String(modelValue))` 反查当前项，无值时 `load('')` 取默认候选 → `dedupeById` 合并 → 按 `maxDisplay` 截断。适合选项集很大的字段（站点）。

两种语义共同：用户输入 → 防抖 500ms（`DEBOUNCE_DURATION`）→ `load(query)` → 替换候选列表（不受 `maxDisplay` 限制）。`dict` 模式不触发 `load`，纯前端 filter。

> 这个方案并不是最优方案，只是当前最能想到的，v1先实现出来

**OptionItem 内部结构：**

```typescript
type OptionItem = { id: any; name: string; quickPinyin?: string };
```

显示名称规则：

- `labelOnly: true` → 直接显示 `item[labelField]`
- `labelOnly: false`（默认）→ `"${item[idField]} - ${item[labelField]}"`

**提交值**：`modelValue` 直接就是 ID（`OptionItem.id`），无需在提交时二次转换。

**编辑模式回填（Edit Mode Backfill）：**

父组件打开编辑弹窗时，只需把原始行数据赋给 `modelData`（`formData = { ...row }`），传入的 `modelValue` 即原始 ID。组件在初始加载（§上方 A/B 方案）中解析出该 ID 对应的选项并回填显示名，父组件无需手动查名：

```
edit 弹窗打开
  → modelData.cityId = row.cityId  （原始 ID，如 "450100"）
  → FilterSelectField 初始加载解析出 { id: "450100", name: "南宁市" }
  → Select 显示 "南宁市"（或 "450100 - 南宁市"）
  → 用户改选后 emit update:modelValue → 写回 modelData.cityId
  → 提交时 resultModel.cityId = modelData.cityId  （ID 直接透传）
```

> `viewFieldName` 的作用：当表单绑定 key 与提交 key 不同时使用（如显示用 `cityName`，提交用 `cityId`）。
> `filter-select` 不需要 `viewFieldName`，因为它的 `modelValue` 本身就是 ID，显示文本由组件内部管理。

---

## 7. Directory Structure

```
src/components/
├── data/
│   ├── d-data-table.vue           # 表格（含类型导出）
│   ├── data-table.ts              # 操作按钮样式映射（opButtonStyle）
│   ├── d-data-field.vue           # 表格单元格渲染器（内部子组件）
│   ├── d-data-exchange.vue        # 导入导出按钮栏
│   ├── d-import-dialog.vue        # 文件导入弹窗
│   ├── d-data-detail/
│   │   ├── d-data-detail.vue
│   │   ├── d-data-detail.types.ts
│   │   └── d-data-detail.renderer.ts
│   └── d-data-model-editor/
│       ├── d-data-model-editor.vue
│       ├── types.ts
│       ├── adapter-import.ts      # PrimeVue 组件直接 import 适配器
│       ├── editor-renderer.ts
│       ├── field-renderers.ts
│       ├── filter-select-field.vue
│       └── index.ts
├── display/
│   └── d-title.vue                # 标题组件
├── search-param/
│   ├── search-param.vue
│   ├── search-param.types.ts
│   ├── search-param.renderer.ts
│   ├── search-param.components.ts
│   └── search-param.constant.ts
└── dialog/
    ├── confirm-dialog-plus.vue
    ├── model-dialog.vue
    └── detail-dialog.vue
```

---

## 8. DDataTable

### 8.1 类型定义

```typescript
export interface DDataTableField {
  name: string;
  atomName?: string; // 可选，备用字段名
  text: string;
  bold?: boolean;
  minWidth?: number;
  sortable?: boolean;
  hideOnMobile?: boolean; // 移动端隐藏此列
  align?: "left" | "center" | "right"; // 桌面端单元格文本对齐，默认 left

  // 特殊渲染模式（colorFunc 和 computeFunc 同时存在时委托给 DDataField）
  colorTranscriptStyle?: "badge" | "badges" | "progress";
  colorFunc?: (item: any, data: Record<string, any>) => any;
  computeFunc?: (item: any, data?: Record<string, any>) => any;
}

export interface DDataTableOperation {
  type: "add" | "edit" | "delete" | "detail" | "custom" | "info";
  text: string;
  customRoot?: string; // type='custom' 时追加到按钮根元素的 class（PrimeVue adapter：pt.root）
  role?: string; // 预留权限控制
  hideCondition?: (data: any) => boolean; // 返回 true 则隐藏此按钮
  operation?: (data: any) => any;
}

export interface DDataTablePagingModel {
  first: number; // Paginator offset（0-based）
  total: number;
  size: number;
  current: number; // 1-based（当前页）
  pages: number; // 总页数
}
```

### 8.2 Props & Models

| Prop/Model       | 类型                    | 默认值     | 说明                    |
| ---------------- | ----------------------- | ---------- | ----------------------- |
| `data`           | `any[]`                 | —          | 表格数据                |
| `fields`         | `DDataTableField[]`     | —          | 列配置                  |
| `operations`     | `DDataTableOperation[]` | —          | 操作按钮列              |
| `pageable`       | `boolean`               | `true`     | 是否显示分页器          |
| `loading`        | `boolean`               | —          | 加载态                  |
| `size`           | `string`                | `'normal'` | PrimeVue DataTable size |
| `v-model:paging` | `DDataTablePagingModel` | —          | 分页状态双向绑定        |

`paging` 在 `onMounted` 时初始化为 `{ current:1, first:0, total:0, size:10, pages:1 }`。

### 8.3 响应式行为

**桌面端**（`smAndDown === false`）：PrimeVue `DataTable`，横向滚动，操作列 `frozen` 冻结右侧。

**移动端**（`smAndDown === true`）：竖向 `<table>` 卡片布局：

- 每行渲染为 `<tr>` 卡片，`<td>` 用 `before:content-[attr(data-label)]` 显示列名
- 操作收进 `⋮` 图标按钮，弹出 PrimeVue `Menu`（popup），所有行**共享同一个 Menu 实例**
- `hideOnMobile: true` 的字段不渲染（通过 `mobileFields` computed）
- delete 红色、edit 琥珀色通过 `:deep(.op-item-delete)` / `:deep(.op-item-edit)` 覆盖

### 8.4 单元格渲染（DDataField）

桌面端与移动端**共用同一判定** `delegatesToField(col)`（避免两套模板漂移），满足时把单元格委托给 `DDataField`：

```ts
delegatesToField(col) = col.colorTranscriptStyle === 'progress' || !!(col.colorFunc && col.computeFunc)
```

`DDataField` 内部按 `colorTranscriptStyle` 渲染：

| `colorTranscriptStyle` | 渲染                                             |
| ---------------------- | ------------------------------------------------ |
| `'badge'`              | 单个 `<Badge>`，`colorFunc` 返回值作为 Badge 根元素 class（PrimeVue adapter：`pt.root`） |
| `'badges'`             | 值为数组，每项渲染一个 `<Badge>`；空数组显示"无" |
| `'progress'`           | `<TableProgressBar>`，值取 `data[col.name]`       |

未委托时：有 `computeFunc` → 调用 `computeFunc(data[col.name], data)` 显示文本；否则直接显示 `data[col.name]`。

> `badge` / `badges` 需要 `colorFunc + computeFunc`；`progress` 仅凭 `colorTranscriptStyle==='progress'` 即委托，**无需** `colorFunc/computeFunc`，桌面与移动端一致。

### 8.5 操作按钮语义

每个操作 `type` 对应一种语义角色与配色基调（具体落地为何种控件样式由 adapter 决定）：

| type     | 语义   | 配色基调      |
| -------- | ------ | ------------- |
| `add`    | 新增   | 成功 / 绿     |
| `edit`   | 编辑   | 警示 / 琥珀   |
| `delete` | 删除   | 危险 / 红     |
| `detail` | 详情   | 信息 / 蓝     |
| `info`   | 次要   | 中性 / 灰     |
| `custom` | 自定义 | 由 `customRoot` 决定 |

> ⚙️ **PrimeVue 专有，不属于抽象契约**：参考 adapter（`data-table.ts` 的 `opButtonStyle`）把上表映射为 PrimeVue 的 `severity` preset + `pt` passthrough，并在桌面端追加紧凑文字按钮样式。这些 `preset`/`pt`/`severity` 是 PrimeVue 细节，换库时随 adapter 一并替换，**不要把它带进引擎层或其它组件的对外契约**。

### 8.6 分页模式

```typescript
// 父组件标准用法
const paging = ref<DDataTablePagingModel>({ first: 0, total: 0, size: 10, current: 1, pages: 1 });
watch([() => paging.value.first, () => paging.value.size], fetchData);
```

```vue
<DDataTable :data="list" :fields="fields" v-model:paging="paging" :loading="loading" />
```

---

## 9. DDataDetail

### 9.1 各类型 props 说明

| type       | props 字段                                                        | 说明                                                |
| ---------- | ----------------------------------------------------------------- | --------------------------------------------------- |
| `text`     | `formatter?: (value: any, data?: any) => string`                  | 自定义格式化函数；无 formatter 时值为空显示 `"--"`，有则空值完全交给 formatter |
| `badge`    | `dict`；`colorClass`；`size`（默认 `"large"`）  | 值通过 dict 映射为文本，无匹配显示 `"--"` |
| `badges`   | 同 `badge` 逐项应用                                               | 值为数组，逐项渲染 Badge；空/空数组显示"无"          |
| `progress` | `maxValueField?: string`；`fixed?: number`                        | 按 `(value / data[maxValueField]) * 100` 算百分比并 clamp 到 0–100（`maxValueField` 缺省按 100），`fixed` 控制小数位，渲染为进度条控件（adapter 提供，如 `TableProgressBar`） |
| `link`     | `urlPrefix?: string`（默认 `"/"`）；`idKey?: string`              | 拼接 `urlPrefix + data[idKey]`，渲染 `<a class="detail-field__link">`；文本取值，空则回退 `"View"` |

**badge 样式（`colorClass`）**：值 → Tailwind 类名字符串，与控件库无关、可移植，契合 adapter 的解耦理念。无匹配项时不加额外配色：

```typescript
colorClass: { online: 'text-green-700 bg-green-100', offline: 'text-red-700 bg-red-100' }
```

### 9.2 布局

- CSS Grid：`grid-cols-2`（xs）/ `grid-cols-3`（md+）
- 相邻格之间用 `gap-px bg-slate-100` 形成分割线视觉效果
- `span` 通过 CSS 变量 `--grid-column-span` 注入 → `grid-column: span var(--grid-column-span, auto)`（仅 md+ 生效）
- 每个字段单元格：`<dt>` 灰色小标签 + `<dd>` 深色值文本，纵向排列

### 9.3 渲染架构

```typescript
// d-data-detail.vue — 内联 functional component
const RenderList = () => props.config.map(fieldConfig => renderDetailItem(fieldConfig, props.data));
```

`renderDetailItem` 在 `d-data-detail.renderer.ts` 中通过 `h()` + `switch(config.type)` 分发，**无 v-if 链**。
返回完整的 `<div class="detail-field">` → `<dt>` + `<dd>` 结构。

### 9.4 使用示例

```typescript
const config: DDataDetailFieldConfig[] = [
  { key: "name", label: "站点名称", type: "text" },
  {
    key: "status",
    label: "状态",
    type: "badge",
    props: {
      dict:       { online: "在线", offline: "离线" },
      colorClass: { online: "text-green-700 bg-green-100", offline: "text-red-700 bg-red-100" }
    }
  },
  { key: "level", label: "水位", type: "progress", props: { maxValueField: "maxLevel", fixed: 1 } },
  { key: "desc",  label: "备注", type: "text", span: 2 }
];
```

---

## 10. SearchParam

### 10.1 设计要点（与 MetadataForm 的对比）

`SearchParam` 是独立的元数据驱动搜索条引擎，与 DDataModelEditor 平行存在：

|              | DDataModelEditor                 | SearchParam                                    |
| ------------ | -------------------------------- | ---------------------------------------------- |
| 场景         | 数据录入（新增/编辑）            | 数据过滤（搜索）                               |
| value 持有   | 父组件（v-model）                | 组件内部（`reactive<Record<string,unknown>>`） |
| 提交方式     | 调用 `validate()` 再由父组件提交 | emit `search` 事件                             |
| 字段类型系统 | `ModelFieldType`（8 种）         | `FilterKeywordOptionType`（5 种过滤 + `boolean` 预留 + 2 种布局） |
| 布局         | 垂直表单行（可多列）             | 水平 CSS Grid 栅格                             |

### 10.2 Props & Emits

```typescript
interface SearchParamProp {
  fieldOptions: KeywordFieldOption[]; // 字段配置（value 不在此定义，由组件内部管理）
}

interface SearchParamsEmit {
  (e: "search", paramData: Record<string, unknown>): void;
}
```

### 10.3 各字段类型

| type          | 组件           | 值类型                 | 说明                                                                                          |
| ------------- | -------------- | ---------------------- | --------------------------------------------------------------------------------------------- |
| `text`        | `InputText`    | `string`               | —                                                                                             |
| `select`      | `MultiSelect`  | `unknown[]`            | 多选，placeholder `"全部"`；支持 `props.filter`、`props.maxSelectedLabelsToDisplay`（→ PrimeVue `maxSelectedLabels`）、`props.showClearButton` |
| `tree-select` | `TreeSelect`   | `unknown`              | 支持 `TreeGroupOption[]` 格式，自动规范化为 PrimeVue 树节点；value slot 自定义显示"已选 N 项"（父节点不计数） |
| `date`        | `DatePicker`   | `Date[]`               | 固定 `selectionMode: 'range'`                                                                 |
| `toggle`      | `SelectButton` | `unknown \| unknown[]` | `multipleToggle:true` 则多选                                                                  |
| `boolean`     | 预留（待实现） | `boolean`              | 计划支持单一布尔筛选（如开/关三态）；`renderField` 需补对应分支                               |
| `submit`      | `Button×2`     | —                      | 自动生成；`清空`(secondary) + `搜索`(primary)                                                 |
| `placeholder` | `div`          | —                      | 自动生成，网格对齐用；`< md`（< 768px）隐藏（`!hidden md:!flex`）                             |

> `showClearButton`：控制是否显示清除按钮，按 `showClearButton ?? true` 解析——缺省显示，显式传 `false` 即隐藏。

### 10.4 架构要点

**搜索按钮自动定位（processSearchParams）：**
模拟 CSS Grid 自动放置算法，精确计算末行剩余列数，在末尾插入 N 个 `placeholder` + 1 个 `submit`，保证搜索按钮始终对齐末尾列。

**日期值归一化（generateSearchQuery）：**
`date` 字段 emit 前逐个 `parseTimeFormattedForSerialize` 序列化、剔除 `Invalid Date`，再归一化为长度 2 区间——只选 1 个 → `[d, d]`；选 ≥2 个 → `[d0, d1]`；空则不带该参数。

**折叠区（collapsible）：**
`collapsible: true` 的字段从主网格分离，放入 PrimeVue `<Panel toggleable>` 折叠区（标题"更多筛选"，默认收起）。点击 Panel Header 任意位置切换展开/收起（不仅限于 toggle button）。

**列跨度：**
CSS 变量 `--span: N`，`grid-column: span var(--span, 1)`（sm+ 断点生效；xs 断点下全部占满 1 列）。

**响应式断点：**

```
<  640px  → 1 列（XS）
640-767px  → 2 列（SM）
768-1279px → 3 列（MD）
≥ 1280px  → 4 列（XL）
```

**移动端紧凑化：**
覆盖 Aura CSS 变量 `--p-form-field-padding-x/y` 整体缩小控件，无需修改 TS 代码。

**value 状态管理：**
内部 `reactive<Record<string, unknown>>` 持有所有字段当前值，初始化时使用 `defaultValue` 填充。
点击搜索 → `generateSearchQuery` 过滤空值后 emit；点击清空 → 所有字段重置到 `defaultValue` 并立即 emit。

**日期字段特殊处理：**
`generateSearchQuery` 对 `date` 类型调用 `parseTimeFormatted` 将 `Date[]` 序列化为字符串数组。

### 10.5 使用示例

```typescript
const fieldOptions: KeywordFieldOption[] = [
  { title: "站点名称", fieldName: "stationName", type: "text" },
  {
    title: "所在城市",
    fieldName: "cityCode",
    type: "select",
    options: [{ name: "南宁", value: "450100" }],
    props: { filter: true }
  },
  {
    title: "监测类型",
    fieldName: "monitorType",
    type: "toggle",
    options: [{ name: "水位", value: "WL" }],
    multipleToggle: true
  },
  {
    title: "设备协议",
    fieldName: "protocol",
    type: "select",
    options: protocolOptions,
    collapsible: true
  } // 进入折叠区
];
```

```vue
<SearchParam :field-options="fieldOptions" @search="onSearch" />
```

---

## 11. DDataExchange

> ⏸ **不纳入本库（deferred）**：成熟现成的按钮栏组件已足够，本库不实现。以下内容仅作参考。

用于列表页顶部的批量操作按钮栏（导出、下载模板、导入）。

```typescript
// Props
interface DDataExchangeProp {
  exportLoading: boolean       // 导出中状态（对应"导出当前结果"按钮）
  templateLoading: boolean     // 模板下载中状态
  progressBarValue: number     // 0–100；exportLoading 或 progressBarValue > 0 时显示进度条
}

// Emits
(e: 'export'): void             // 点击"导出当前结果"
(e: 'file-import'): void        // 点击"导入"
(e: 'downloadTemplate'): void   // 点击"下载模板"
```

固定渲染三个按钮：`导出当前结果`（success）、`下载模板`（secondary）、`导入`（info）。
移动端（`smAndDown`）隐藏按钮文字，仅显示图标。
进度条显示在按钮左侧（`order-1`），按钮居右（`order-2`），移动端垂直排列后顺序相反。

---

## 12. DImportDialog

> ⏸ **不纳入本库（deferred）**：本库不实现，以下内容仅作参考。

独立的文件导入弹窗，**不依赖** `DDataExchange`，可单独使用。

### 12.1 类型定义

```typescript
export interface ImportResultItem {
  type: "error" | "warning" | "success" | "info";
  row?: number; // 出错行号
  col?: number; // 出错列号
  field?: string; // 出错字段名
  message: string;
}

export interface ImportUploadResult {
  items: ImportResultItem[]; // 逐条导入结果
  successCount?: number; // 成功数量（用于判断 ok/zero 样式）
  successText?: string; // 成功摘要文本（支持 \n 换行）
}
```

### 12.2 Props & Model

```typescript
// Props
{
  uploadFn: (file: File, onProgress: (pct: number) => void) => Promise<ImportUploadResult>
  title?: string    // 默认 '数据导入'
  accept?: string   // 默认 '.xls,.xlsx,.csv'
}

// v-model:visible (boolean)
```

### 12.3 内部状态与行为

| 状态             | 类型                         | 说明                              |
| ---------------- | ---------------------------- | --------------------------------- |
| `selectedFile`   | `File \| null`               | 当前选中文件                      |
| `uploading`      | `boolean`                    | 上传进行中（禁止重复上传）        |
| `uploadProgress` | `number`                     | 0–100，通过 `onProgress` 回调更新 |
| `uploaded`       | `boolean`                    | 已上传过（防止重复提交）          |
| `result`         | `ImportUploadResult \| null` | 上传结果                          |

**防重复上传：** `uploaded` 为 true 时再次点击上传 → 在结果区显示警告提示，不发起请求。
**弹窗关闭：** 触发 `clearFile` 重置所有状态（不包括 `title`/`accept` 等 props）。

### 12.4 结果展示

结果区分为两部分，先显示成功摘要（`successText`），再逐条显示 `items`：

| 条目类型  | 背景色 | 图标                         |
| --------- | ------ | ---------------------------- |
| `error`   | 红色   | `pi pi-times-circle`         |
| `warning` | 琥珀色 | `pi pi-exclamation-triangle` |
| `success` | 绿色   | `pi pi-check-circle`         |
| `info`    | 蓝色   | `pi pi-info-circle`          |

条目标签格式：`第N行 第M列 (fieldName): message`（有哪些字段就显示哪些）。

### 12.5 使用示例

```typescript
const uploadFn = async (file: File, onProgress: (pct: number) => void) => {
  const formData = new FormData();
  formData.append("file", file);
  const res = await axios.post("/admin/station/import", formData, {
    onUploadProgress: e => onProgress(Math.round((e.loaded / (e.total ?? 1)) * 100))
  });
  return res.data as ImportUploadResult;
};
```

```vue
<DImportDialog v-model:visible="importVisible" :upload-fn="uploadFn" title="站点数据导入" />
```

---

## 13. Dialog Components

> ⏸ **不纳入本库（deferred）**：对话框类（ConfirmDialogPlus / ModelDialog / DetailDialog）成熟开源方案已足够，本库不实现。以下内容仅作参考。

### 13.1 ConfirmDialogPlus

对 PrimeVue `ConfirmDialog` 的 Headless 封装，提供**两个 group 实例**。

**注册规则**：全局只能注册一个实例，放置于 layout 根（`App.vue` 或主 layout）。

| group             | 适用场景                   | 图标           | 确认按钮            |
| ----------------- | -------------------------- | -------------- | ------------------- |
| `headless`        | 普通操作确认（提交、保存） | 蓝色圆圈问号   | 默认色              |
| `headless-danger` | 危险操作确认（删除、重置） | 红色圆圈感叹号 | `severity="danger"` |

```typescript
// 普通确认
const confirm = useConfirm();
confirm.require({
  group: "headless",
  header: "请问是否要提交?",
  message: "请在核对无误后点击确认",
  accept: () => {
    /* 确认 */
  },
  reject: () => {
    /* 取消 */
  }
});

// 危险操作
confirm.require({
  group: "headless-danger",
  header: "确认删除?",
  message: "删除后无法恢复",
  accept: () => {
    /* 删除 */
  }
});
```

### 13.2 ModelDialog

对话框 shell + 业务编排层。字段渲染完全委托给 `DDataModelEditor`，自身负责：响应式宽度计算、PrimeVue Form 校验触发、字段值类型转换、`ConfirmDialogPlus` 二次确认、HTTP 提交、Toast 反馈。

#### Props & Models

```typescript
type ModelDialogProp = {
  modelFields: ModelField[];
  mode: "add" | "edit" | string;
  modelName: string; // 弹窗标题实体名（e.g. "站点信息"）
  apiUrls?: Record<string, string>; // mode → API endpoint 映射（e.g. { add: '/admin/x/add', edit: '/admin/x/update' }）
  columns?: 1 | 2 | 3; // 传递给 DDataModelEditor 的列数（响应式缩减）
};

// v-model:visible   boolean
// v-model:modelData Record<string, any>

type ModelDialogEmit = {
  (e: "submitted", mode: string, newData?: Record<string, any>): void;
  // 提交成功后触发；newData 为提交的实际值，可用于刷新列表
  (e: "validate", model: Record<string, any>, setError: (msg: string) => void): void;
  // 在 FormField 校验通过后、二次确认前触发；调用 setError(msg) 可中止提交并弹 Toast
};
```

#### 响应式宽度

```
列数(props.columns) → 响应式列数(editorColumns)：
  smAndDown → 强制 1 列
  mdAndDown → min(columns, 2)
  其他      → columns

editorColumns → dialogStyle.minWidth：
  1 → 28rem
  2 → 42rem
  3 → 60rem
  移动端(smAndDown) → width: 95vw（覆盖以上）
```

#### 提交流程

```
点击"提交"
  → editorRef.validate()           ← 触发 PrimeVue Form 校验（内联显示错误）
  → 有 errors → 中止
  → 无 errors → 字段值转换（见下表）
  → emit('validate', model, setError)   ← 父组件自定义校验钩子
  → setError 被调用 → Toast warn + 中止
  → confirm.require('headless')    ← 二次确认
  → 确认 → axios.post(apiUrls[mode], resultModel)
  → 成功 → Toast success + visible=false + emit('submitted') + modelData=undefined
  → HTTP 错误 → Toast error（显示 res.data.msg / err.response.data.msg）
```

#### 字段值转换规则

| type                       | 转换逻辑                                                              |
| -------------------------- | --------------------------------------------------------------------- |
| `date`                     | `parseTimeFormattedForSerialize(modelValue)`（null/undefined → null） |
| `multi-select`             | `modelValue.map(parseInt)`                                            |
| 其他（含 `filter-select`） | 原值透传                                                              |

> `filter-select` 提交的是原始 ID 值，无需转换（FilterSelectField 内部 modelValue 即 ID）。

#### 类型导出

```typescript
// model-dialog.vue 的 <script lang="ts">（非 setup 块）
export type {
  ModelField,
  ModelFieldType,
  FilterSelectConfig
} from "@/components/data/d-data-model-editor";
export type ModelDialogMode = "add" | "edit" | string;
```

#### 使用示例

```typescript
import type { ModelField, ModelDialogMode } from "@/components/dialog/model-dialog.vue";

const fields: ModelField[] = [
  { fieldName: "id", label: "编号", type: "number", primaryKey: true },
  { fieldName: "name", label: "名称", type: "text", required: true },
  {
    fieldName: "cityId",
    label: "所属县区",
    type: "filter-select",
    config: { type: "api", load: q => cityService.search(q), labelOnly: true }
  },
  {
    fieldName: "phone",
    label: "手机号",
    type: "text",
    required: true,
    validationRule: v => (/^1[3-9]\d{9}$/.test(v) ? null : "手机号格式不正确")
  }
];
```

```vue
<ModelDialog
  v-model:visible="visible"
  v-model:model-data="formData"
  :model-fields="fields"
  :mode="mode"
  :columns="2"
  model-name="站点信息"
  :api-urls="{ add: '/admin/station/add', edit: '/admin/station/update' }"
  @submitted="fetchData"
  @validate="
    (model, setError) => {
      if (!model.phone) setError('手机号不能为空');
    }
  "
/>
```

### 13.3 DetailDialog

通用详情弹窗容器，`<slot />` 透传，不关心内容结构。

```typescript
interface DetailDialogProp {
  title: string;
}
// v-model:visible (boolean)  |  emit: close
```

**宽度：** 移动端 `90dvw`，`md:` `40rem`（min-width），`lg:` `50rem`（min-width）。

```vue
<DetailDialog v-model:visible="detailVisible" title="站点详情" @close="onClose">
  <DDataDetail :data="detailData" :config="detailConfig" />
</DetailDialog>
```

---

## 14. DTitle

> ⏸ **不纳入本库（deferred）**：本库不实现，以下内容仅作参考。

页面/区块标题组件。通过 `props.level` 动态渲染 `h1`–`h5`，提供统一的渐变背景 + 边框样式。

### 14.1 Props

```typescript
withDefaults(
  defineProps<{
    level?: "h1" | "h2" | "h3" | "h4" | "h5" | string;
  }>(),
  {
    level: "h1"
  }
);
```

### 14.2 样式

固定基础类：`rounded-md font-bold text-xl h-8 border flex gap-2 items-center p-2 bg-gradient-to-r`

颜色通过父组件传入的 class 覆盖（Tailwind `text-*`、`bg-*`、`border-*`），实现主题化。

### 14.3 使用示例

```vue
<!-- 默认 h1，蓝色主题 -->
<DTitle class="text-blue-500 bg-blue-200 border-blue-400">设备信息</DTitle>

<!-- h2 标题 -->
<DTitle level="h2" class="text-emerald-600 bg-emerald-100 border-emerald-300">
  <i class="pi pi-map-marker" />
  站点列表
</DTitle>
```

---

## 15. Component Composition Patterns

### 15.1 标准列表页

```
SearchParam → emit('search', params) → fetchData
  ↓
DDataTable :data :fields :operations v-model:paging
  → operation('edit', row)   → ModelDialog → emit('submitted') → fetchData
  → operation('detail', row) → DetailDialog > DDataDetail
  → operation('delete', row) → confirm.require('headless-danger') → axios.delete → fetchData
```

### 15.2 含导入导出的列表页

```vue
<DTitle class="...">站点管理</DTitle>
<DDataExchange
  :export-loading="exportLoading"
  :template-loading="templateLoading"
  :progress-bar-value="exportProgress"
  @export="handleExport"
  @file-import="importVisible = true"
  @download-template="handleDownloadTemplate"
/>
<DImportDialog v-model:visible="importVisible" :upload-fn="uploadFn" />
<SearchParam :field-options="fieldOptions" @search="onSearch" />
<DDataTable ... />
```

### 15.3 组件依赖关系（单向）

```
ModelDialog
  └── DDataModelEditor
        ├── types.ts
        ├── adapter-import.ts
        ├── editor-renderer.ts
        ├── field-renderers.ts
        └── filter-select-field.vue

DDataTable
  └── DDataField（单元格特殊渲染）

DImportDialog（完全独立）

DetailDialog + DDataDetail（通过 slot，无直接依赖）

SearchParam（独立，不依赖 data/ 任何组件）

DTitle（完全独立）
```

**规则**：`data/` 核心组件不得 import `dialog/` 或 `search-param/` 中的任何内容，避免循环依赖。

---

## 16. Naming & Packaging Conventions

- **`D` 前缀**：通用展示/编辑组件（`DDataTable`、`DDataDetail`、`DDataModelEditor`、`DTitle`）。业务特定组件不使用 D 前缀。
- **文件夹模块**：逻辑超过单文件的组件提取为独立文件夹，通过 `index.ts` 导出公共接口。
- **`kebab-case`**：所有 `.vue` 和 `.ts` 文件名使用 kebab-case。

未来拆包边界（包 scope 名待定——衍生库名为 `d-components`，下表 `@scope/` 仅占位）。**「依赖」列只列真实运行时依赖：核心引擎不依赖任何具体控件库**，PrimeVue 4 仅作为参考 adapter 实现（reference adapter），换库即换 adapter：

| 包名                  | 包含                                                          | 依赖                                              | 范围 |
| --------------------- | ------------------------------------------------------------ | ------------------------------------------------- | ---- |
| `@scope/data`         | DDataTable(+DDataField), DDataDetail, DDataModelEditor(+FilterSelectField) | 不依赖任何组件；reference adapter: PrimeVue 4 | ✅ 核心 |
| `@scope/search-param` | SearchParam                                                   | `@scope/data`（OptionMap）；reference adapter: PrimeVue 4 | ✅ 核心 |
| `@scope/data` ⏸       | DDataExchange, DImportDialog                                 | reference adapter: PrimeVue 4                     | ⏸ 暂不实现 |
| `@scope/dialog` ⏸     | ModelDialog, ConfirmDialogPlus, DetailDialog                 | `@scope/data`；reference adapter: PrimeVue 4      | ⏸ 暂不实现 |
| `@scope/display` ⏸    | DTitle                                                        | 不依赖任何组件（仅 Tailwind 样式）                | ⏸ 暂不实现 |

---

## 17. Implementation Order（for AI models）

按以下顺序分步实现，不要一次性生成所有代码。**仅 1–14 步为衍生库首批范围**；15 步起对应 §11–§14 的组件，已**标记暂不实现（deferred）**，需要时再做。

**核心范围（首批实现）：**

1. **`d-data-model-editor/types.ts`** — `ModelField`（含统一的 `validationRule(value, allValues?) => string | null | Promise<string | null>`）、`ModelMode`（`LiteralUnion`）、`FilterSelectConfig`（dict / api 两模式）核心类型（§4.1）
2. **`d-data-model-editor/adapter-import.ts`** — PrimeVue 组件直接 import 适配器（§3.5）
3. **`d-data-model-editor/filter-select-field.vue`** — dict/api 两种模式的筛选下拉（§6.3，注意 api 初始加载语义待定）
4. **`d-data-model-editor/field-renderers.ts`** — 8 种控件渲染函数，`switch` 分发（§5.4）
5. **`d-data-model-editor/editor-renderer.ts`** — `buildResolver` + `renderFieldRow`（§5.5）
6. **`d-data-model-editor/d-data-model-editor.vue`** — 入口 SFC，内联 FieldRows，异步校验合并，expose `validate`（§5.5–5.6）
7. **`d-data-model-editor/index.ts`** — 公共导出（§5.7，不导出 `DDataModelEditorProp`）
8. **`d-data-detail/d-data-detail.types.ts`** — `DDataDetailFieldConfig` 类型（§4.2）
9. **`d-data-detail/d-data-detail.renderer.ts`** — `h()` 渲染器，各 type 分发（§9.3）
10. **`d-data-detail/d-data-detail.vue`** — 内联 RenderList，CSS Grid 布局（§9）
11. **`d-data-table.vue` + `data-table.ts` + `d-data-field.vue`** — 双模板分支，v-model:paging，移动端 Menu，opButtonStyle（§8）
12. **`search-param/search-param.types.ts`** — `FilterKeywordOption`、`KeywordFieldOption`（§4.3）
13. **`search-param/search-param.components.ts` + `search-param.renderer.ts`** — 各字段控件渲染函数 + `renderField` switch 分发 + 工具函数（§10.3–10.4）
14. **`search-param/search-param.vue`** — 内联 RenderMain/RenderCollapsible，Panel 折叠区（§10）

**⏸ 暂不实现（deferred，需要时再做）：**

1. `d-data-exchange.vue` — 三按钮 + ProgressBar（§11）
2. `d-import-dialog.vue` — 文件上传 + 进度 + 结果列表（§12）
3. `display/d-title.vue` — 动态标签 + 渐变背景（§14）
4. `dialog/confirm-dialog-plus.vue` — 双 group Headless ConfirmDialog 封装（§13.1）
5. `dialog/detail-dialog.vue` — slot 透传 Dialog 容器（§13.3）
6. `dialog/model-dialog.vue` — 编排层：响应式宽度 + submit 流程 + validate emit + apiUrls 映射（§13.2）
