#!/usr/bin/env python3
"""Parse a .pbix file into a normalized dashboard spec JSON.

.pbix is a ZIP. Report/Layout is JSON encoded UTF-16LE; each section is a
page, each visualContainer has x/y/width/height and a `config` JSON string
with singleVisual.visualType + projections + prototypeQuery.
Data tables / DAX measures are extracted with PBIXRay when available.
"""
import argparse, json, sys, zipfile
from pathlib import Path

VISUAL_MAP = {
    "barChart": "bar", "columnChart": "bar", "clusteredBarChart": "bar",
    "clusteredColumnChart": "bar", "lineChart": "line", "areaChart": "line",
    "card": "card", "multiRowCard": "card", "kpi": "card",
    "tableEx": "table", "pivotTable": "table", "slicer": "slicer",
    "pieChart": "pie", "donutChart": "pie", "textbox": "textbox",
    "shape": "shape", "image": "image",
}

def decode(raw: bytes) -> str:
    for enc in ("utf-16-le", "utf-8-sig", "utf-8"):
        try:
            t = raw.decode(enc)
            if t.lstrip().startswith(("{", "[")):
                return t
        except UnicodeDecodeError:
            pass
    return raw.decode("utf-16-le", errors="replace")

def fields_from_visual(sv: dict) -> list:
    out = []
    pq = sv.get("prototypeQuery") or {}
    for sel in pq.get("Select", []) or []:
        name = sel.get("Name") or ""
        agg = (sel.get("Aggregation") or {}).get("Function")
        col = ((sel.get("Column") or {}).get("Property")
               or ((sel.get("Measure") or {}).get("Property")))
        out.append({"name": name, "property": col, "aggregation": agg,
                    "isMeasure": "Measure" in sel})
    if not out:  # fall back to projections queryRef strings
        for role, items in (sv.get("projections") or {}).items():
            for it in items or []:
                out.append({"name": it.get("queryRef", ""), "role": role,
                            "property": (it.get("queryRef", "").split(".")[-1]
                                         .strip(")"))})
    return out

def parse_layout(zf: zipfile.ZipFile) -> dict:
    name = next((n for n in zf.namelist()
                 if n.replace("\\", "/").lower().endswith("report/layout")), None)
    if not name:
        return {"pages": [], "error": "Report/Layout not found"}
    layout = json.loads(decode(zf.read(name)))
    pages = []
    for sec in layout.get("sections", []):
        visuals = []
        for vc in sec.get("visualContainers", []):
            try:
                cfg = json.loads(vc.get("config") or "{}")
            except json.JSONDecodeError:
                cfg = {}
            sv = cfg.get("singleVisual") or {}
            vtype = sv.get("visualType", "unknown")
            title = ""
            try:
                title = (sv["vcObjects"]["title"][0]["properties"]["text"]
                         ["expr"]["Literal"]["Value"].strip("'"))
            except Exception:
                pass
            visuals.append({
                "type": VISUAL_MAP.get(vtype, vtype), "pbixType": vtype,
                "title": title,
                "x": vc.get("x"), "y": vc.get("y"),
                "width": vc.get("width"), "height": vc.get("height"),
                "fields": fields_from_visual(sv),
            })
        pages.append({"name": sec.get("displayName") or sec.get("name"),
                      "width": sec.get("width"), "height": sec.get("height"),
                      "visuals": visuals})
    return {"pages": pages}

def normalize_measures(records: list) -> list:
    """PBIXRay dax_measures rows -> [{name, table, expression}] for dax.js.
    Column names vary by PBIXRay version, so match case-insensitively."""
    out = []
    for rec in records or []:
        low = {str(k).lower().replace(" ", ""): v for k, v in rec.items()}
        name = low.get("name") or low.get("measure") or low.get("measurename")
        expr = low.get("expression") or low.get("formula") or low.get("dax")
        if name and expr:
            out.append({"name": str(name),
                        "table": str(low.get("tablename") or low.get("table") or ""),
                        "expression": str(expr).strip()})
    return out

def extract_model(path: Path, out_dir: Path | None, row_limit: int) -> dict:
    try:
        from pbixray import PBIXRay
    except ImportError:
        return {"error": "pbixray not installed (pip install pbixray)"}
    try:
        m = PBIXRay(str(path))
        info = {"tables": list(m.tables)}
        try:
            info["daxMeasures"] = m.dax_measures.to_dict("records")
            info["measures"] = normalize_measures(info["daxMeasures"])
        except Exception as e:
            info["daxMeasuresError"] = str(e)
        if out_dir:
            out_dir.mkdir(parents=True, exist_ok=True)
            for t in info["tables"]:
                try:
                    df = m.get_table(t)
                    df.head(row_limit).to_csv(out_dir / f"{t}.csv", index=False)
                    info.setdefault("exported", {})[t] = int(len(df))
                except Exception as e:
                    info.setdefault("exportErrors", {})[t] = str(e)
        m.close()
        return info
    except Exception as e:
        return {"error": f"PBIXRay failed: {e}"}

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("pbix")
    ap.add_argument("-o", "--out", default="dashboard-spec.json")
    ap.add_argument("--data-dir", help="export model tables as CSV here")
    ap.add_argument("--row-limit", type=int, default=100000)
    a = ap.parse_args()
    path = Path(a.pbix)
    with zipfile.ZipFile(path) as zf:
        spec = {"source": path.name, "entries": zf.namelist(),
                **parse_layout(zf)}
    spec["model"] = extract_model(
        path, Path(a.data_dir) if a.data_dir else None, a.row_limit)
    # Top-level measures: what index.html / dax.js consume.
    spec["measures"] = spec["model"].get("measures", [])
    Path(a.out).write_text(json.dumps(spec, indent=2, default=str))
    nv = sum(len(p["visuals"]) for p in spec["pages"])
    print(f"{path.name}: {len(spec['pages'])} page(s), {nv} visual(s) "
          f"-> {a.out}; model: {spec['model'].get('tables', spec['model'].get('error'))}")

if __name__ == "__main__":
    main()
