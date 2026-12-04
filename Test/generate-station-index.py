"""Generate an offline ICAO METAR catalogue from the public NOAA AWC station cache."""
import gzip, json, re, sys, xml.etree.ElementTree as ET
from pathlib import Path
src, output = sys.argv[1:3]
s = ET.fromstring(gzip.decompress(Path(src).read_bytes()))
sites = {}
for r in s.findall('./data/Station'):
    id = r.findtext('station_id') or ''
    name = r.findtext('site') or id
    if not re.fullmatch('[A-Z][A-Z0-9]{3}', id) or r.find('./site_type/METAR') is None or name == 'UNK':
        continue
    try:
        lat = round(float(r.findtext('latitude')), 4)
        lon = round(float(r.findtext('longitude')), 4)
    except (ValueError,TypeError):
        continue
    if abs(lat)<=90 and abs(lon)<=180 and (lat or lon):
        sites[id]=[id, name[:88], lat, lon, r.findtext('country') or '']
Path(output).write_text(json.dumps(list(dict(sorted(sites.items())).values()),ensure_ascii=False,separators=(',',':'))+'\n')
print(f'{len(sites)} stations')
