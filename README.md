# PowerBA

Power BI duplicate on the web. Open a .pbix, edit the report, share the link.
Duplikat Power BI di web. Buka .pbix, edit report, bagikan link.

![PowerBA](docs/powerba.gif)

Live: https://ghozali25.github.io/PowerBA/

## English

### Run

```bash
python3 -m http.server 8765
```

Open `http://localhost:8765`. No build step for the static pages.

Local CSS/JS links carry a cache-bust `?v=YYYYMMDD-HHMM`. Bump it on every release so phones do not keep old files.

### Pages

- `index.html` — dashboard list, upload .pbix, URL, Last Sync, Open/Edit/Source/Delete, command palette (Ctrl/Cmd+K)
- `fmcg.html` — FMCG Export report, `?edit=1` for the editor, `?public=1` for clean embed
- `sales-returns.html` — Sales & Returns, Microsoft sample: 18 pages, 166 visuals, 58 DAX measures, parsed to `assets/sales-returns-spec.json`
- `human-resources.html` — Human Resources, Microsoft sample: 5 pages, 36 visuals, 30 DAX measures
- `life-expectancy.html` — Life Expectancy, Microsoft sample: 8 pages, 128 visuals, 44 DAX measures
- `supply-chain.html` — Supply Chain, Microsoft sample: 4 pages, 23 visuals, 4 DAX measures
- `visuals.html` — visual gallery
- `designs.html` — design variants per chart

### Features

- Report editor: drag/resize, ribbon, field wells, Build/Format/Filters panes, page tabs, Show Me, Marks card, arrange, undo/redo, zoom
- Page setup: 16:9, 4:3, A4, Letter, Mobile, custom size
- Data/Model/DAX views: Power Query steps, relationship manager, DAX measure editor with autocomplete and test
- Sources, unlimited: Excel, SharePoint/OneDrive, Google Sheets, CSV/TSV, JSON, REST API, XML, Parquet, SQL endpoint, SQLite, .pbix. Blend/join between sources, edit headers like Power Query
- Slicers: dropdown multi-select, sync across pages, bookmarks, drillthrough, tooltip page
- Bklit catalog, original React components from the open registry: Area, Bar, Box Plot, Candlestick, Choropleth, Composed, Funnel, Gantt, Gauge, Globe, Heatmap, Line, Live Line, Particle Line, Pie, Profit/Loss, Radar, Radial, Ring, Sankey, Scatter, Sparkline, Sunburst, Waterfall
- Bklit effects: Particle Line, Light Band, Aurora Strands, Glitch Bars, Glyph Rain, Slice Sparks, Warm Glow
- Design variants per chart, not one design per chart. Gauge has 13: Notches, Needle, Triangle, Polygon, Solid Arc, Sector, Progress Ring, Zones, Dots, Gradient, Pattern, Semicircle, Linear
- Globe, two versions: PowerBA and Bklit. Globe/Map switch, 360 drag, reset, facing-country data `ID : value`
- Combo chart: Bar+Line, Area+Line, Stacked Bar+Line, Dual Axis, Powerviz. Per measure in the editor: bar/line/area, left/right axis, stack bars
- KPI cards, donut/pie center text editor, Top N categories with Other grouping
- Report title editable on the canvas. Title and slug URL editable from admin
- Light/dark, mobile layout, animations replay on refresh
- Export PNG, PDF (print), report JSON, embed code

### Parser

```bash
python3 -m venv .venv
.venv/bin/pip install pbixray pandas
.venv/bin/python tools/pbix_parse.py file.pbix -o assets/dashboard-spec.json --data-dir model-csv
```

### Repo layout

- `css/` stylesheets, `js/` scripts and chart bundle, `assets/` geo data and dashboard spec
- `bklit-src/` + `bklit-entry.tsx` + `bklit-group-*.tsx` — bklit registry source, bundled to `js/bklit-charts.js`
- `docs/` GIF, `samples/` sample data, `tools/` .pbix parser, `tests/` DAX tests

Bundle rebuild, IIFE format required:

```bash
bun build bklit-entry.tsx --minify --format=iife --define 'process.env.NODE_ENV="production"' --outfile js/bklit-charts.js
```

Without `--format=iife` the bundle leaks top-level names and breaks `fmcg.html`.

### Example dashboards

