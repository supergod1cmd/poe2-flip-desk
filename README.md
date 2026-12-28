# PoE2 Flip Desk

A Windows desktop helper for the **Path of Exile 2 Currency Exchange**. Press a hotkey while the exchange is open; the app reads the two order lists from the screen and works out flips, market-making orders, recipe and reforge margins, and gem-corruption odds.

> **Read-only by design.** The app only takes a screenshot and reads it with Windows' built-in OCR. It never sends keystrokes, clicks or any other input to the game, and never reads game memory or network traffic.

Not affiliated with or endorsed by Grinding Gear Games.

## Features

| Tab | What it does |
|---|---|
| **Currency Desk** | Reads the exchange with **Alt+Shift+F9** (changeable) and has four tabs. One rule runs through them: GGG suggests, your readings confirm. ☆ pins a market, flip or recipe: it stays first in its tab (even when it doesn't pay) and is listed on Overview. |
| ↳ **Overview** | **To check**: flips and recipes that pay on GGG's hourly prices (recipes use poe.ninja where GGG has no price), each with the markets to read; once you've read them all in the last hour it shows the exact profit at your prices, or that it didn't pay. **Best now**: the best arbitrage, flips and recipes from your readings of the last hour. |
| ↳ **Arbitrage** | The gap inside one market, from your readings only: a buy order a step above the best buyer and a sell order a step below the best seller, sized per market, with fill times from GGG's hourly data and busy markets you haven't read yet. |
| ↳ **Flips** | Every currency you've read with its best route: buy with one of Exalted, Chaos or Divine, sell for another, change back (fill now vs. place orders), by margin or profit per 1,000 gold. |
| ↳ **Recipes** | Vendor and bench recipes priced from your readings of the last hour, with gold cost; add and edit recipes here. |
| **Reforge** | 3-to-1 Reforging Bench pools (catalysts, refined catalysts, perfect essences, soul cores, wombgifts…): which input to buy in which currency, where to sell each result, and how many to buy to be 90% / 95% sure of a profit. Odds can come from published data or your own tally. |
| **Gems** | Corrupting uncut gems: expected value, outcome odds, and how many gems you need to be 90% / 95% sure of ending in profit. Amounts in Divine or Chaos. |
| **Trends** | Daily price history across leagues from [poe2scout](https://poe2scout.com), compared by league day. |
| **Links** | Items whose prices move together across leagues (rank correlation, must hold in several leagues). |
| **Data** | Every item, its prices, gold fees and sources; export / import. |

Also: three looks (Dark, Light and a deliberately tacky "Jewish" party theme with music), and optional sharing of readings with friends through your own free Supabase project.

## Install (Windows 10/11)

Download `PoE2-Flip-Desk-Setup-x.y.z.exe` from [Releases](../../releases) and run it. It installs for your Windows account only (no admin rights). The installer isn't code-signed, so Windows SmartScreen asks first: **More info → Run anyway**.

Your data lives in `%USERPROFILE%\PoE2 Flip Desk\` and is kept when you update or uninstall.

**Coming from 1.0.x:** 1.0.5 updates itself to 1.1 like any other update (or run the 1.1 installer over it). The old version is removed, and on first start 1.1 brings over your desk, your readings, the price history and the hourly data. The old files stay in the folder as they were; `state.json` is your backup.

**Updates are automatic.** The app checks this repository's latest release at start-up and every 6 hours, downloads the new installer in the background and checks its **signature** against the public key built into the app — a download that wasn't signed with the project's key is thrown away. It then shows *Restart now*, or installs quietly the next time you close the app. Turn it off, or check by hand, in **Live → Settings → App version**.

## Sharing readings with friends (optional)

Readings can be shared through a Supabase project you own (free tier is plenty). In the app: **Live → Settings → Share readings with friends**. The app shows the SQL to create the `readings` table with row-level security (anyone with your invite can read and add readings; nobody can edit or delete), and gives you an invite code for friends. 1.0.x and 1.1 share with each other.

Use the **publishable** key only, never the secret key (the app refuses it).

## How it's put together

Three parts, each with one job:

```
core/        the calculations, in TypeScript, with no access to anything: prices, routes, recipes,
             reforge, gems, arbitrage (market making), what to check (check.ts), trends and links,
             reading numbers out of OCR text.
             Every function takes the desk it works on; nothing is global. Tested with vitest.
ui/          the screens (Svelte 5). They draw from core's results and ask the desktop side for
             everything else through a short list of named commands (ui/src/lib/api.ts).
src-tauri/   the desktop side (Rust, Tauri 2): everything that touches your PC or the internet.
  src/db.rs        SQLite database in your data folder: the desk (with a backup every 6 hours),
                   saved downloads, and a permanent log of every reading you or a friend confirmed
  src/import.rs    first start: brings 1.0.x's files in (once; the originals stay)
  src/net.rs       the only websites the app talks to; the page says *what* it wants, the
                   address is built here
  src/icons.rs     item pictures: fetched once from GGG's image server, checked, cached on disk
  src/reader/      the screen reader: finds the game window, copies it, Windows OCR (win.rs);
                   crop/enlarge/black-and-white exactly as 1.0.x did (prep.rs)
  src/update.rs    signed updates
  windows/hooks.nsh  installer additions: replaces 1.0.x, opens the app after a 1.0.x update
e2e/         drives the real app on Linux (tauri-driver) with a pretend 1.0.x data folder
tools/update-icons.mjs   refreshes core/src/data/icon-urls.json from poe2scout and poe.ninja
```

### Security

The page shows text from outside the app: your friends' shared readings, poe.ninja, poe2scout and GGG. The app is built so that such text can't run as code, and so that even code running in the page couldn't harm your PC.

1. **Text is never treated as markup.** The screens are Svelte templates, which insert outside text as text. Friends' readings must use plain item ids, and names keep only letters, digits, spaces and a few punctuation marks.
2. **Only the app's own script runs in the page.** A strict Content-Security-Policy (`src-tauri/tauri.conf.json`) allows scripts only from the app itself: no `eval`, no inline handlers, no frames or plug-ins, and the page can't contact any website itself (it can only talk to the desktop side).
3. **The page has no powers of its own.** It can call only the commands listed in `src-tauri/build.rs` and granted in `src-tauri/capabilities/main.json`, and none of them takes a file path, a program or a web address:
   - **Files:** the page never names one. The desktop side reads and writes only its database and the 30 rotating capture files, chosen by number.
   - **Programs:** none are ever started. The screen reader is part of the app (no PowerShell).
   - **Websites:** the page asks for, say, "poe.ninja's Currency list for this league"; the address is built in `net.rs` from checked parts. Supabase only for your `https://<project>.supabase.co`, only the `readings` table, only reading and adding.
   - **Links** open in your browser only if they're `https://` with no user name or password in them.
4. **The window stays on the app page.** Navigating elsewhere, new windows and downloads are refused.
5. **Updates are signed.** See above; the release workflow is pinned to exact action versions, builds with read-only access, and only a separate small step can publish.
6. **Test switches (`PFD_TEST_*`) only exist in development builds,** never in the installed app.

Please report security problems privately (GitHub → Security → Report a vulnerability) rather than in a public issue.

### Item pictures

No game artwork is kept in this repository or built into the installer. The app includes only a list of addresses, `core/src/data/icon-urls.json`, mapping each item id to its picture on GGG's image server (`web.poecdn.com/gen/image/...`). The page asks for a picture through the app's own `pfd-icon:` address; the desktop side answers from its cache on disk, or fetches it once from that one server (at most 6 at a time), checks that it is a PNG or WebP under 2 MB, and saves it. A picture that can't be loaded shows the item's first letter. You can give any item your own picture in its editor (upload or paste). The weekly `icons.yml` job adds new items to the list.

## Building from source

Releases are built by GitHub Actions; you only need this to build it yourself or work on it.

Requirements: [Node.js](https://nodejs.org) 22+, [Rust](https://rustup.rs) (stable), and on Windows the WebView2 runtime (part of Windows 10/11). On Linux, the WebKitGTK libraries ([list](https://v2.tauri.app/start/prerequisites/)).

```sh
git clone https://github.com/supergod1cmd/poe2-flip-desk.git
cd poe2-flip-desk
npm ci
npm run dev        # the app with live reloading
npm run build      # Windows: the installer in src-tauri/target/release/bundle/nsis/
```

The screen reader works on Windows only; everything else runs on Linux and macOS too.

### Your own group's installer

To build an installer that joins your Supabase project by itself, set two environment variables before building (PowerShell):

```powershell
$env:PFD_SUPABASE_URL = "https://xxxx.supabase.co"
$env:PFD_SUPABASE_KEY = "sb_publishable_..."
npm run build
```

Keep such installers private: anyone who has one can use your group. Never put these values in the repository or in GitHub Actions. Later updates come from the public releases and keep your group's settings.

### Tests

```sh
npm test                                   # core calculations + screen type checks
cd src-tauri && cargo test                 # desktop side (on Windows also a real capture + OCR)
```

The end-to-end test builds the real app and drives it (Linux, needs `webkit2gtk-driver`, `xvfb` and `cargo install tauri-driver`):

```sh
npx tauri build --debug --no-bundle
node --experimental-strip-types e2e/make-home.ts /tmp/pfd
xvfb-run -a node e2e/run.mjs /tmp/pfd /tmp/pfd/capture.png /tmp/pfd/ocr.json
```

It checks the 1.0.x import, every tab, the page's safety rules (no outside requests, no `eval`, no unlisted commands, addresses built by the app), the screen reader's capture/OCR/pixels, and that a typed price reaches the database.

## Releases and CI

[`.github/workflows/build.yml`](.github/workflows/build.yml): every push and pull request runs the tests, the end-to-end test and a Windows build (installer downloadable from the run for 14 days). A tag `vX.Y.Z` also publishes the release: the installer, its SHA-256 checksum, its signature and `latest.json` for the updater. See [docs/RELEASING.md](docs/RELEASING.md).

## Data sources and credits

- Exchange prices: your own screen readings (and your friends', if shared).
- Price history: [poe2scout](https://poe2scout.com). Hourly trade volumes and prices (Arbitrage fill times, Overview's "To check"): GGG's public Currency Exchange data. Optional reference prices and item list: [poe.ninja](https://poe.ninja).
- Catalyst reforge odds: counts from Belton's 601-reforge refined-catalyst spreadsheet (also used, unverified, for regular catalysts).
- Perfect essence reforge odds: 463 reforges logged by the author (marked incomplete in the app).
- Soul core and other pools use equal odds as a placeholder until better data exists. Your own tally (Reforge → Advanced) can replace any of them.

Music: a Hava Nagila recording (`ui/src/assets/hava-nagila.mp3`) included under a licence that permits redistribution.

Item names and pictures belong to Grinding Gear Games. Pictures are loaded from GGG's image server when the app shows them and cached on your computer; none are included here.

## License

[MIT](LICENSE)
