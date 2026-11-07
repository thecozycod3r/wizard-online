"""Build shardfront/earth.js: Shardfront's Earth board from Natural Earth (public domain) country shapes.

47 provinces in 6 continents, our own split of the world. Countries are merged (and the biggest ones cut along meridians)
with shapely, projected with Equal Earth (centred on 11°E so the seam falls in the Bering Strait), simplified, and written as
SVG path data with neighbours, sea routes, label points and terrain types.

    python3 -m pip install shapely
    python3 shardfront/tools/build_earth.py <countries-50m.json>   # world-atlas@2.0.2 TopoJSON
"""
import json, math, sys
from pathlib import Path
from shapely.geometry import box, Polygon, MultiPolygon
from shapely.validation import make_valid
import warnings; warnings.filterwarnings("ignore")
from shapely.ops import unary_union, transform, polylabel, nearest_points

TOPO = sys.argv[1]
OUT = Path(__file__).resolve().parents[1] / "earth.js"
W = 1000.0
LON0 = 11.3

# key, name, continent, terrain, members: country name or (country, (lon0, lat0, lon1, lat1))
P = [
  ("alaska", "Alaska", 0, "tundra", [("United States of America", (-168.6, 50, -129, 75))]),
  ("wcanada", "Western Canada", 0, "forest", [("Canada", (-142, 40, -102, 90))]),
  ("ecanada", "Eastern Canada", 0, "forest", [("Canada", (-102, 40, -50, 90)), "St. Pierre and Miquelon"]),
  ("greenland", "Greenland", 0, "tundra", ["Greenland"]),
  ("uswest", "US West", 0, "desert", [("United States of America", (-129, 24, -100, 50))]),
  ("useast", "US East", 0, "meadow", [("United States of America", (-100, 24, -60, 50))]),
  ("mexico", "Mexico", 0, "desert", ["Mexico"]),
  ("carib", "Central America", 0, "forest", ["Guatemala", "Belize", "Honduras", "El Salvador", "Nicaragua", "Costa Rica", "Panama", "Cuba", "Jamaica", "Haiti", "Dominican Rep.", "Bahamas", "Puerto Rico"]),
  ("gran", "Gran Colombia", 1, "forest", ["Colombia", "Venezuela", "Ecuador", "Guyana", "Suriname", ("France", (-55, 0, -50, 7)), "Trinidad and Tobago"]),
  ("andes", "Peru & Bolivia", 1, "mountain", ["Peru", "Bolivia"]),
  ("amazon", "Amazonia", 1, "forest", [("Brazil", (-75, -10, -30, 6))]),
  ("sbrazil", "Southern Brazil", 1, "meadow", [("Brazil", (-75, -35, -30, -10)), "Paraguay", "Uruguay"]),
  ("cone", "Southern Cone", 1, "mountain", ["Argentina", "Chile", "Falkland Is."]),
  ("isles", "British Isles", 2, "meadow", ["United Kingdom", "Ireland", "Isle of Man"]),
  ("nordic", "Nordics", 2, "tundra", ["Norway", "Sweden", "Finland", "Denmark", "Iceland", "Faeroe Is.", "Åland"]),
  ("iberia", "Iberia", 2, "desert", ["Spain", "Portugal", "Andorra"]),
  ("gaul", "France & Low Countries", 2, "meadow", [("France", (-6, 41, 10, 52)), "Belgium", "Netherlands", "Luxembourg", "Switzerland", "Monaco"]),
  ("mittel", "Central Europe", 2, "forest", ["Germany", "Poland", "Czechia", "Austria", "Slovakia", "Hungary", "Liechtenstein"]),
  ("balkan", "Italy & Balkans", 2, "mountain", ["Italy", "San Marino", "Vatican", "Malta", "Slovenia", "Croatia", "Bosnia and Herz.", "Serbia", "Montenegro", "Kosovo", "Albania", "Macedonia", "Greece", "Bulgaria"]),
  ("easteu", "Eastern Europe", 2, "meadow", ["Ukraine", "Belarus", "Moldova", "Romania", "Estonia", "Latvia", "Lithuania"]),
  ("rus", "European Russia", 2, "forest", [("Russia", (19, 40, 60, 82))]),
  ("maghreb", "Maghreb", 3, "desert", ["Morocco", "W. Sahara", "Algeria", "Tunisia", "Libya"]),
  ("nile", "Nile Valley", 3, "desert", ["Egypt", "Sudan", "S. Sudan"]),
  ("westaf", "West Africa", 3, "meadow", ["Mauritania", "Mali", "Senegal", "Gambia", "Guinea-Bissau", "Guinea", "Sierra Leone", "Liberia", "Côte d'Ivoire", "Burkina Faso", "Ghana", "Togo", "Benin", "Niger", "Nigeria"]),
  ("congo", "Congo Basin", 3, "forest", ["Chad", "Central African Rep.", "Cameroon", "Eq. Guinea", "Gabon", "Congo", "Dem. Rep. Congo"]),
  ("eastaf", "East Africa", 3, "meadow", ["Ethiopia", "Eritrea", "Djibouti", "Somalia", "Somaliland", "Kenya", "Uganda", "Rwanda", "Burundi", "Tanzania"]),
  ("southaf", "Southern Africa", 3, "desert", ["Angola", "Zambia", "Malawi", "Mozambique", "Zimbabwe", "Botswana", "Namibia", "South Africa", "Lesotho", "eSwatini"]),
  ("madagascar", "Madagascar", 3, "forest", ["Madagascar"]),
  ("wsib", "West Siberia", 4, "marsh", [("Russia", (60, 40, 95, 82))]),
  ("csib", "Central Siberia", 4, "tundra", [("Russia", (95, 40, 130, 82))]),
  ("fareast", "Russian Far East", 4, "tundra", [("Russia", (130, 40, 191.25, 82)), ("Russia", (-180, 40, -168.75, 82))]),
  ("steppe", "Central Asia", 4, "desert", ["Kazakhstan", "Uzbekistan", "Turkmenistan", "Kyrgyzstan", "Tajikistan"]),
  ("levant", "Anatolia & Levant", 4, "mountain", ["Turkey", "Syria", "Lebanon", "Israel", "Palestine", "Jordan", "Iraq", "Cyprus", "N. Cyprus", "Georgia", "Armenia", "Azerbaijan"]),
  ("arabia", "Arabia", 4, "desert", ["Saudi Arabia", "Yemen", "Oman", "United Arab Emirates", "Qatar", "Kuwait", "Bahrain"]),
  ("persia", "Iran & Afghanistan", 4, "mountain", ["Iran", "Afghanistan", "Pakistan"]),
  ("india", "South Asia", 4, "meadow", ["India", "Nepal", "Bhutan", "Bangladesh", "Sri Lanka", "Siachen Glacier"]),
  ("mongolia", "Mongolia", 4, "desert", ["Mongolia"]),
  ("chinaw", "Western China", 4, "mountain", [("China", (70, 15, 100, 55))]),
  ("chinae", "Eastern China", 4, "meadow", [("China", (100, 15, 140, 55)), "Taiwan", "Hong Kong", "Macao"]),
  ("korea", "Korea", 4, "forest", ["North Korea", "South Korea"]),
  ("japan", "Japan", 4, "forest", ["Japan"]),
  ("indochina", "Indochina", 4, "forest", ["Myanmar", "Thailand", "Laos", "Cambodia", "Vietnam", "Malaysia", "Singapore", "Brunei"]),
  ("insul", "Indonesia & Philippines", 5, "forest", ["Indonesia", "Timor-Leste", "Philippines"]),
  ("guinea", "New Guinea", 5, "forest", ["Papua New Guinea", "Solomon Is."]),
  ("waus", "Western Australia", 5, "desert", [("Australia", (110, -45, 135, -10))]),
  ("eaus", "Eastern Australia", 5, "meadow", [("Australia", (135, -45, 155, -9))]),
  ("nz", "New Zealand", 5, "meadow", ["New Zealand"]),
]
CONT = ["North America", "South America", "Europe", "Africa", "Asia", "Oceania"]
SEA = [("isles", "gaul"), ("isles", "nordic"), ("greenland", "ecanada"), ("greenland", "nordic"), ("iberia", "maghreb"), ("balkan", "maghreb"),
       ("nile", "arabia"), ("eastaf", "arabia"), ("madagascar", "southaf"), ("madagascar", "eastaf"), ("japan", "korea"), ("japan", "fareast"),
       ("insul", "waus"), ("guinea", "eaus"), ("nz", "eaus"), ("amazon", "westaf"), ("insul", "chinae"), ("persia", "arabia"), ("insul", "indochina")]
