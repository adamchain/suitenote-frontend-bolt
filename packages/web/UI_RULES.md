# UI Rules — Design System Contract

Follow these rules so the app stays consistent and CSS stays minimal. No exceptions without team agreement.

---

## 1. No hex colors in `className`

- **Do not use:** `bg-[#0f0f11]`, `border-[#1f1f23]`, `hover:bg-[#18181b]`, `text-[#fff]`, etc.
- **Use design tokens instead:**
  - Page background: `bg-background`
  - Panel/card surfaces: `bg-card`
  - Row hover: `hover:bg-muted/50` or `hover:bg-accent/50`
  - Borders: `border-border`
  - Text: `text-foreground`, `text-muted-foreground`
- **Exception:** Dynamic color chips, charts, or brand assets that need a fixed hex may use inline styles or a small allowlist (document in this file).

---

## 2. No raw form elements

- **Do not use:** raw `<input>`, `<select>`, `<textarea>` with custom classes.
- **Use:** Components from `components/ui/Form` (Input, Select, TextArea, DatePicker, Checkbox, etc.) or `FormHook` wrappers.
- **Exception:** Hidden inputs, file inputs used with a custom trigger, or specialized editors (doc editor, spreadsheet).

---

## 3. No raw buttons

- **Do not use:** `<button className="...">` with one-off styles.
- **Use:** `Button` or `IconButton` from `components/ui/Button` with the appropriate variant (`primary`, `outline`, `ghost`, `danger`).

---

## 4. All module pages use the same layout

- **Do not use:** Hand-rolled `PageSectionPage` + `PageHeader` + custom divs in every module.
- **Use:** `ModulePage` from `components/modules/_shared` with `title`, `subtitle`, `actions`, `toolbar`, `tabs`, `stats`, and `children`.
- Detail pages should use `ModuleDetailShell` (or `PageSectionPage` + shared patterns) and `RightDrawer` where applicable.

---

## 5. List UIs use shared primitives

- **Do not use:** Repeated wrappers like `rounded-lg border border-[#1f1f23] bg-[#0f0f11]` on every list.
- **Use one of:**
  - `DataTable` for tabular data
  - `RecordCardGrid` + `RecordCard` for card grids
  - `ListShell` or `ModuleListShell` for custom list containers (with optional header slot)
  - `ListItem` for single rows

---

## 6. Empty states use shared components

- **Do not use:** Custom `<p className="text-base font-medium text-white">No X found</p>` or similar.
- **Use:** `EmptyState`, `NoResultsState`, or `NoDataState` from `components/ui/EmptyState` with `icon`, `title`, `description`, and optional `action`.

---

## 7. Toggles and switches

- **Do not use:** Custom checkbox/switch markup with long `peer-checked:...` class strings.
- **Use:** The shared `Switch` (+ `Label`) from the UI kit, or a shared `SettingToggleRow`-style wrapper for settings pages.

---

## Enforcement

- **Lint:** `npm run lint` must pass. Consider `eslint-plugin-tailwindcss` to discourage arbitrary hex colors.
- **Prettier:** Use `prettier-plugin-tailwindcss` so Tailwind class order is consistent and duplication is easier to spot.
- **Code review:** Check that new pages use `ModulePage`, shared Form components, and design tokens.

---

*Last updated: Phase 1–2 design system refactor.*
