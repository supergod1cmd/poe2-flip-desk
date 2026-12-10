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
e2e/         drives the real app on Linux (tauri-driver + WebKitWebDriver).
```

The 1.0.x app (web/, desktop/) was removed once 1.1.0 matched it; it is in the git history (tag v1.0.5).

## Rules carried over from 1.0.x

- Only read the screen; never send input to the game.
- Whole units; every reading is confirmed before it is stored.
- Supabase: publishable key only. No group invite in public builds. No personal data in the repo
  (state*.json, captures, *.jsonl). No game artwork in the repo (pictures come from web.poecdn.com).
- The page is untrusted: strict CSP, no Node, no shell, no file paths; Rust checks every argument.

## Old file → new home

| 1.0.x (web/src/app) | 1.1.0 |
|---|---|
| 01-catalogue, 25-catalogue-sync | core/src/catalogue.ts, ninja.ts (catSync) |
| 02-state, 18-desktop, 19-updates (loading) | core/src/state.ts; src-tauri/src/db.rs, import.rs; ui/src/lib/app.svelte.ts |
| 04-numbers, 05-prices, 28-maths | core/src/util.ts, desk.ts |
| 09-recipe-flips, 10-recipes | core/src/recipes.ts; ui/src/views/Recipes.svelte |
| 11-reforge, 12-reforge-confidence, 13 (meter, ledger, simulate) | core/src/reforge.ts; ui/src/views/Reforge.svelte |
| 14-gems | core/src/gems.ts; ui/src/views/Gems.svelte |
| 15/16/17 live reader, screen reading, storing | core/src/reading/*; ui/src/lib/live.svelte.ts; src-tauri/src/reader/ |
| scanner.ps1 | src-tauri/src/reader/win.rs + prep.rs |
| 27-digit-reader (glyphs) | core/src/reading/glyph.js |
| 27-digit-reader (poe2scout download), 29-trends, 30-links | core/src/trends.ts; ui/src/lib/trends.svelte.ts; views/Trends, Links |
| 20-poe-ninja | core/src/ninja.ts; ui/src/lib/ninja.svelte.ts; src-tauri/src/net.rs |
| 22-live-routes | core/src/routes.ts; ui/src/parts/Boards, Chain, RouteSteps |
| 23-sharing (Supabase only) | core/src/sharing.ts; ui/src/lib/sharing.svelte.ts; src-tauri/src/net.rs |
| 24-market-making | core/src/marketMaking.ts; ui/src/lib/gg.svelte.ts; parts/MarketMaking, MMChart |
| 03 price strip, 07 rates strip, 06 icons | ui/src/parts/PriceStrip, RatesStrip, Icon; src-tauri/src/icons.rs |
| 21 live screen, 26 currency search, 31 reading areas, 32 live actions | ui/src/views/Live, parts/LiveBar, Proposal; dialogs/Settings, Zones, LogView |
| 33 data tab, 34 editor, 35 export | ui/src/views/Data; dialogs/ItemEditor, Export, Import |
| 36 looks | ui/src/lib/looks.svelte.ts |
| 37 routing, 38 events | ui/src/lib/app.svelte.ts (tabs), bind.ts (typed-in values) |
| 19 updates (UI), desktop/main.js updater | ui/src/lib/updates.svelte.ts; src-tauri/src/update.rs |
| 08-flip, 13 upgrades, shared-folder sharing, the web/artifact build | dropped (not shown in 1.0.5, or removed on request) |

## Progress

- [x] M0 scaffold (workspace, Tauri skeleton, Svelte shell, CI)
- [x] M1 core ported with tests; parity vs 1.0.5 on real data (local only)
  - identical to 1.0.5: prices, recipes (+plans), reforge (+confidence), gems, Live routes, market making
    (made-up desks, ~20k values); Trends + Links (real poe2scout history, 17k values); OCR parsing on 43 real
    captures (5k values); digit reader on real capture pixels. The comparison tools live outside the repo.
  - UI-side logic still to port with the screens: 21 live screen, 31 reading areas, 32 live actions,
    33 data tab, 34 modal/editor, 36 looks, 38 events
- [x] M2 Rust backend (database, import tested on a copy of a real folder, websites, pictures, reader,
  hotkey). The Windows capture + OCR runs in CI on a real Windows machine (reads "Divine orb 1234").
- [x] M3 screens: every tab and dialog. Side by side with 1.0.5 on the same desks: the same text with every
  row open (Live: 8,813 lines), the same layout; clicked through (confirm, fix, discard, hotkey, log, edits).
- [x] M4 installer + updates: 1.0.x's updater installs 1.1 (asset names, /S, --force-run); the installer
  removes the Electron install; 1.1 updates are signed (tauri-plugin-updater). See docs/RELEASING.md.
- [x] M5 end-to-end test of the real app in CI, docs, 1.0.x code removed.
- [ ] Before tagging 1.1.0: the signing key (docs/RELEASING.md), then a check on a PC with 1.0.5 installed.
