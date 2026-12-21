# Ktube


**Ktube is a local-first YouTube desk app written in Rust.** It looks familiar — sidebar, search, feed grid, watch page, up-next — but your library, queue, history, subscriptions and timestamp research notes live in one JSON file on your own machine.

Playback uses the official YouTube embed and IFrame Player API. Ktube does not block ads, scrape streams, download videos, read browser cookies, or fake Premium. Ads and Premium follow your own YouTube account.

## Why Ktube instead of plain YouTube?

- **Local library** — save videos into your own desk, filter instantly.
- **Timestamp notes** — press a note at the current second, click it later to jump back.
- **Research boards** — tag notes by project and export Markdown.
- **Smart queue** — build an up-next list that auto-advances.
- **Subscriptions without an account** — import Google Takeout CSV, OPML, NewPipe or FreeTube exports; new videos arrive through YouTube's official channel RSS feeds.
- **Continue watching & history** — stored locally, capped and clearable.
- **Familiar UX** — masthead + guide/mini-rail, chips, Shorts shelf and vertical
  Shorts feed, search suggestions + list results, subscriptions strip,
  "You" library shelves, grouped watch history, playlist pages with
  play-all/shuffle, save-to-playlist dialog, like/dislike, share,
  theatre mode, miniplayer, notifications panel, mobile bottom nav.
- **Continue watching** — playback position is remembered locally and
  shown as a red progress bar on thumbnails.
- **Focus keys** — `/` search, Space/K pause, J/L seek, arrows, M mute,
  F fullscreen, T theatre, I miniplayer, Shift+N next, 0–9 seek.
- **One small Rust binary** — std-only, no crates, no Electron, no telemetry, no Ktube server.
- **Cache quota & cleanup** — thumbnail/RSS/oEmbed disk cache with a
  16 MB–8 GB quota, oldest-first pruning, stats and one-click clear.
- **Ranked local search** — Vietnamese diacritic-insensitive matching across
  title, channel, description, notes and tags, with fuzzy fallback.
- **Offline metadata** — durable title/channel/description records for known
  videos, exportable/importable as JSON for search and library use offline.
- **Smart local recommendations** — “Dành cho bạn” ranks unseen videos from
  your history, likes, notes, searches and recency, with a visible reason and
  channel-diversity cap. The profile never leaves this machine.
- **One-touch import** — drag/drop, multi-file, clipboard or paste lists;
  Takeout CSV, OPML/XML, NewPipe/FreeTube JSON, bookmark HTML and plain links.
- **API key wizard** — guided YouTube Data API v3 setup with a live key test;
  the key stays in your local data file.

## Run

```sh
cargo run --release
```

Then open <http://127.0.0.1:8791/> (the app opens it for you).

Windows PowerShell:

```powershell
cargo run --release
# or, after building:
.\target\release\ktube.exe
```

Options: `--port 8791`, `--data path/to/ktube.json`, `--no-open`, or env `KTUBE_DATA`.

## Data

Everything local is stored in `data/ktube.json` next to the executable (project root during `cargo run`). Back up or move machines by copying that file. Delete it to start fresh.

Optional: use the Settings API wizard to add and test your own YouTube Data
API key for in-app YouTube-wide search. Without a key, channel feeds use
official RSS and ranked search covers your local/offline metadata.

## Build & test

```sh
cargo test --release
cargo build --release
node --check web/app.js   # optional JS syntax check
```

## Screenshots







Performance trailer (21 s, measured/public/estimated labels on screen):
`docs/ktube-perf-trailer.mp4`, poster `docs/ktube-perf-trailer-poster.png`,
reproducible with `python3 docs/make_trailer.py`.

## Legal / trademark note

Ktube is an independent local client and is not affiliated with, endorsed by, or sponsored by YouTube or Google. YouTube is a trademark of Google LLC. The Ktube name and red K-play logo are original to this project. Videos remain subject to YouTube's Terms of Service; some videos disable embedding and will not play in any embed-based client.

## License

MIT — see [LICENSE](LICENSE).

## Hiệu năng

Shell minify + gzip lúc build, asset cache immutable theo hash, HTTP
keep-alive, cache đĩa local cho RSS/oEmbed/thumbnail (`cache/` cạnh file dữ
liệu), thumbnail lazy + virtual feed, prefetch khi hover. Số đo trước/sau:
`docs/PERF-BENCHMARK.md`; đo lại bằng `python3 docs/perf_bench.py`.

## Windows packaging

On Windows, from the repo root:

```powershell
./packaging/windows/build-windows.ps1
```

That builds/tests the Rust binary and creates `dist/Ktube-portable.zip`.
If Inno Setup 6 (`ISCC.exe`) is installed, it also compiles the per-user
installer from `packaging/windows/ktube.iss`. The GitHub Actions workflow in
`.github/workflows/windows.yml` builds the portable zip on a Windows runner.
The installer is unsigned unless you code-sign it yourself.
