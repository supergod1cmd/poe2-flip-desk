# PoE2 Flip Desk

A Windows desktop helper for the **Path of Exile 2 Currency Exchange**. Press a hotkey while the exchange is open; the app reads the two order lists from the screen and works out flips, market-making orders, recipe and reforge margins, and gem-corruption odds.

> **Read-only by design.** The app only takes a screenshot and reads it with Windows' built-in OCR. It never sends keystrokes, clicks or any other input to the game, and never reads game memory or network traffic.

Not affiliated with or endorsed by Grinding Gear Games.

## Features

| Tab | What it does |
|---|---|
| **Live** | Reads the exchange with **Alt+Shift+F9** (changeable). Ranks every pair you've read by margin or profit per 1,000 gold, shows the best route (fill now vs. place orders), market-making suggestions with per-market order sizes, and profitable recipes. |
| **Recipes** | Vendor and bench recipes priced from your readings, with gold cost. |
| **Reforge** | 3-to-1 Reforging Bench pools (catalysts, refined catalysts, perfect essences, soul cores, wombgifts…): which input to buy in which currency, where to sell each result, and how many to buy to be 90% / 95% sure of a profit. Odds can come from published data or your own tally. |
| **Gems** | Corrupting uncut gems: expected value, outcome odds, and how many gems you need to be 90% / 95% sure of ending in profit. |
| **Trends** | Daily price history across leagues from [poe2scout](https://poe2scout.com), compared by league day. |
| **Links** | Items whose prices move together across leagues (rank correlation, must hold in several leagues). |
| **Data** | Every item, its prices, gold fees and sources; export / import. |

Also: three looks (Dark, Light and a deliberately tacky "Jewish" party theme with music), and optional sharing of readings with friends through your own free Supabase project.

## Install (Windows 10/11)

Download `PoE2 Flip Desk Setup x.y.z.exe` from [Releases](../../releases) and run it. It installs for your Windows account only (no admin rights). The installer isn't code-signed, so Windows SmartScreen asks first: **More info → Run anyway**.

Your data lives in `%USERPROFILE%\PoE2 Flip Desk\` and is kept when you update or uninstall.

**Updates are automatic** (from version 1.0.2). The app checks this repository's latest release at start-up and every 6 hours, downloads the new installer in the background and verifies it against the release's SHA-256 checksum. It then shows *Restart now*, or installs quietly the next time you close the app. Turn it off, or check by hand, in **Live → Settings → App version**. Versions before 1.0.2 need to be updated once by hand.

## Sharing readings with friends (optional)

Readings can be shared through a Supabase project you own (free tier is plenty). In the app: **Live → Settings → Share readings → Online (Supabase)**. The app shows the SQL to create the `readings` table with row-level security (anyone with your invite can read and add readings; nobody can edit or delete), and gives you an invite code for friends.

Use the **publishable** key only, never the secret key.

## Building from source

The installer is built automatically by GitHub Actions (see [Releases and CI](#releases-and-ci)), so you only need this to build it yourself.

### Building on Windows

1. Install the tools once (PowerShell or Windows Terminal):
   ```powershell
   winget install OpenJS.NodeJS.LTS
   winget install Python.Python.3.12
   winget install NSIS.NSIS
   winget install Git.Git
   ```
   Or download them: [Node.js LTS](https://nodejs.org), [Python 3](https://www.python.org/downloads/) (tick *Add python.exe to PATH*), [NSIS](https://nsis.sourceforge.io/Download), [Git](https://git-scm.com/download/win). Close and reopen the terminal afterwards so it finds them.
2. Get the code:
   ```powershell
   git clone https://github.com/supergod1cmd/poe2-flip-desk.git
   cd poe2-flip-desk
   ```
3. Build:
   ```powershell
   powershell -ExecutionPolicy Bypass -File desktop\build.ps1 -Version 1.0.2
   ```
   The installer appears in `desktop\dist\PoE2 Flip Desk Setup 1.0.2.exe`. Leave out `-Version` to use the version in `desktop\package.json`.

To try the app without building an installer: `cd desktop`, `npm ci`, `py ..\web\build.py`, `py make_app.py`, `npx electron .`

### Building on Linux or macOS

Requirements: Node 18+, Python 3 and NSIS (`apt install nsis` / `brew install makensis`).

```sh
cd desktop
./build.sh 1.0.2          # → desktop/dist/PoE2 Flip Desk Setup 1.0.2.exe
```

Only the web part (single HTML file): `python3 web/build.py` → `web/dist/index.html`

### Your own group's installer

To build an installer that connects to your Supabase project automatically, set two environment variables before building:

```powershell
$env:PFD_SUPABASE_URL = "https://xxxx.supabase.co"
$env:PFD_SUPABASE_KEY = "sb_publishable_..."
powershell -ExecutionPolicy Bypass -File desktop\build.ps1
```

(`PFD_SUPABASE_URL=... PFD_SUPABASE_KEY=... ./build.sh` on Linux/macOS.) Keep such installers private: anyone who has one can use your group. Never put these values in the repository or in GitHub Actions for public releases.

## Releases and CI

[`.github/workflows/build.yml`](.github/workflows/build.yml) runs on GitHub's machines:

- **Every push to `main` and every pull request:** a smoke test (the app runs in Electron on Linux with a stand-in for the screen reader), then a Windows build. The installer can be downloaded from the run's **Artifacts** for 14 days.
- **A version tag `vX.Y.Z`:** the same, and then the installer and its SHA-256 checksum are published as a GitHub release with notes generated from the commits. Installed apps pick it up automatically; the updater only installs releases that have the checksum file, so always release through this pipeline.

To release a new version, either:

- on GitHub: **Releases → Draft a new release → Choose a tag →** type e.g. `v1.0.2` → **Create new tag → Publish release**. The installer is attached about 10–15 minutes later; or
- from a terminal: `git tag v1.0.2` then `git push origin v1.0.2`.

The tag sets the version shown in the app and the installer; `desktop/package.json` doesn't need editing.

## How it's put together

- `web/src.html`: the whole app (UI, maths, and the PowerShell screen reader it writes to disk and runs). The same file also runs as an installed Claude artifact.
- `desktop/main.js`, `desktop/preload.js`: an Electron shell that gives the page the few desktop features it needs: files in the data folder, the PowerShell helper process, the global hotkey, and opening folders.
- `desktop/installer.nsi`: per-user NSIS installer. `desktop/build.ps1` (Windows) and `desktop/build.sh` (Linux/macOS) run the whole build.
- `desktop/test/`: `smoke.js` runs the app with `mock-scanner.js` standing in for the PowerShell helper; `update-test.js` runs the updater against a local stand-in for GitHub (good and tampered downloads). Both run on Linux/macOS: `npm install --no-save playwright-core`, then `xvfb-run -a node test/smoke.js`.

`web/assets/hava-nagila.mp3` is the music for the Jewish look. An optional local sprite of the 12 base currency icons (`web/local/sprite.b64`, not in the repo, see `web/build.py`) can be built in; without it the app shows icons downloaded at runtime.

## Data sources and credits

- Exchange prices: your own screen readings (and your friends', if shared).
- Price history: [poe2scout](https://poe2scout.com). Hourly trade volumes: GGG's public trade data. Optional reference prices and item list: [poe.ninja](https://poe.ninja).
- Catalyst reforge odds: counts from Belton's 601-reforge refined-catalyst spreadsheet (also used, unverified, for regular catalysts).
- Perfect essence reforge odds: 463 reforges logged by the author (marked incomplete in the app).
- Soul core and other pools use equal odds as a placeholder until better data exists. Your own tally (Reforge → Advanced) can replace any of them.

Music: a Hava Nagila recording (`web/assets/hava-nagila.mp3`) included under a licence that permits redistribution.

Item names and icons belong to Grinding Gear Games.

## License

[MIT](LICENSE)
