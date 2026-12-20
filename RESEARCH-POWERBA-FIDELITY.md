# Research penyempurnaan PowerBA

Tanggal: 20 Desember 2026

## Kesimpulan

Viewer sempurna bukan hasil convert visual satu-satu ke chart lain. Viewer sempurna adalah host report: parser report, semantic model, query engine, filter context, visual host, formatting resolver, interaction engine, dan layout engine bekerja sebagai satu sistem.

PowerBA sudah punya fondasi decoder DataModel, DAX subset, layout asli, bklit chart, editor, upload browser. Bug scorecard dan visual lain muncul karena formatting objects, group, reference label, viewport, dan mobile layout belum dibaca sebagai kontrak visual Power BI.

## Cara Power BI asli

1. Report definition menyimpan page, visual container, posisi, ukuran, z-order, tab order, field wells, query, filter, formatting objects, theme, bookmark, interaction.
2. Semantic model menyimpan tabel, kolom, relasi, measure, hierarchy, format string, RLS, calculation group.
3. Tiap visual menerima dataView hasil query dalam filter context: report filter, page filter, visual filter, slicer, cross-filter, drill, bookmark.
4. Visual host memberi viewport dan formatting. Visual menggambar ulang saat data, ukuran, atau formatting berubah.
5. Custom visual adalah program sandboxed. Capabilities mendeklarasikan data roles, dataView mapping, formatting objects, selection, tooltip, drill.
6. Desktop layout dan mobile layout terpisah. Mobile bukan desktop diperkecil membabi buta; author bisa memilih visual, urutan vertikal, ukuran, formatting mobile.
7. Page view: Fit to page, Fit to width, Actual size. Canvas tetap koordinat report.
8. Card visual baru: callout, image, reference labels, trend, multi-card layout Fixed size atau Fit to space, conditional formatting. Scorecard kecil tidak boleh dipaksa jadi kartu besar bertumpuk.

## Cara third party

### OpenPBIX
- Browser lokal, file tidak upload.
- XPress9 decompress, VertiPaq decode, DAX engine sendiri.
- Klaim test 35 file: 588/597 data visual terevaluasi, 367 measure tanpa error, dicek pbixray.
- Custom AppSource placeholder, RLS tidak diterapkan, live/DirectQuery tidak ada data.
- Pelajaran: angka benar dulu, visual tidak didukung ditandai, jangan tampilkan angka salah.

### PBIX to HTML
- Baca layout classic/PBIR, model, measure.
- DAX tiga tingkat: interactive di browser, static precompute default dan slicer value, not reproduced placeholder.
- Fidelity report per visual: interactive, static, not reproduced, alasan.
- Design web-native responsif, bukan pixel copy.
- Custom visual, R/Python, map, AI, bookmark, drillthrough, tooltip page tidak convert.
- Pelajaran: fidelity report wajib. User tahu visual mana sempurna, statis, gagal.

### PBIX.info / PBIXRay
- ZIP, DataModel, XPress9 WASM, metadata SQLite WASM, Web Worker.
- PBIXRay extractor model, bukan DAX evaluator, bukan report renderer.
- Pelajaran: parser di worker, UI tidak freeze; corpus test adalah spesifikasi format undocumented.

### DashCraft GitHub
- Clean-room Rust, PBIX/PBIP/PBIT/TMDL/model.bim.
- DAX engine, Power Query M engine, VertiPaq decoder, Arrow + DataFusion storage.
- Slicer, cross-filter, tooltip, table virtualized, matrix expandable, bundled fonts, render SVG/PNG.
- Typed command registry untuk app, CLI, JSON-RPC, MCP.
- Status jujur: terutama viewer, edit terbatas, PBIX writing tidak support, parity belum penuh.
- Pelajaran: arsitektur engine terpisah, support matrix, render deterministik, font bundled, test corpus.

### Google Looker / Looker Studio
- Query layer dan Visualization layer terpisah.
- Query mengambil data + metadata, Visualization memakai config adapter chart.
- Scorecard single value, control filter, component layout.
- Pelajaran: PowerBA perlu QueryResult + VisualAdapter, bukan chart membaca spec mentah langsung.

## Arsitektur target PowerBA

```text
.pbix
  -> PackageReader (ZIP, resources, theme, images)
  -> ReportParser (Layout legacy + PBIR)
  -> ModelDecoder (XPress9, ABF, SQLite metadata, VertiPaq)
  -> SemanticModel (tables, columns, relationships, measures, hierarchies, roles)
  -> ReportState (page, filters, slicers, selections, bookmarks, drill)
  -> QueryPlanner per visual (field wells, aggregation, sort, TopN, data reduction)
  -> DAXEngine (filter context, row context, relationships)
  -> DataView (categorical, table, matrix, single, scriptResult)
  -> FormattingResolver (theme -> report -> page -> visual -> series -> conditional)
  -> VisualHost (viewport, selection, tooltip, drill, context menu)
  -> VisualAdapters (bklit, ECharts, HTML, SVG, map, table, card)
  -> LayoutEngine (desktop canvas, fit modes, mobile layout, focus mode)
  -> FidelityReport (supported, partial, placeholder, error)
```

## Perbaikan prioritas

