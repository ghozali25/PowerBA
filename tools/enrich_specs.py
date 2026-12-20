#!/usr/bin/env python3
"""Add text/image/fill layers from .pbix Report/Layout into shipped specs."""
import base64, json, mimetypes, sys, zipfile
from pathlib import Path

def lit(v):
    try:
        s = v["expr"]["Literal"]["Value"]
        return s[1:-1] if len(s) > 1 and s[0] == "'" and s[-1] == "'" else s
    except Exception:
        return ""

def walk(o):
    if isinstance(o, dict):
        yield o
        for v in o.values(): yield from walk(v)
    elif isinstance(o, list):
        for v in o: yield from walk(v)

def extract(zf, sv):
    out = {}
    paras, style = [], {}
    for g in (sv.get("objects") or {}).get("general", []):
        for p in g.get("properties", {}).get("paragraphs", []):
            runs = p.get("textRuns", [])
            paras.append("".join(r.get("value", "") for r in runs))
            if runs and not style:
                style = dict(runs[0].get("textStyle") or {})
                style["align"] = p.get("horizontalTextAlignment", "")
    if any(paras):
        out["text"] = "\n".join(paras); out["textStyle"] = style
    # action button / shape text object
    for g in (sv.get("objects") or {}).get("text", []):
        t = lit(g.get("properties", {}).get("text"))
        if t and "text" not in out:
            out["text"] = t
            fc = g["properties"].get("fontColor", {}).get("solid", {}).get("color", {})
            out["textStyle"] = {"color": lit(fc), "align": lit(g["properties"].get("horizontalAlignment"))}
    # image: literal URL/data URI or registered resource binary
    for node in walk(sv.get("objects") or {}):
        for key in ("sourceUrl", "imageUrl"):
            if key in node and lit(node[key]):
                out["image"] = lit(node[key]); break
        item = (node.get("url") or {}).get("expr", {}).get("ResourcePackageItem") if isinstance(node.get("url"), dict) else None
        if item and item.get("ItemName"):
            name = item["ItemName"]
            hit = next((n for n in zf.namelist() if n.endswith("/" + name)), None)
            if hit and zf.getinfo(hit).file_size <= 400_000:
                mime = mimetypes.guess_type(name)[0] or "image/png"
                out["image"] = f"data:{mime};base64," + base64.b64encode(zf.read(hit)).decode()
        if "image" in out: break
    # shape fill
    for g in (sv.get("objects") or {}).get("fill", []):
        fc = g.get("properties", {}).get("fillColor", {}).get("solid", {}).get("color", {})
        if lit(fc): out["fill"] = lit(fc)
    return out

def main(pairs):
    for pbix, spec_path in pairs:
        spec = json.loads(Path(spec_path).read_text())
        with zipfile.ZipFile(pbix) as zf:
            lay = json.loads(zf.read("Report/Layout").decode("utf-16le"))
            for sec, page in zip(lay["sections"], spec["pages"]):
                for vc, visual in zip(sec["visualContainers"], page["visuals"]):
                    sv = (json.loads(vc.get("config") or "{}").get("singleVisual") or {})
                    visual.update(extract(zf, sv))
        Path(spec_path).write_text(json.dumps(spec, separators=(",", ":")))
        print(spec_path, "enriched")

if __name__ == "__main__":
    main([tuple(a.split("=", 1)) for a in sys.argv[1:]])
