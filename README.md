# PowerBA

Dashboard .pbix di web.

![PowerBA](docs/powerba.gif)

## Jalankan

```bash
python3 -m http.server 8765
```

Buka `http://localhost:8765`.

Semua CSS/JS lokal di HTML memakai cache-bust `?v=YYYYMMDD-HHMM`. Naikkan versi itu di semua halaman tiap rilis, supaya HP tidak memakai file lama dari cache.

## Halaman

- `index.html` | daftar dashboard, upload .pbix, URL, Open/Edit/Delete
- `fmcg.html` | FMCG Export
- `visuals.html` | Visuals
- `designs.html` | Designs, tiap chart bklit punya varian design struktural + 8 tema warna (Default, Ocean, Sunset, Forest, Neon, Pastel, Mono, IBCS)

## Struktur repo

- `css/` | stylesheet
- `js/` | script dan bundle chart
- `assets/` | data geo dan spec dashboard
- `docs/` | GIF dan dokumentasi
- `samples/`, `tools/`, `tests/` | contoh data, parser .pbix, tes
- `bklit-src/` + `bklit-entry.tsx` | source registry bklit (React island)

## Parser

```bash
python3 -m venv .venv
.venv/bin/pip install pbixray pandas
.venv/bin/python tools/pbix_parse.py file.pbix -o assets/dashboard-spec.json --data-dir model-csv
```

## Data

Google Sheets, CSV, atau Excel/SharePoint dengan link publik.

## Edit

Buka dashboard dengan `?edit=1`. Drag dan resize visual. Layout tersimpan di browser.

Donut/pie: teks tengah (nilai + label) bisa diedit di Format pane — tampil/sembunyi, label custom, measure dan agregasi pilihan, font family/size/bold/warna.

## Chart: Bklit UI + ECharts