WRAP = [("alaska", "fareast")]   # across the map's edge (Bering Strait)


def decode(topo):
    sx, sy = topo["transform"]["scale"]; tx, ty = topo["transform"]["translate"]
    arcs = []
    for a in topo["arcs"]:
        x = y = 0; pts = []
        for dx, dy in a:
            x += dx; y += dy; pts.append((x * sx + tx, y * sy + ty))
        arcs.append(pts)
    def ring(ids):
        out = []
        for i in ids:
            pts = arcs[i] if i >= 0 else arcs[~i][::-1]
            out.extend(pts if not out else pts[1:])
        # rings crossing the 180° meridian jump by 360°: keep them continuous (longitudes past 180 are fine, the projection wraps them)
        for k in range(1, len(out)):
            d = out[k][0] - out[k - 1][0]
            if abs(d) > 180: out[k] = (out[k][0] - math.copysign(360, d), out[k][1])
        return out
    geoms = {}
    for g in topo["objects"]["countries"]["geometries"]:
        name = g["properties"]["name"]
        if g["type"] == "Polygon": polys = [g["arcs"]]
        elif g["type"] == "MultiPolygon": polys = g["arcs"]
        else: continue
        geoms[name] = unary_union([make_valid(Polygon(ring(p[0]))) for p in polys])   # outer rings only: holes are always same-province
    return geoms


