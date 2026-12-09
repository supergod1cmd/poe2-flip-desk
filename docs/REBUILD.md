# PoE2 Flip Desk 1.1.0: the rebuild

Branch `v1.1`. Same repo, same app id, so 1.0.x installs update to 1.1.0 by themselves.
Decisions (from the owner, 2026-12-09): **Tauri 2 + Rust**, **full parity with 1.0.5 before release**,
**Supabase sharing kept as in 1.0.x** (sign-in later), **shared-folder sharing dropped** (also from Settings).

## Layout

```
core/        @pfd/core: every calculation, pure TypeScript (no DOM, files or network). vitest.
ui/          @pfd/ui: Svelte 5 + Vite. Screens only; calls src-tauri through ui/src/lib/api.ts.
src-tauri/   Rust: database, 1.0.x import, websites, Supabase, picture cache, hotkey, updates,
             screen reader (Windows capture + OCR). Only commands listed in build.rs exist.
web/, desktop/  the 1.0.x app, kept until 1.1.0 reaches parity (used for side-by-side checks).
```

## Rules carried over from 1.0.x

- Only read the screen; never send input to the game.
- Whole units; every reading is confirmed before it is stored.
- Supabase: publishable key only. No group invite in public builds. No personal data in the repo
  (state*.json, captures, *.jsonl). No game artwork in the repo (pictures come from web.poecdn.com).
- The page is untrusted: strict CSP, no Node, no shell, no file paths; Rust checks every argument.

## Old file → new home

| 1.0.x (web/src/app) | 1.1.0 |
|---|---|
| 01-catalogue, 25-catalogue-sync, 26-currency-search | core/src/catalogue.ts, core/src/search.ts |
| 02-state | core/src/state.ts (shape, defaults, 1.0.x migration) + src-tauri db |
| 04-numbers, 05-prices, 28-maths, 07-rates-strip | core/src/numbers.ts, prices.ts, maths.ts |
| 09-recipe-flips, 10-recipes | core/src/recipes.ts |
| 11-reforge, 12-reforge-confidence | core/src/reforge.ts |
| 14-gems | core/src/gems.ts |
| 15/16/17 live reader, screen reading, storing | core/src/reading/*.ts + src-tauri reader |
| 27-digit-reader, 31-reading-areas | core/src/reading/digits.ts, areas.ts |
| 20-poe-ninja | core/src/sources/ninja.ts + src-tauri fetch |
| 22-live-routes | core/src/routes.ts |
| 23-sharing (Supabase only) | core/src/sharing.ts + src-tauri sharing |
| 24-market-making | core/src/marketMaking.ts |
| 29-trends, 30-links | core/src/trends.ts, links.ts |
| 03/21/32/33/34/36/37/38 | ui/src (components, themes, events) |
| 08-flip, 13-reforge-upgrades, 35-export, artifact code | removed features (check nothing visible uses them) |

## Progress

- [x] M0 scaffold (workspace, Tauri skeleton, Svelte shell, CI)
- [x] M1 core ported with tests; parity vs 1.0.5 on real data (local only)
  - identical to 1.0.5: prices, recipes (+plans), reforge (+confidence), gems, Live routes, market making
    (made-up desks, ~20k values); Trends + Links (real poe2scout history, 17k values); OCR parsing on 43 real
    captures (5k values); digit reader on real capture pixels. The comparison tools live outside the repo.
  - UI-side logic still to port with the screens: 21 live screen, 31 reading areas, 32 live actions,
    33 data tab, 34 modal/editor, 36 looks, 38 events
- [ ] M2 Rust backend
- [ ] M3 screens
- [ ] M4 installer + updates (1.0.x updater compatible: PoE2-Flip-Desk-Setup-X.Y.Z.exe + .sha256, /S, --force-run; removes the Electron install)
- [ ] M5 parity check, docs, PR