- Bklit UI (MIT, https://bklit.com) untuk combo bar+line Total Revenue, donut Category Product, dan sparkline KPI di `fmcg.html`.
- Bklit adalah komponen React untuk shadcn/ui (registry, bukan paket npm/vanilla JS), jadi chart itu jalan sebagai React island kecil: `bklit-entry.tsx` dibundle ke `js/bklit-charts.js` + `css/bklit.css`, source registry di `bklit-src/`.
- Sisanya tetap ECharts: filled/bubble map, tabel, visual editor, galeri Visuals/Designs. Bklit punya choropleth, tapi map PowerBA butuh bubble, focus region/country, dan klik negara yang sudah jalan di ECharts.
- Animasi masuk diputar ulang tiap refresh halaman dan tombol Refresh editor.

## Fitur terbaru (20 Des 2026)

- Katalog bklit lengkap di Designs/Visuals/editor: Area, Bar, Box Plot, Candlestick, Choropleth, Composed, Funnel, Gantt, Gauge, Globe, Heatmap, Line, Live Line, Particle Line, Pie, Profit/Loss Line, Radar, Radial, Ring, Sankey, Scatter, Sparkline, Sunburst, Waterfall. Komponen React bklit asli dari source registry terbuka (`bklit-src/`), bukan tiruan canvas, kecuali effects.
- Effects bklit: Particle Line, Light Band, Aurora Strands, Glitch Bars, Glyph Rain, Slice Sparks, Warm Glow.
- Tiap chart punya banyak varian design, bukan 1 chart 1 design. Contoh Gauge 13 varian: Notches, Needle, Triangle, Polygon, Solid Arc, Sector, Progress Ring, Zones, Dots, Gradient, Pattern, Semicircle, Linear. Jarum hanya di Needle/Triangle/Polygon, tanpa titik pivot hitam di tengah.
- Globe Chart 2 versi: PowerBA (bar + marker oranye) dan Bklit (quantile buckets, hatch no-data, marker ripple, click fly to country, unroll morph). Keduanya switch Globe/Map, drag putar 360 derajat, tombol reset posisi, panel data negara menghadap viewer format `ID : value` bergantian mengikuti putaran. Toggle Show data di editor Format pane.
- Combo chart 5 varian di Designs (Bar+Line, Area+Line, Stacked Bar+Line, Dual Axis, Powerviz) dengan animasi morph. Di editor tiap measure bisa pilih tipe bar/line/area dan axis left/right, plus Stack bars.
- KPI gaya bklit: kartu bersih, delta pill, angka count-up, sparkline area gradient. Dark/light, mobile 2 kolom tidak terpotong.
- Live Line: badge nilai putih di pill gelap terbaca di light dan dark, tooltip Revenue terformat ringkas (mis. 207.64B).
- Judul report bisa diedit langsung di canvas (double-click), nama dan link/slug URL bisa diganti dari admin (Rename report).
- Max categories / Top N per visual di editor (Build + Format): sisanya digabung Other dengan label bisa diedit, atau tanpa grouping.
- Donut/pie center text editor: label, measure, agregasi, font.
- Audit light lalu dark semua halaman (admin, FMCG, Visuals, Designs, editor), mobile + desktop: label tidak offside, tabel/pivot dark penuh, scroll mobile jalan, slicer dropdown tidak tembus.
- Cache-bust `?v=` di semua CSS/JS lokal, dinaikkan tiap rilis.
- Struktur repo rapi: `css/`, `js/`, `assets/`, HTML di root.

### Latest features (20 Dec 2026)

- Full bklit catalog in Designs/Visuals/editor, original React components from the open registry source, plus 7 bklit effects.
- Multiple design variants per chart; Gauge has 13, needles only on Needle/Triangle/Polygon with no black pivot dot.
- Two Globe versions (PowerBA and Bklit) with Globe/Map switch, 360 drag, reset, and facing-country `ID : value` data panel.
- Combo chart variants with morph animation, per-measure bar/line/area and axis choice in the editor.
- Bklit-style KPI cards, readable Live Line badge/tooltip in light and dark, editable report title on canvas, rename title/slug from admin, Top N categories with Other grouping.
- Light-then-dark audit across all pages, mobile and desktop; cache-busted local assets.

## Catatan

- Upload .pbix di admin membaca layout dan menambah baris daftar di browser.
- DAX yang didukung terbatas. Lihat `js/dax.js`.
- RLS tidak diterapkan. Jangan pakai data rahasia di link publik.

## Checklist paritas Power BI

Duplikat Power BI di web. Status per fitur:

### Ada
- [x] Report view: canvas, drag/resize, ribbon, visual gallery, field wells, format/filters pane, page tabs
- [x] Page setup: 16:9, 4:3, A4 portrait/landscape, Letter, Mobile, custom W/H, fit to page/width/actual
- [x] Data view: grid tabel, Power Query steps, rename/type/hide kolom, calculated column
- [x] Model view: diagram tabel Sales/Demographic/Measures, drag tabel, garis relasi + cardinality
- [x] Relationship manager: from/to, cardinality, cross filter single/both, active/inactive, tambah/hapus
- [x] DAX: measure editor, autocomplete fungsi/kolom/measure, test hasil, evaluate all
- [x] RLS: role + filter country diterapkan ke report
- [x] Bookmarks: capture slicer/page/visual visibility, apply, hapus
- [x] Selection pane: show/hide, lock, layer order
- [x] Sync slicers antar page
- [x] Drillthrough: field + target page + nilai, ringkasan hasil
- [x] Tooltip page: visual + judul, hover menampilkan ringkasan
- [x] Conditional formatting + data bars di tabel
- [x] KPI target + progress
- [x] Decomposition tree: Category > Destenation > Year, expand per node
- [x] Q&A: total/average measure by dimension, top N
- [x] Themes: 6 tema dashboard, export/import theme JSON
- [x] Export PNG, PDF (print), report JSON
- [x] Publish state + embed code iframe
- [x] Workspace, dataset, sensitivity label
- [x] Lineage: source > dataset > report > embed
- [x] Scheduled refresh: frequency, time, gateway, refresh now
- [x] Comments, subscriptions, data alerts
- [x] Source unlimited: Excel, SharePoint, JSON, CSV/TSV, XML, Parquet, Sheets, SQL, SQLite, REST, PBIX
- [x] Blend/join antar source, edit header Power Query
- [x] Visual: card, bar, line, combo, donut, table, matrix, slicer dropdown, filled/bubble map + focus
- [x] Visual berbayar versi original: sankey, sunburst, treemap, gauge, funnel, waterfall, heatmap, dll
- [x] Design variants: KPI templates, date picker, activity gauge, slicer panel, linear gauge
- [x] Admin shadcn: tabel, upload .pbix, URL, Last Sync, command palette, pagination, light/dark, mobile
- [x] Katalog bklit lengkap + 7 effects, varian design per chart, Gauge 13 varian
- [x] Globe 2 versi (PowerBA + Bklit): switch Globe/Map, putar 360, reset, data ID : value
- [x] Combo 5 varian + editor measure bar/line/area, dual axis, stack bars
- [x] KPI bklit, Live Line badge/tooltip kontras light/dark
- [x] Rename judul report di canvas + slug URL dari admin, Top N categories + Other

### Belum / terbatas
- [ ] Backend permanen: upload, bookmark, measure, komentar masih localStorage browser
- [ ] Refresh terjadwal sungguhan: butuh backend/gateway yang jalan saat browser tertutup
- [ ] SQL langsung Postgres/MySQL: butuh endpoint/proxy, browser tidak bisa koneksi mentah
- [ ] DAX penuh: relationship traversal, calendar table, iterator kompleks, USERELATIONSHIP
- [ ] Power Query M penuh: hanya steps dasar rename/type/hide/calculated column
- [ ] Custom visual AppSource tertutup, R/Python visual
- [ ] AI visual: key influencers, smart narrative, anomaly detection
- [ ] Paginated report, mobile layout terpisah, incremental refresh
- [ ] Multi-user workspace, permission per user, audit log
- [ ] DirectQuery/live connection ke sumber tanpa data di file
