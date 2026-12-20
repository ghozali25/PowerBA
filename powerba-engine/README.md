# PowerBA Engine (full DashCraft)

Full DashCraft Rust engine (MIT OR Apache-2.0, Jack Sweeney and
contributors), not a shell. `server.py` spawns `dashcraft serve --stdio`
(192 registry commands: PBIX reader, VertiPaq, DAX, Power Query M,
canvas render/click) and exposes HTTP:

- `GET /health`, `POST /upload` (.pbix), `POST /rpc`
- Page: upload .pbix, page tabs, canvas SVG, click hit regions
- Charts & Effects link, logo Option 03

## Run

```sh
cargo build --release -p dashcraft-cli   # in dashcraft-src
python3 powerba-engine/server.py         # http://127.0.0.1:8791
```

## Publish URL

GitHub Pages is static and cannot run the Rust engine. Host this server
(vps2 `pbix.hiddenlab.me` plan) with the Dockerfile at the workspace
root context, then the same page opens .pbix at that URL.

Verified 2026-12-20: FMCG .pbix upload, doc.open 4 tables, canvas.render
9 visuals 72 hit regions 81ms, render.page PNG. Pivot sparkline (`SparklineData`) is read and rendered by the PowerBA
fork in `dashcraft-src/` (measure grouped by month per matrix row).
KPI card values clipped in its renderer.
