#!/usr/bin/env python3
"""Bygger resande_kungar.html: en enda fil som fungerar offline (dubbelklicka).

Bakar in d3 (vendor/d3.min.js), kustlinjen (geo.json) och breven (karta_data.json)
i index.html. Kör efter bygg_databas.py:

    python3 ../../etl/bygg_databas.py && cp ../../etl/karta_data.json . && python3 bygg_fristaende.py
"""
import json
from pathlib import Path

HÄR = Path(__file__).resolve().parent
html = (HÄR / "index.html").read_text(encoding="utf-8")
d3 = (HÄR / "vendor" / "d3.min.js").read_text(encoding="utf-8")
geo = json.loads((HÄR / "geo.json").read_text(encoding="utf-8"))
data = json.loads((HÄR / "karta_data.json").read_text(encoding="utf-8"))

cdn = '<script src="https://cdnjs.cloudflare.com/ajax/libs/d3/7.9.0/d3.min.js"></script>'
assert cdn in html, "hittar inte d3-raden i index.html"
inbakat = json.dumps([geo, data], ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
html = html.replace(cdn, f"<script>{d3}</script>\n<script>window.INBAKAD_DATA={inbakat};</script>")
# Typsnittet hämtas från nätet om det går, annars används systemtypsnitt
html = ('<!doctype html>\n<html lang="sv"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1">\n'
        + html.replace('<meta charset="utf-8">\n', "", 1) + "\n</html>\n")
ut = HÄR / "resande_kungar.html"
ut.write_text(html, encoding="utf-8")
print(f"{ut} ({ut.stat().st_size // 1024} kB, {len(data['brev'])} brev)")