- Sales & Returns: `Sample Reports/Sales & Returns Sample v201912.pbix` from [microsoft/powerbi-desktop-samples](https://github.com/microsoft/powerbi-desktop-samples), MIT license, copyright Microsoft Corporation. Net Sales $1,248,013, Returns $464,007, Return Rate 27.1%.
- Human Resources, Life Expectancy, Supply Chain: same repo and MIT license. Each page is editable with `?edit=1`: drag, resize, canvas title, format panel. Specs in `assets/*-spec.json`.

### Limits

- No permanent backend yet. Uploads, bookmarks, measures, comments live in browser localStorage
- Scheduled refresh and DirectQuery need a backend/gateway
- Direct Postgres/MySQL needs an endpoint or proxy; the browser cannot connect raw
- DAX and Power Query M are subsets, not the full language
- Closed AppSource custom visuals and AI visuals are rebuilt as original equivalents, not copied
- RLS is not enforced. Do not put confidential data on a public link

## Bahasa Indonesia

### Jalankan

```bash
python3 -m http.server 8765
```

Buka `http://localhost:8765`. Halaman statis, tanpa build.

Link CSS/JS lokal memakai cache-bust `?v=YYYYMMDD-HHMM`. Naikkan tiap rilis supaya HP tidak memakai file lama.

### Halaman

- `index.html` — daftar dashboard, upload .pbix, URL, Last Sync, Open/Edit/Source/Delete, command palette (Ctrl/Cmd+K)
- `fmcg.html` — report FMCG Export, `?edit=1` untuk editor, `?public=1` untuk embed bersih
- `sales-returns.html` — Sales & Returns, sample Microsoft: 18 halaman, 166 visual, 58 measure DAX, hasil parse di `assets/sales-returns-spec.json`
- `human-resources.html` — Human Resources, sample Microsoft: 5 halaman, 36 visual, 30 measure DAX
- `life-expectancy.html` — Life Expectancy, sample Microsoft: 8 halaman, 128 visual, 44 measure DAX
- `supply-chain.html` — Supply Chain, sample Microsoft: 4 halaman, 23 visual, 4 measure DAX
- `visuals.html` — galeri visual
- `designs.html` — varian design tiap chart

### Fitur

- Editor report: drag/resize, ribbon, field wells, panel Build/Format/Filters, page tabs, Show Me, Marks card, arrange, undo/redo, zoom
- Page setup: 16:9, 4:3, A4, Letter, Mobile, ukuran custom
- View Data/Model/DAX: steps Power Query, relationship manager, editor measure DAX dengan autocomplete dan test
- Source tanpa batas: Excel, SharePoint/OneDrive, Google Sheets, CSV/TSV, JSON, REST API, XML, Parquet, endpoint SQL, SQLite, .pbix. Blend/join antar source, edit header seperti Power Query
- Slicer dropdown multi-select, sync antar page, bookmarks, drillthrough, tooltip page
- Katalog bklit, komponen React asli dari registry terbuka: Area, Bar, Box Plot, Candlestick, Choropleth, Composed, Funnel, Gantt, Gauge, Globe, Heatmap, Line, Live Line, Particle Line, Pie, Profit/Loss, Radar, Radial, Ring, Sankey, Scatter, Sparkline, Sunburst, Waterfall
- Effects bklit: Particle Line, Light Band, Aurora Strands, Glitch Bars, Glyph Rain, Slice Sparks, Warm Glow
- Varian design per chart, bukan 1 chart 1 design. Gauge 13 varian: Notches, Needle, Triangle, Polygon, Solid Arc, Sector, Progress Ring, Zones, Dots, Gradient, Pattern, Semicircle, Linear
- Globe 2 versi: PowerBA dan Bklit. Switch Globe/Map, putar 360 derajat, reset, data negara menghadap viewer `ID : value`
- Combo chart: Bar+Line, Area+Line, Stacked Bar+Line, Dual Axis, Powerviz. Per measure di editor: bar/line/area, axis left/right, stack bars
- KPI card, editor teks tengah donut/pie, Top N categories dengan grouping Other
- Judul report diedit langsung di canvas. Judul dan slug URL diganti dari admin
- Light/dark, layout mobile, animasi diputar ulang tiap refresh
- Export PNG, PDF (print), report JSON, embed code

### Parser

```bash
python3 -m venv .venv
.venv/bin/pip install pbixray pandas
.venv/bin/python tools/pbix_parse.py file.pbix -o assets/dashboard-spec.json --data-dir model-csv
```

### Struktur repo

- `css/` stylesheet, `js/` script dan bundle chart, `assets/` data geo dan spec dashboard
- `bklit-src/` + `bklit-entry.tsx` + `bklit-group-*.tsx` — source registry bklit, dibundle ke `js/bklit-charts.js`
- `docs/` GIF, `samples/` contoh data, `tools/` parser .pbix, `tests/` tes DAX

Rebuild bundle wajib format IIFE:

```bash
bun build bklit-entry.tsx --minify --format=iife --define 'process.env.NODE_ENV="production"' --outfile js/bklit-charts.js
```

Tanpa `--format=iife` bundle membocorkan nama top-level dan merusak `fmcg.html`.

### Contoh dashboard

- Sales & Returns: `Sample Reports/Sales & Returns Sample v201912.pbix` dari [microsoft/powerbi-desktop-samples](https://github.com/microsoft/powerbi-desktop-samples), lisensi MIT, copyright Microsoft Corporation. Net Sales $1,248,013, Returns $464,007, Return Rate 27.1%.

### Batasan

- Belum ada backend permanen. Upload, bookmark, measure, komentar tersimpan di localStorage browser
- Refresh terjadwal dan DirectQuery butuh backend/gateway
- Postgres/MySQL langsung butuh endpoint atau proxy; browser tidak bisa koneksi mentah
- DAX dan Power Query M masih subset, belum bahasa penuh
- Custom visual AppSource tertutup dan AI visual dibuat ulang versi original, tidak dicopy
- RLS tidak diterapkan. Jangan taruh data rahasia di link publik
