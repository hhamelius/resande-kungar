#!/usr/bin/env python3
"""Builds resande_kungar.html: a single file that works offline (double-click to open).

Inlines d3 (vendor/d3.min.js), the coastline (geo.json) and the charters (karta_data.json)
into index.html. Run after export_map_data.py:

    python3 ../../etl/build_database.py && python3 export_map_data.py && python3 build_standalone.py
"""
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
html = (HERE / "index.html").read_text(encoding="utf-8")
d3 = (HERE / "vendor" / "d3.min.js").read_text(encoding="utf-8")
coastline = json.loads((HERE / "geo.json").read_text(encoding="utf-8"))
data = json.loads((HERE / "karta_data.json").read_text(encoding="utf-8"))

cdn_tag = '<script src="https://cdnjs.cloudflare.com/ajax/libs/d3/7.9.0/d3.min.js"></script>'
assert cdn_tag in html, "cannot find the d3 script tag in index.html"
inlined = json.dumps([coastline, data], ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
html = html.replace(cdn_tag, f"<script>{d3}</script>\n<script>window.INBAKAD_DATA={inlined};</script>")
# The font is loaded from the web when possible, otherwise system fonts are used
html = ('<!doctype html>\n<html lang="sv"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1">\n'
        + html.replace('<meta charset="utf-8">\n', "", 1) + "\n</html>\n")
output = HERE / "resande_kungar.html"
output.write_text(html, encoding="utf-8")
print(f"{output} ({output.stat().st_size // 1024} kB, {len(data['brev'])} charters)")
