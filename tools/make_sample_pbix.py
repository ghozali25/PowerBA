#!/usr/bin/env python3
"""Build a synthetic .pbix (ZIP + UTF-16LE Report/Layout) to test the parser
without king's real file. Layout structure mirrors real Power BI output."""
import json, zipfile
from pathlib import Path

def visual(vtype, x, y, w, h, title, selects):
    cfg = {"name": title, "singleVisual": {
        "visualType": vtype,
        "projections": {"Category": [{"queryRef": s[0]}] for s in selects[:1]},
        "prototypeQuery": {"Version": 2, "Select": [
            {"Name": n, **({"Measure": {"Property": p}} if m else
                           {"Column": {"Property": p}})}
            for n, p, m in selects]},
        "vcObjects": {"title": [{"properties": {"text": {"expr":
            {"Literal": {"Value": f"'{title}'"}}}}}]}}}
    return {"x": x, "y": y, "z": 0, "width": w, "height": h,
            "config": json.dumps(cfg), "filters": "[]"}

layout = {"id": 0, "sections": [{
    "name": "ReportSection", "displayName": "Sales Overview",
    "width": 1280, "height": 720,
    "visualContainers": [
        visual("card", 20, 20, 280, 120, "Total Sales",
               [("Sales.Total Sales", "Total Sales", True)]),
        visual("slicer", 320, 20, 220, 120, "Region",
               [("Sales.Region", "Region", False)]),
        visual("clusteredColumnChart", 20, 170, 600, 320, "Sales by Category",
               [("Sales.Category", "Category", False),
                ("Sales.Total Sales", "Total Sales", True)]),
        visual("lineChart", 650, 170, 600, 320, "Sales Trend",
               [("Sales.Date", "Date", False),
                ("Sales.Total Sales", "Total Sales", True)]),
        visual("tableEx", 20, 520, 1230, 180, "Detail",
               [("Sales.Product", "Product", False),
                ("Sales.Sales", "Sales", False)]),
    ]}]}

out = Path(__file__).parent.parent / "samples" / "sample.pbix"
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    z.writestr("Version", "1.28")
    z.writestr("[Content_Types].xml", "<Types/>")
    z.writestr("Report/Layout", json.dumps(layout).encode("utf-16-le"))
    z.writestr("DataModel", b"synthetic-no-model")
print(out)
