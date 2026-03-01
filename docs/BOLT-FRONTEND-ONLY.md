# Using This Repo in Bolt.new (Frontend Only)

Bolt.new has a **context limit**. To avoid "project too large" and keep the AI focused on **frontend styles and the web app only**, use the following.

## What Gets Included for the AI

- **`packages/web/`** — Admin UI (React, Vite, styles, `src/ui/`, components, pages)
- **`packages/shared/`** — Shared types/constants used by web
- Root config needed for workspaces (`package.json`, etc.)

## What Is Excluded (via `.bolt/ignore`)

- **`packages/api/`** — Backend (not needed for frontend styling or UI work)
- `node_modules/`, `dist/`, `build/`, `.next/`, `coverage/`, `.turbo/`
- `.env*`, IDE/OS junk, logs, temp files

So Bolt only “sees” frontend and shared code; the rest of the repo is ignored for AI context.

---

## Step-by-Step: Add Frontend to Bolt.new

### 1. Connect the repo to Bolt

- In [bolt.new](https://bolt.new), use **Git** (or **Import**) and point at this repo.
- Open the project so the full repo is there.

### 2. Use the existing `.bolt/ignore`

- This repo already has **`.bolt/ignore`** at the root.
- It excludes `packages/api/` and the usual bloat (node_modules, build, env, etc.).
- No extra setup needed; Bolt will only use **packages/web** and **packages/shared** (and root) for context.

### 3. If you still hit “project too large”

Add more exclusions in **`.bolt/ignore`** (one pattern per line), for example:

```gitignore
# Exclude more of web if you only care about styles
# packages/web/src/pages/
# packages/web/src/services/

# Or exclude shared if you only edit UI/styles
# packages/shared/
```

Then narrow further as needed (e.g. exclude specific `packages/web/src/**` folders you don’t need).

### 4. Run the frontend in Bolt

- In the Bolt terminal (project root):
  - `npm install`
  - `npm run dev:web`  
  or from the web package:  
  - `cd packages/web && npm run dev`
- The Vite dev server runs; use the preview panel to see the UI.

### 5. Optional: Frontend-only clone (no backend at all)

If you want a **separate Bolt project** that only contains frontend (no api package at all):

1. Create a new Bolt project.
2. Copy into it only:
   - `packages/web/` (entire folder)
   - `packages/shared/` (entire folder)
   - Root `package.json` (workspaces: `["packages/*"]`)
   - Root `package-lock.json` (or run `npm install` after copy)
3. In that new project, add a **`.bolt/ignore`** that excludes:
   - `node_modules/`, `dist/`, `build/`, `.env*`, etc.
4. Run `npm install` then `npm run dev:web` (or `cd packages/web && npm run dev`).

That way the repo in Bolt is literally only frontend + shared, and the rest of the repo is not there.

---

## Summary

| Goal                         | Approach                                                                 |
|-----------------------------|---------------------------------------------------------------------------|
| This repo in Bolt, AI only sees frontend | Use root **`.bolt/ignore`** (already present); it excludes `packages/api/` and bloat. |
| Still too big                | Add more paths to **`.bolt/ignore`** (e.g. parts of `packages/web` or `packages/shared`). |
| Bolt project with only web   | New Bolt project; copy only `packages/web`, `packages/shared`, and root package.json. |

`.bolt/ignore` only affects **what the AI reads**; it does not change `npm install` or `npm run build`. The app can still use the full monorepo when you run it.