A1, A2, A3, A4 = 1.340264, -0.081106, 0.000893, 0.003796
M = math.sqrt(3) / 2
def ee(lon, lat):
    lam = math.radians(((lon - LON0 + 180) % 360) - 180); phi = math.radians(lat)
    th = math.asin(M * math.sin(phi)); t2 = th * th; t6 = t2 * t2 * t2
    x = lam * math.cos(th) / (M * (A1 + 3 * A2 * t2 + t6 * (7 * A3 + 9 * A4 * t2)))
    y = th * (A1 + A2 * t2 + t6 * (A3 + A4 * t2))
    return x, -y


TOKEN_GAP, LABEL_H = 23.0, 9.0
def place(terr, shapes):
    """Spread army tokens so none overlap (crowded ones get a leader line to their province), then keep each name that fits."""
    pos = [[t["lx"], t["ly"]] for t in terr]
    for _ in range(600):
        for i in range(len(pos)):
            for j in range(i + 1, len(pos)):
                dx, dy = pos[j][0] - pos[i][0], pos[j][1] - pos[i][1]; d = math.hypot(dx, dy) or .01
                if d < TOKEN_GAP:
                    k = (TOKEN_GAP - d) / 2 / d
                    pos[i][0] -= dx * k; pos[i][1] -= dy * k; pos[j][0] += dx * k; pos[j][1] += dy * k
        for p, t in zip(pos, terr):
            p[0] += (t["lx"] - p[0]) * .012; p[1] += (t["ly"] - p[1]) * .012
    for p, t in zip(pos, terr): t["tx"], t["ty"] = round(p[0], 1), round(p[1], 1)
    boxes = [(t["tx"] - 11, t["ty"] - 11, t["tx"] + 11, t["ty"] + 11) for t in terr]
    hit = lambda a, b: a[0] < b[2] and b[0] < a[2] and a[1] < b[3] and b[1] < a[3]
    for i in sorted(range(len(terr)), key=lambda i: -shapes[i].area):
        t = terr[i]; hw = len(t["name"]) * 2.15
        for yo in (13.5, -21):   # under the token, else above it
            b = (t["tx"] - hw, t["ty"] + yo, t["tx"] + hw, t["ty"] + yo + LABEL_H)
            if not any(hit(b, o) for o in boxes): t["ny"] = round(t["ty"] + yo + 7, 1); boxes.append(b); break