### P0: kontrak visual
- Simpan raw visual config utuh, jangan buang objects/properties.
- Parser formatting objects: title, subtitle, legend, axis, labels, colors, background, border, shadow, padding, visual header, tooltip, data labels, conditional formatting.
- Group visual: parent transform, visibility, bookmark state, background, border.
- Card/scorecard: callout, category label, reference label, image, trend, layout direction, fixed/fit, display units, decimals, alignment, accent, divider.
- Slicer: mode dropdown/list/button/range/date, search, select all, single/multi, orientation, item height, header.
- Textbox: rich text runs, font, alignment, hyperlink, dynamic value.
- Shape/button/image: fill, line, radius, action, state hover/pressed/disabled.
- Table/matrix: column width, totals, subtotals, conditional formatting, data bars, icons, URL/image, banded rows, freeze, virtual scroll.

### P0: layout dan mobile
- Desktop: koordinat asli, z-order, group offset, fit to page, fit to width, actual size, focus mode.
- Mobile: baca mobile layout dari report bila ada. Bila tidak ada, auto-create: urutan baca, visual penting dulu, satu kolom, card/KPI dua kolom, slicer horizontal/dropdown, tinggi minimum, tidak ada teks terpotong.
- Jangan scale font sampai tidak terbaca. Chart kecil: legend ringkas, axis tick dikurangi, label disembunyikan berdasarkan ruang.
- Scorecard Finance: Monthly Growth adalah reference label kecil, bukan kartu terpisah bertumpuk. Gabungkan ke card induk sesuai visual container/group.

### P1: query dan DAX
- Filter context table-aware penuh.
- Relationship propagation one-to-many, bidirectional, inactive USERELATIONSHIP, CROSSFILTER, TREATAS, many-to-many.
- Context transition CALCULATE, ALLSELECTED, ALLEXCEPT, KEEPFILTERS, REMOVEFILTERS.
- Iterator, table function, SUMMARIZECOLUMNS, ADDCOLUMNS, SELECTCOLUMNS, TOPN, RANKX.
- Time intelligence dengan date table dan hierarchy.
- Calculation group, field parameter, what-if, dynamic format string.
- Query cache per visual + filter state, worker untuk decode/evaluasi.
- Error measure tampil di visual, visual lain tetap jalan.

### P1: interaksi
- Cross-filter dan cross-highlight per pasangan visual.
- Selection identity per data point, Ctrl multi-select, clear selection.
- Drill down/up, expand, drillthrough, tooltip page.
- Bookmark data/display/all/selected visual.
- Button action page/bookmark/URL/Q&A.
- Sync slicer antar page.
- Edit interactions.

### P2: visual parity
- Semua built-in visual Power BI punya adapter dan support matrix.
- Custom visual: placeholder berlabel dulu; sandbox pbiviz hanya bila aman dan lisensi jelas.
- R/Python: placeholder atau server execution opsional, jangan jalankan kode file di browser.
- AI visual: decomposition tree, key influencers, Q&A original equivalent.
- Map: filled, bubble, shape, Azure Maps equivalent, geocoding cache.
- Analytics pane: constant line, average, median, percentile, trend, forecast, cluster, error bar.

### P2: editor
- Visual host sama untuk viewer dan editor. Editor mengubah spec, viewer render spec.
- Field wells sesuai capabilities tiap visual.
- Format pane digenerate dari formatting schema, bukan hardcode per chart.
- Selection pane, bookmark pane, filter pane, mobile layout editor.
- Undo/redo command, autosave, version, export PBIP/PBIR dan .pbix bila writer aman.

## Test yang wajib

1. Corpus .pbix beragam: legacy, PBIR, thick, thin, DirectQuery, custom visual, group/bookmark, card baru, matrix, map, slicer.
2. Golden values dari PBIXRay dan Power BI Desktop bila tersedia.
3. Screenshot desktop/mobile light/dark tiap page.
4. Upload lewat browser, hapus, upload lagi.
5. Klik slicer, cross-filter, drill, bookmark, edit, resize.
6. Fidelity report: total visual, interactive, partial, placeholder, error.
7. Tidak ada broken image, teks terpotong, label bertumpuk, scrollbar kartu, page error.
8. Performance: decode worker, first render, filter recalculation, memory.

## Batas yang harus jujur

- Thin/live report tanpa DataModel tidak bisa tampil angka offline.
- DirectQuery butuh koneksi database/proxy dan kredensial.
- RLS harus diterapkan sebelum share publik; tanpa backend auth, data publik berarti semua baris terlihat.
- Custom AppSource tertutup tidak bisa 100% tanpa menjalankan kode visualnya.
- R/Python dan AI visual butuh engine sendiri.
- Pixel-perfect semua file tidak realistis tanpa corpus besar dan formatting resolver lengkap. Target realistis: data benar, layout rapi, interaksi jalan, fidelity report jelas.

## Referensi

- Microsoft card visual: https://learn.microsoft.com/en-za/power-bi/visuals/power-bi-visualization-card
- Microsoft formatting: https://learn.microsoft.com/en-us/power-bi/visuals/power-bi-visualizations-format-visual
- Microsoft conditional formatting: https://learn.microsoft.com/en-us/power-bi/visuals/power-bi-visualization-conditional-formatting
- Microsoft bookmarks: https://learn.microsoft.com/power-bi/create-reports/desktop-bookmarks
- OpenPBIX: https://openpbix.com/pbix-viewer/
- OpenPBIX DAX: https://openpbix.com/pbix-dax-measures/
- PBIX to HTML: https://pbixtohtml.varnitsingh.com/guides/convert-pbix-to-html
- PBIX.info: https://www.pbixray.com/posts/pbix-info-browser-wasm/
- PBIXRay: https://www.pbixray.com/docs/
- DashCraft GitHub: https://github.com/Jxck-S/dashcraft
- Google Looker components: https://docs.cloud.google.com/looker/docs/components-vis
- Google Looker Studio: https://docs.cloud.google.com/looker/docs/studio/think
