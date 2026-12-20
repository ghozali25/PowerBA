#!/usr/bin/env python3
"""Embed .pbix data model (tables/measures/relationships) into a PowerBA spec JSON.
Usage: embed_model.py file.pbix assets/spec.json [row_limit]
Values come from PBIXRay (MIT). Dates -> ISO, NaN -> null."""
import json, math, sys
from pathlib import Path
from pbixray import PBIXRay

def clean(v):
    if v is None or type(v).__name__ in ("NAType", "NaTType"): return None
    if isinstance(v, float) and (math.isnan(v) or math.isinf(v)): return None
    if hasattr(v, "isoformat"): return v.isoformat()[:19]
    if hasattr(v, "item"): return clean(v.item())
    return v

def main():
    pbix, spec_path = sys.argv[1], Path(sys.argv[2])
    limit = int(sys.argv[3]) if len(sys.argv) > 3 else 20000
    spec = json.loads(spec_path.read_text()) if spec_path.exists() else {}
    m = PBIXRay(pbix)
    tables = {}
    for t in m.tables:
        if t.startswith("DateTableTemplate_"): continue
        df = m.get_table(t)
        tables[t] = {"columns": [str(c) for c in df.columns],
                     "rows": [[clean(v) for v in row] for row in df.head(limit).itertuples(index=False, name=None)],
                     "rowCount": int(len(df))}
    measures = []
    try:
        for r in m.dax_measures.to_dict("records"):
            measures.append({"table": str(r.get("TableName","")), "name": str(r.get("Name","")),
                             "expression": str(r.get("Expression","") or "")})
    except Exception: pass
    rels = []
    try:
        for r in m.relationships.to_dict("records"):
            rels.append({"fromTable": r["FromTableName"], "fromColumn": r["FromColumnName"],
                         "toTable": r["ToTableName"], "toColumn": r["ToColumnName"],
                         "active": bool(r.get("IsActive", 1))})
    except Exception: pass
    m.close()
    spec["model"] = {"tables": tables, "measures": measures, "relationships": rels}
    spec_path.write_text(json.dumps(spec, separators=(",", ":")))
    print(spec_path, {t: v["rowCount"] for t, v in tables.items()}, len(measures), "measures", len(rels), "rels")

if __name__ == "__main__":
    main()
