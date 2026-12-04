"""Generate public station metadata, not copies of observations.
Usage: python Test/generate-local-stations.py AEMET_PAGE AEMET_TAR NDBC_XML
Sources: AEMET 'Descarga de datos georeferenciados'; NOAA NDBC active stations.
"""
import json
import re
import sys
import tarfile
import xml.etree.ElementTree as ET
from pathlib import Path

page, archive, xml = sys.argv[1:]
names = dict(re.findall(r'\{id: "([A-Z0-9]+)", nombre: "([^"\r\n]+)"\}', Path(page).read_text(encoding="iso-8859-15")))
rows = {}
with tarfile.open(archive) as source:
    namesets = [name for name in source.getnames() if re.search(r'/udat_HH_(?:PB|CN)_LOCL_hume_', name)]
    for name in [max(n for n in namesets if f"HH_{region}_" in n) for region in ("PB", "CN")]:
        for f in json.load(source.extractfile(name))["features"]:
            code = f["properties"]["IDEMA"]
            if code in names and f["geometry"]["type"] == "Point":
                lon, lat = f["geometry"]["coordinates"]
                rows[f"ES-{code}"] = [f"ES-{code}", names[code], round(lat, 6), round(lon, 6), "Espagne", "aemet"]
# Municipal position from the official port website map.
rows["PORT-MARBELLA"] = ["PORT-MARBELLA", "Port de plaisance de Marbella", 36.505948, -4.890037, "Espagne", "port"]
for f in ET.parse(xml).getroot().findall("station"):
    fid = f.attrib["id"].upper()
    if f.get("met") != "y" or not re.fullmatch(r"[A-Z0-9]{4,8}", fid):
        continue
    name = f.get("name") or f.get("owner") or ("Station " + fid)
    try:
        lat, lon = (float(f.attrib[k]) for k in ("lat", "lon"))
    except (ValueError, KeyError):
        continue
    if abs(lat) <= 90 and abs(lon) <= 180:
        rows[f"B-{fid}"] = [f"B-{fid}", name.strip(), round(lat, 6), round(lon, 6), "", "ndbc"]
assert len(rows) > 800 and "ES-6076X" in rows and "ES-6083X" in rows
data = list(sorted(rows.values()))
Path("local-stations.json").write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":"))+"\n", encoding="utf-8")
print({k:sum(r[5] == k for r in data) for k in ("aemet", "port", "ndbc")})
