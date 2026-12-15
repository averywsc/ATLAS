"""Rebuild the small static reference layers from public data."""
import csv
import json
from pathlib import Path
from urllib.request import urlopen

root = Path(__file__).resolve().parents[1]
out = root/'public/data'
out.mkdir(exist_ok=True, parents=True)

def source(name, url):
    path = root/'.cache'/name
    if not path.exists():
        path.parent.mkdir(exist_ok=True)
        with urlopen(url,timeout=60) as response:
            path.write_bytes(response.read())
    return path

def publish(name, entries):
    print(name, len(entries))
    (out/(name+'.json')).write_text(json.dumps(entries, ensure_ascii=False,separators=(',',':')), encoding='utf-8')

ports=source('ports.raw','https://davidmegginson.github.io/ourairports-data/airports.csv')
with ports.open(encoding='utf-8-sig',newline='') as f:
    entries=[dict(name=row['name'],code=row['iata_code'],id='airport-'+row['ident'],
                  city=row['municipality'],country=row['iso_country'],
                  lat=round(float(row['latitude_deg']),5),lon=round(float(row['longitude_deg']),5),
                  elevation=row['elevation_ft'], ident=row['ident'])
             for row in csv.DictReader(f)
             if row['type']=='large_airport' and row['scheduled_service']=='yes' and row['iata_code']]
    publish('airports',entries)
plates=source('plates.raw','https://raw.githubusercontent.com/fraxen/tectonicplates/master/GeoJSON/PB2002_boundaries.json')
publish('plates',[[[round(x,3),round(y,3)] for x,y in f['geometry']['coordinates']]
                  for f in json.loads(plates.read_bytes())['features'] if f['geometry']['type']=='LineString'])

