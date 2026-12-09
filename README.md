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

## Sharing readings with friends (optional)

Readings can be shared through a Supabase project you own (free tier is plenty). In the app: **Live → Settings → Share readings → Online (Supabase)**. The app shows the SQL to create the `readings` table with row-level security (anyone with your invite can read and add readings; nobody can edit or delete), and gives you an invite code for friends.

Use the **publishable** key only, never the secret key.

## Building from source

Requirements: Node 18+, Python 3, and [NSIS](https://nsis.sourceforge.io) (`makensis`) for the installer.

```sh
cd desktop
./build.sh 1.0.1          # → desktop/dist/PoE2 Flip Desk Setup 1.0.1.exe
```

Only the web part (single HTML file):

```sh
python3 web/build.py      # → web/dist/index.html
```

To build an installer for your own group that connects to your Supabase project automatically:

```sh
PFD_SUPABASE_URL=https://xxxx.supabase.co PFD_SUPABASE_KEY=sb_publishable_... ./build.sh 1.0.1
```

Keep such installers private: anyone who has one can use your group.

### How it's put together

- `web/src.html`: the whole app (UI, maths, and the PowerShell screen reader it writes to disk and runs). The same file also runs as an installed Claude artifact.
- `desktop/main.js`, `desktop/preload.js`: an Electron shell that gives the page the few desktop features it needs: files in the data folder, the PowerShell helper process, the global hotkey, and opening folders.
- `desktop/installer.nsi`: per-user NSIS installer.
- `desktop/test/mock-scanner.js`: a stand-in for the PowerShell helper so the app can be exercised on Linux/macOS.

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
