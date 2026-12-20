# PBIX Viewer (prototype buatan sendiri)

Viewer dashboard .pbix tanpa Power BI Service / lisensi Microsoft.
.pbix dipakai sebagai template (layout + visual), data bisa live dari
Google Sheets / Excel / SharePoint, filter/slicer dihitung ulang di browser.

## Demo
```bash
cd ~/workspace/pbix-viewer
python3 -m http.server 8765
# buka http://localhost:8765
```
Sample dashboard langsung tampil (kartu measure DAX, KPI card, bar, line,
table, slicer Region/Category/Product). Ganti slicer → semua angka
measure/chart/tabel berubah (kecuali measure ber-ALL).

## Data live
- **Google Sheets**: sheet harus publik (Anyone with link). Tempel link
  sheet biasa — otomatis diubah ke `export?format=csv`.
- **CSV publik**: tempel URL .csv langsung.
- **Excel / SharePoint**: tempel link *download langsung* file .xlsx
  (SharePoint: tambahkan `?download=1` bila perlu). File harus bisa
  diakses publik; bila server menolak CORS, unduh lalu pakai Sheets/CSV.
- Kolom dikenali otomatis: Sales/Revenue, Profit, Category/Segment,
  Date/Month; kolom teks lain jadi slicer.

## Pakai .pbix asli king
1. Di halaman demo: **Open .pbix** → layout dibaca di browser
   (ZIP → `Report/Layout` JSON UTF-16LE), daftar page/visual tampil.
2. Parser lengkap + ekstrak model:
   ```bash
   python3 -m venv .venv && .venv/bin/pip install pbixray pandas
   .venv/bin/python tools/pbix_parse.py file-king.pbix \
       -o dashboard-spec.json --data-dir model-csv
   ```
   Hasil: `dashboard-spec.json` (page, visual, posisi, field, DAX measure)
   + tabel model sebagai CSV (via PBIXRay, Import mode).
3. Samakan nama kolom data live dengan field di spec, tempel link
   Sheets/Excel di demo — dashboard jalan dengan data terbaru.
   Measure DAX dari spec (`measures: [{name, table, expression}]`,
   dinormalisasi dari PBIXRay oleh `pbix_parse.py`) tampil sebagai kartu
   KPI dan ikut berubah saat slicer diganti.

## File
- `index.html` — renderer statis (ECharts + SheetJS + JSZip via CDN)
- `dax.js` — DAX evaluator subset di browser (tanpa dependensi)
- `tests/dax.test.js` — test evaluator: `node tests/dax.test.js`
- `tools/pbix_parse.py` — parser .pbix → spec JSON + ekstrak PBIXRay
- `tools/make_sample_pbix.py` — buat `samples/sample.pbix` sintetis
- `samples/sales.csv`, `samples/dashboard-spec.json` — sample demo

## Batasan jujur
- Belum diuji dengan .pbix asli (belum ada file king / contoh publik
  terunduh); parser teruji pada sample sintetis berstruktur sama:
  1 page, 5 visual (card/slicer/bar/line/table) terbaca benar.
  PBIXRay pada sample sintetis gagal wajar (DataModel bukan format asli);
  pada .pbix Import-mode asli ia mengekstrak tabel + DAX measure.
- Visual yang dirender: card, bar, line, table, slicer (+ pie di spec).
  Custom visual, maps, bookmarks, drillthrough, R/Python visual: belum.
- DAX subset dievaluasi di browser (`dax.js`, 34 test node lolos):
  SUM, AVERAGE, MIN, MAX, COUNT, COUNTA, COUNTROWS, DISTINCTCOUNT,
  SUMX, AVERAGEX, DIVIDE, IF, IFERROR, AND/OR/NOT, ABS, ROUND,
  SELECTEDVALUE, HASONEVALUE, VAR/RETURN, referensi measure `[Nama]`,
  CALCULATE dengan filter kolom (=, <>, <, >, <=, >=, IN {...}),
  ALL/REMOVEFILTERS, ALLEXCEPT, KEEPFILTERS, dan time intelligence
  sederhana SAMEPERIODLASTYEAR, DATESYTD, TOTALYTD, DATEADD.
  Slicer = filter context; filter CALCULATE menimpa slicer di kolom
  yang sama (semantik DAX), ALL menghapusnya.
  Batasan DAX: satu tabel datar (tanpa relationship antar tabel /
  calendar table), time intelligence diaproksimasi dari rentang tanggal
  baris terfilter saat ini (bukan konteks tanggal visual seperti Power
  BI asli), fungsi di luar daftar di atas melempar error yang tampil
  di kartu measure. Measure dari .pbix asli baru terbaca lewat
  `pbix_parse.py` + PBIXRay (Import mode); Open .pbix di browser hanya
  membaca layout, DataModel terkompresi tidak diekstrak di browser.
- DirectQuery/live connection: tidak ada data di file — wajib data live
  Sheets/Excel seperti di atas.
- RLS tidak diterapkan: jangan pakai data rahasia di link publik.
- Excel/SharePoint privat kena CORS/login — perlu link publik atau
  Microsoft Graph API (belum diimplementasikan).
- Belum push/deploy — menunggu izin king.

## Target paritas Power BI (king, 20 Des 2026)
Semua visual/fitur Power BI harus ada: card, bar/column, line, combo, pie/donut, table, matrix/pivot+sparkline, slicer, filled map, map, scatter, gauge, funnel, waterfall, treemap, textbox, image, shape, button, bookmarks, drillthrough, drill down/up, cross-filter antar visual, tooltip page, conditional formatting, data bars, KPI, decomposition tree, key influencers (AI), Q&A, custom visual AppSource, R/Python visual, themes, mobile layout, RLS, DirectQuery/live, incremental refresh, paginated report.
Status bertahap; yang mustahil 100% (custom visual tertutup, AI visual) dicatat jujur.

## Edit mode (fmcg.html)
Tombol ✏️ Edit (kanan bawah) atau `?edit=1`: drag visual, resize 8 handle, snap grid 8px, chart mengikuti. Layout tersimpan otomatis ke localStorage (`fmcg-layout-v1`), Export/Import JSON spec, Reset layout kembali ke posisi asli .pbix.
