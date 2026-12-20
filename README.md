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

- `index.html` — dashboard list, New dashboard from scratch, upload .pbix, URL, Last Sync, Open/Edit/Source/Delete, command palette (Ctrl/Cmd+K)
- `fmcg.html` — FMCG Export report, `?edit=1` for the editor, `?public=1` for clean embed
- `visuals.html` — visual gallery
- `designs.html` — design variants per chart

### Features

- New dashboard: blank canvas from scratch, Add visual (column/bar/line/area/combo/donut/pie/gauge/funnel/KPI/table/text), edit visual data, drag/resize
- Uploaded .pbix visuals autoconvert to PowerBA/bklit charts (bar, line, area, combo, donut, pie, gauge, funnel), treemap stays a treemap, maps keep the PowerBA choropleth. Saved slicer selection from the file applies, including disconnected selection tables (SELECTEDVALUE) and dynamic titles; gauge centre shows the raw scale (5.7/10)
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

Uploaded through the Upload .pbix button, parsed in the browser. Layout, pages, visuals, and fields render and edit. The embedded data model is decoded in the browser (tables, measures, relationships), so cards, charts, tables, and slicers show values computed from the file data. Both report formats open: classic `Report/Layout` and PBIR `Report/definition/`.

- FMCG Export — king's own .pbix
- [City Sustainability Scorecard](https://github.com/gusbavia/city-sustainability-scorecard) — Gus Bavia, MIT. 6 pages, 396 visuals
- [Construction Project Performance](https://github.com/vincenzomaltese/Construction-Project-Performance-Dashboard) — Vincenzo Maltese, MIT. 2 pages, 18 visuals
- [Healthcare Executive Analytics](https://github.com/MautikPatel/Healthcare-Executive-Analytics-Dashboard) — Mautik Patel, MIT. 5 pages, 169 visuals
- [Academic Positions Dashboard](https://github.com/DataBizex/academic-positions-dashboard) — Ali Soltanhosseini, MIT. 1 page, 4 visuals, 3,090 positions. PBIR report format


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

- `index.html` — daftar dashboard, New dashboard dari scratch, upload .pbix, URL, Last Sync, Open/Edit/Source/Delete, command palette (Ctrl/Cmd+K)
- `fmcg.html` — report FMCG Export, `?edit=1` untuk editor, `?public=1` untuk embed bersih
- `visuals.html` — galeri visual
- `designs.html` — varian design tiap chart

### Fitur

- New dashboard: canvas kosong dari scratch, Add visual (column/bar/line/area/combo/donut/pie/gauge/funnel/KPI/table/text), edit data visual, drag/resize
- Visual .pbix hasil upload autoconvert ke chart PowerBA/bklit (bar, line, area, combo, donut, pie, gauge, funnel), treemap tetap treemap, map tetap choropleth PowerBA. Pilihan slicer tersimpan dari file ikut diterapkan, termasuk tabel seleksi terpisah (SELECTEDVALUE) dan judul dinamis; tengah gauge menampilkan skala asli (5.7/10)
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

Diupload lewat tombol Upload .pbix, diparse di browser. Layout, page, visual, dan field tampil dan bisa diedit. Data model di dalam file didecode di browser (tabel, measure, relasi), jadi card, chart, tabel, dan slicer menampilkan nilai dari data file.

- FMCG Export — .pbix king sendiri
- [City Sustainability Scorecard](https://github.com/gusbavia/city-sustainability-scorecard) — Gus Bavia, MIT. 6 page, 396 visual
- [Construction Project Performance](https://github.com/vincenzomaltese/Construction-Project-Performance-Dashboard) — Vincenzo Maltese, MIT. 2 page, 18 visual
- [Healthcare Executive Analytics](https://github.com/MautikPatel/Healthcare-Executive-Analytics-Dashboard) — Mautik Patel, MIT. 5 page, 169 visual
- [Academic Positions Dashboard](https://github.com/DataBizex/academic-positions-dashboard) — Ali Soltanhosseini, MIT. 1 page, 4 visual, 3.090 posisi. Format report PBIR


### Fidelity P0 / Kesetiaan P0

EN: Upload keeps the raw visual config, formatting objects, groups, and bookmarks. `js/pbix-format.js` resolves title, background, border, shadow, legend, axis, data labels, card, slicer, textbox runs, shape/button bookmark links, and table totals. Mobile stacks visuals in reading order: title, slicers, KPI cards, charts. The viewer header shows a fidelity count: interactive, partial, placeholder.

ID: Upload menyimpan raw visual config, formatting objects, group, dan bookmark. `js/pbix-format.js` membaca title, background, border, shadow, legend, axis, data labels, card, slicer, textbox runs, link bookmark shape/button, dan total tabel. Mobile menyusun visual urutan baca: judul, slicer, KPI, chart. Header viewer menampilkan fidelity: interactive, partial, placeholder.

### Batasan

- Belum ada backend permanen. Upload, bookmark, measure, komentar tersimpan di localStorage browser
- Refresh terjadwal dan DirectQuery butuh backend/gateway
- Postgres/MySQL langsung butuh endpoint atau proxy; browser tidak bisa koneksi mentah
- DAX dan Power Query M masih subset, belum bahasa penuh
- Custom visual AppSource tertutup dan AI visual dibuat ulang versi original, tidak dicopy
- RLS tidak diterapkan. Jangan taruh data rahasia di link publik

### Fidelity P1/P2 / Kesetiaan P1/P2

EN: Click a chart, then pick a category to cross-filter the other visuals. Highlight mode, synced slicers across pages, drill down/up on hierarchy fields, drillthrough to another page, and bookmark filter state run in the visual host (`js/pbix-host.js`). Analytics adds average, median, trend, and forecast series. DAX adds table functions (`FILTER`, `TOPN`, `SUMMARIZECOLUMNS`, `ADDCOLUMNS`, `SELECTCOLUMNS`, `CALCULATETABLE`), `ALLSELECTED`, `TREATAS`, `USERELATIONSHIP`, and more time intelligence. Upload decodes the data model in a Web Worker with main-thread fallback. Visual queries are cached. The support matrix in `pbix-host.js` classifies every visual interactive, partial, or placeholder; custom/AppSource visuals show a labelled placeholder with their fields. Map visuals render bubble markers; filled and shape maps stay choropleth. The editor format pane adds background, opacity, z-order, and duplicate.

ID: Klik chart, lalu pilih kategori untuk cross-filter visual lain. Mode Highlight, slicer tersinkron antar page, drill down/up field hierarchy, drillthrough ke page lain, dan state filter bookmark jalan di visual host (`js/pbix-host.js`). Analytics menambah seri average, median, trend, dan forecast. DAX menambah table function (`FILTER`, `TOPN`, `SUMMARIZECOLUMNS`, `ADDCOLUMNS`, `SELECTCOLUMNS`, `CALCULATETABLE`), `ALLSELECTED`, `TREATAS`, `USERELATIONSHIP`, dan time intelligence lain. Upload mendecode data model di Web Worker dengan fallback main thread. Query visual di-cache. Support matrix di `pbix-host.js` mengklasifikasi tiap visual interactive, partial, atau placeholder; visual custom/AppSource tampil placeholder berlabel beserta field-nya. Visual map menampilkan bubble marker; filled dan shape map tetap choropleth. Format pane editor menambah background, opacity, z-order, dan duplicate.

### Viewer shell / Tampilan viewer

EN: The viewer uses a DashCraft / Power BI Desktop layout: title bar, ribbon (File, Home, Insert, Modeling, Design, View, Optimize, Help), view rail, gray canvas, Filters / Visualizations / Data panes with table row counts, measures bar, page tabs, and a status bar with zoom. Charts inside the canvas stay PowerBA/bklit. Layout reference: [DashCraft](https://github.com/Jxck-S/dashcraft) by Jack Sweeney and contributors, MIT OR Apache-2.0. No DashCraft code is copied; the shell (`css/dashcraft.css`, `js/dashcraft-shell.js`) is original PowerBA code.

ID: Viewer memakai layout DashCraft / Power BI Desktop: title bar, ribbon (File, Home, Insert, Modeling, Design, View, Optimize, Help), view rail, canvas abu-abu, pane Filters / Visualizations / Data dengan jumlah baris tabel, measures bar, page tabs, dan status bar dengan zoom. Chart di dalam canvas tetap PowerBA/bklit. Referensi layout: [DashCraft](https://github.com/Jxck-S/dashcraft) oleh Jack Sweeney dan kontributor, MIT atau Apache-2.0. Tidak ada kode DashCraft yang dicopy; shell (`css/dashcraft.css`, `js/dashcraft-shell.js`) kode original PowerBA.