def main():
    geoms = decode(json.load(open(TOPO)))
    xmax = ee(LON0 + 179.999, 0)[0]
    k = W / (2 * xmax)
    proj = lambda x, y, z=None: (lambda p: ((p[0] + xmax) * k, p[1] * k))(ee(x, y))
    shapes = []
    for key, name, cont, terr, mem in P:
        parts = []
        for m in mem:
            c, bb = (m, None) if isinstance(m, str) else m
            if c not in geoms: raise SystemExit(f"missing country {c}")
            g = geoms[c] if bb is None else geoms[c].intersection(box(*bb))
            if bb is None and c == "United States of America": g = g.intersection(box(-129, 24, -60, 50))
            if bb is None and c == "Russia": raise SystemExit("Russia must be cut")
            parts.append(g)
        g = unary_union(parts)
        g = transform(lambda x, y, z=None: proj(x, y), g)
        polys = [p for p in (g.geoms if hasattr(g, "geoms") else [g]) if isinstance(p, Polygon) and p.area > 1.2]
        g = MultiPolygon(polys).buffer(0.15).buffer(-0.15).simplify(0.35, preserve_topology=True)
        shapes.append(g)
    allg = unary_union(shapes); x0, y0, x1, y1 = allg.bounds; pad = 18
    off = lambda x, y, z=None: (x - x0 + pad, y - y0 + pad)
    shapes = [transform(off, g) for g in shapes]
    keys = [p[0] for p in P]; n = len(P)
    adj = [set() for _ in range(n)]
    for i in range(n):
        for j in range(i + 1, n):
            if shapes[i].distance(shapes[j]) < 0.6: adj[i].add(j); adj[j].add(i)
    links = []
    for a, b in SEA:
        i, j = keys.index(a), keys.index(b)
        if j in adj[i]: continue
        adj[i].add(j); adj[j].add(i)
        a1, b1 = nearest_points(shapes[i], shapes[j]); links.append([i, j, round(a1.x, 1), round(a1.y, 1), round(b1.x, 1), round(b1.y, 1)])
    wraps = []
    for a, b in WRAP:
        i, j = keys.index(a), keys.index(b); adj[i].add(j); adj[j].add(i)
        pa = min(shapes[i].exterior.coords if hasattr(shapes[i], "exterior") else [c for g in shapes[i].geoms for c in g.exterior.coords], key=lambda c: c[0])
        pb = max(shapes[j].exterior.coords if hasattr(shapes[j], "exterior") else [c for g in shapes[j].geoms for c in g.exterior.coords], key=lambda c: c[0])
        wraps.append([i, j, round(pa[0], 1), round(pa[1], 1), round(pb[0], 1), round(pb[1], 1)])

    def path(g):
        out = []
        for p in (g.geoms if hasattr(g, "geoms") else [g]):
            cs = list(p.exterior.coords)[:-1]
            out.append("M" + "L".join(f"{x:.1f} {y:.1f}" for x, y in cs) + "Z")
        return "".join(out)
    terr = []
    for i, (key, name, cont, ter, _) in enumerate(P):
        g = shapes[i]; big = max(g.geoms if hasattr(g, "geoms") else [g], key=lambda p: p.area)
        lp = polylabel(big, tolerance=0.5)
        terr.append({"id": i, "key": key, "name": name, "region": cont, "terrain": ter, "adj": sorted(adj[i]), "lx": round(lp.x, 1), "ly": round(lp.y, 1), "d": path(g)})
    place(terr, shapes)
    regions = []
    for c, cname in enumerate(CONT):
        ts = [t["id"] for t in terr if t["region"] == c]
        border = sum(1 for t in ts if any(terr[j]["region"] != c for j in terr[t]["adj"]))
        regions.append({"name": cname, "terrs": ts, "bonus": max(1, round(border * 0.5 + len(ts) * 0.2))})
    data = {"w": round(x1 - x0 + 2 * pad, 1), "h": round(y1 - y0 + 2 * pad, 1), "terr": terr, "regions": regions, "links": links, "wraps": wraps}
    OUT.write_text("// Generated by tools/build_earth.py from Natural Earth (public domain). Do not edit by hand.\nexport const EARTH = " + json.dumps(data, separators=(",", ":"), ensure_ascii=False) + ";\n")
    print(f"wrote {OUT} {OUT.stat().st_size // 1024} KB, {data['w']}x{data['h']}")
    for t in terr: print(f"  {t['name']:<24} {', '.join(terr[j]['key'] for j in t['adj'])}")
    for r in regions: print(f"  {r['name']}: {len(r['terrs'])} provinces, +{r['bonus']}")


main()
