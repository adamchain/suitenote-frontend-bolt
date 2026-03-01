# Suitenote

Business operating system for small and medium businesses.

---

**We are not building a CRM. We are building a modular business operating system. CRM is a preset, not a product.**

See [MODULE_DOCTRINE.md](./MODULE_DOCTRINE.md) for architecture rules and for new devs.

---

## Repo

- `packages/api` — backend (Node, Express)
- `packages/web` — main app (React, Vite)
- `packages/shared` — types and constants (including preset module library)

## Run

```bash
npm install
npm run build -w @standard/shared
npm run dev:api   # or dev:web, etc.
```
