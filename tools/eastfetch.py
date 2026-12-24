#!/usr/bin/env python3
"""tools/eastfetch.py: THE DISTRICTS OF SABAH, SARAWAK AND LABUAN, FETCHED ONCE (22 Dec 2026, his word: "for locality, need
you to include the entirety of Malaysia").

tools/areafetch.mjs brings Peninsular Malaysia's districts; this brings East Malaysia's, from Overture Maps' divisions (the
OpenStreetMap districts, ODbL, as the basemap and Putrajaya's precincts are), and writes them as one GeoJSON file that
`node tools/areafetch.mjs --east FILE` folds into geo/areas.json.

Two things are done to the shapes here, since a party's point is kept to 0.01 degrees, about a kilometre:
  the coast is carried 0.01 degrees out to sea, inside the state's own waters, so a town on the shore whose point rounds
  into the water is still in its district; and the districts of the three are thinned together, so a border two of them
  share is one line and no point falls between them.

By hand only, never CI and never the build. Python, for its Parquet reader:
  python3 -m venv v && v/bin/pip install pyarrow fsspec aiohttp requests shapely
  v/bin/python tools/eastfetch.py OUT.geojson           the districts
  v/bin/python tools/eastfetch.py --towns OUT.json      every named settlement of Malaysia, which tools/placelist.mjs places a
                                                        name by where GeoNames lacks it or gives it twice
"""
import json
import re
import sys

import fsspec
import pyarrow.compute as pc
import pyarrow.parquet as pq
import requests
import shapely

RELEASE = "2026-12-16.0"
BASE = "https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/"
PREFIX = f"release/{RELEASE}/theme=divisions/type="
STATES = {"MY-12": "Sabah", "MY-13": "Sarawak", "MY-15": "Labuan"}
COUNT = {"Sabah": 27, "Sarawak": 44, "Labuan": 1}       # a source that moved is read again by hand, never taken as it comes
SHORE = 0.01                                            # degrees out to sea
THIN = 0.012                                            # shapely's coverage tolerance, the root of the area a corner may lose
SPECK = 0.0004                                          # an islet under this, in square degrees once its shore is out, is left off
EAST = (109.4, 0.8, 119.6, 7.6)
ALL = (99.4, 0.8, 119.6, 7.6)


def rows(kind, box):
    keys = re.findall(r"<Key>([^<]+)</Key>", requests.get(f"{BASE}?list-type=2&prefix={PREFIX}{kind}/", timeout=60).text)
    fs = fsspec.filesystem("https", block_size=2**22)
    for key in keys:
        f = pq.ParquetFile(fs.open(BASE + key))
        names = [f.metadata.schema.column(i).path for i in range(f.metadata.num_columns)]
        at = {n: names.index("bbox." + n) for n in ("xmin", "xmax", "ymin", "ymax")}
        for g in range(f.metadata.num_row_groups):
            s = {n: f.metadata.row_group(g).column(i).statistics for n, i in at.items()}
            if s["xmin"].min > box[2] or s["xmax"].max < box[0] or s["ymin"].min > box[3] or s["ymax"].max < box[1]:
                continue
            t = f.read_row_group(g, columns=["country", "subtype", "class", "region", "names", "geometry"])
            yield from t.filter(pc.equal(t["country"], "MY")).to_pylist()


def towns(out):
    got = []
    for r in rows("division", ALL):
        if r["subtype"] in ("country", "region", "county"):
            continue
        at, also = shapely.from_wkb(r["geometry"]), dict(r["names"]["common"] or [])
        got.append([r["names"]["primary"], also.get("ms"), also.get("en"), r["class"] or r["subtype"], round(at.y, 4), round(at.x, 4)])
    got.sort(key=lambda x: (x[0], x[4], x[5]))
    with open(out, "w", encoding="utf-8") as f:
        json.dump({"release": RELEASE, "rows": got}, f, ensure_ascii=False)
    print(f"  ok    {len(got)} settlements -> {out}")


def main(out):
    land, waters = [], {}
    for r in rows("division_area", EAST):
        if r["region"] not in STATES:
            continue
        state, shape = STATES[r["region"]], shapely.make_valid(shapely.from_wkb(r["geometry"]))
        name = r["names"]["primary"].removesuffix(" District")
        if r["subtype"] == "region" and r["class"] == "maritime":
            waters[state] = shape
        elif r["class"] == "land" and (r["subtype"] == "county" or (state == "Labuan" and r["subtype"] == "region")):
            land.append({"name": name, "state": state, "shape": shape})
    land.sort(key=lambda d: (d["state"], d["name"]))
    for state, n in COUNT.items():
        got = sum(d["state"] == state for d in land)
        if got != n:
            sys.exit(f"  FAIL  {got} districts of {state} in the source, not {n}")
    taken = shapely.union_all([d["shape"] for d in land])
    for d in land:                                      # each shore out to sea, clear of every district and of a neighbour's shore
        sea = shapely.difference(shapely.intersection(shapely.buffer(d["shape"], SHORE), waters[d["state"]]), taken)
        d["shape"] = shapely.union_all([d["shape"], sea])
        taken = shapely.union_all([taken, sea])
    shapes = shapely.set_precision([d["shape"] for d in land], 1e-6)
    thin = shapely.coverage_simplify(shapes, THIN)
    feats = []
    for d, g in zip(land, thin):
        parts = [p for p in shapely.get_parts(g) if p.geom_type == "Polygon" and p.area >= SPECK]
        feats.append({"type": "Feature", "properties": {"name": d["name"], "state": d["state"]},
                      "geometry": {"type": "MultiPolygon", "coordinates": [[list(map(list, r.coords)) for r in (p.exterior, *p.interiors)] for p in parts]}})
    with open(out, "w", encoding="utf-8") as f:
        json.dump({"type": "FeatureCollection", "release": RELEASE, "features": feats}, f)
    print(f"  ok    {len(feats)} districts, {sum(len(r) for x in feats for p in x['geometry']['coordinates'] for r in p)} points -> {out}")


if __name__ == "__main__":
    towns(sys.argv[2]) if sys.argv[1] == "--towns" else main(sys.argv[1])
