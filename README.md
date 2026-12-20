# PowerBA

Dashboard .pbix di web.

## Jalankan

```bash
python3 -m http.server 8765
```

Buka `http://localhost:8765`.

## Halaman

- `index.html` | daftar dashboard, upload .pbix, URL, Open/Edit/Delete
- `fmcg.html` | FMCG Export
- `visuals.html` | Visuals
- `designs.html` | Designs

## Parser

```bash
python3 -m venv .venv
.venv/bin/pip install pbixray pandas
.venv/bin/python tools/pbix_parse.py file.pbix -o dashboard-spec.json --data-dir model-csv
```

## Data

Google Sheets, CSV, atau Excel/SharePoint dengan link publik.

## Edit

Buka dashboard dengan `?edit=1`. Drag dan resize visual. Layout tersimpan di browser.

## Catatan

- Upload .pbix di admin membaca layout dan menambah baris daftar di browser.
- DAX yang didukung terbatas. Lihat `dax.js`.
- RLS tidak diterapkan. Jangan pakai data rahasia di link publik.
