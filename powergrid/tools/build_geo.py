"""Build powergrid/geo.js (real-geography board layouts) and powergrid/india.js (our India network).

Country shapes come from Natural Earth (public domain, world-atlas@2.0.2 countries-50m TopoJSON). Each city sits at its real
position, nudged apart so names stay readable, and each region is the land nearest its cities.

    python3 -m pip install shapely
    python3 powergrid/tools/build_geo.py <countries-50m.json>
"""
import json, math, sys, warnings
from pathlib import Path
from shapely.geometry import Point, Polygon, MultiPolygon, LineString, box, MultiPoint
from shapely.ops import unary_union, voronoi_diagram
from shapely.validation import make_valid
warnings.filterwarnings("ignore")

TOPO = sys.argv[1]
HERE = Path(__file__).resolve().parents[1]

GERMANY = {
  "Flensburg": (54.78, 9.44), "Kiel": (54.32, 10.13), "Cuxhaven": (53.86, 8.69), "Hamburg": (53.55, 9.99), "Wilhelmshaven": (53.53, 8.11),
  "Bremen": (53.08, 8.80), "Hannover": (52.37, 9.73), "Lübeck": (53.87, 10.69), "Rostock": (54.09, 12.10), "Schwerin": (53.63, 11.41),
  "Torgelow": (53.63, 14.01), "Magdeburg": (52.13, 11.63), "Berlin": (52.52, 13.40), "Frankfurt (Oder)": (52.35, 14.55), "Osnabrück": (52.28, 8.05),
  "Münster": (51.96, 7.63), "Duisburg": (51.43, 6.76), "Essen": (51.46, 7.01), "Dortmund": (51.51, 7.47), "Kassel": (51.31, 9.48),
  "Düsseldorf": (51.23, 6.78), "Halle": (51.48, 11.97), "Leipzig": (51.34, 12.37), "Erfurt": (50.98, 11.03), "Dresden": (51.05, 13.74),
  "Fulda": (50.55, 9.68), "Würzburg": (49.79, 9.95), "Nürnberg": (49.45, 11.08), "Aachen": (50.78, 6.08), "Köln": (50.94, 6.96),
  "Trier": (49.75, 6.64), "Wiesbaden": (50.08, 8.24), "Frankfurt (Main)": (50.11, 8.68), "Saarbrücken": (49.24, 6.99), "Mannheim": (49.49, 8.47),
  "Stuttgart": (48.78, 9.18), "Augsburg": (48.37, 10.90), "Regensburg": (49.01, 12.10), "Freiburg": (47.99, 7.85), "Konstanz": (47.66, 9.18),
  "München": (48.14, 11.58), "Passau": (48.57, 13.43),
}
USA = {
  "Seattle": (47.61, -122.33), "Portland": (45.52, -122.68), "Boise": (43.62, -116.20), "Billings": (45.78, -108.50), "Cheyenne": (41.14, -104.82),
  "Omaha": (41.26, -95.93), "Denver": (39.74, -104.99), "Salt Lake City": (40.76, -111.89), "San Francisco": (37.77, -122.42), "Las Vegas": (36.17, -115.14),
  "Santa Fe": (35.69, -105.94), "Los Angeles": (34.05, -118.24), "Phoenix": (33.45, -112.07), "San Diego": (32.72, -117.16), "Duluth": (46.79, -92.10),
  "Fargo": (46.88, -96.79), "Minneapolis": (44.98, -93.27), "Chicago": (41.88, -87.63), "St. Louis": (38.63, -90.20), "Cincinnati": (39.10, -84.51),
  "Knoxville": (35.96, -83.92), "Kansas City": (39.10, -94.58), "Oklahoma City": (35.47, -97.52), "Memphis": (35.15, -90.05), "Dallas": (32.78, -96.80),
  "Birmingham": (33.52, -86.80), "Houston": (29.76, -95.37), "New Orleans": (29.95, -90.07), "Detroit": (42.33, -83.05), "Buffalo": (42.89, -78.88),
  "Pittsburgh": (40.44, -79.99), "Washington": (38.91, -77.04), "Philadelphia": (39.95, -75.17), "New York": (40.71, -74.01), "Boston": (42.36, -71.06),
  "Norfolk": (36.85, -76.29), "Raleigh": (35.78, -78.64), "Atlanta": (33.75, -84.39), "Savannah": (32.08, -81.09), "Jacksonville": (30.33, -81.66),
  "Tampa": (27.95, -82.46), "Miami": (25.76, -80.19),
}
# India: six regions of seven cities, our own network
INDIA_REGIONS = ["North", "East", "West", "Central", "Deccan", "South"]
INDIA = [
  ("Amritsar", 0, 31.63, 74.87), ("Chandigarh", 0, 30.73, 76.78), ("Dehradun", 0, 30.32, 78.03), ("Delhi", 0, 28.61, 77.21), ("Agra", 0, 27.18, 78.01), ("Jaipur", 0, 26.91, 75.79), ("Lucknow", 0, 26.85, 80.95),
  ("Varanasi", 1, 25.32, 82.97), ("Patna", 1, 25.59, 85.14), ("Siliguri", 1, 26.73, 88.40), ("Guwahati", 1, 26.14, 91.74), ("Kolkata", 1, 22.57, 88.36), ("Ranchi", 1, 23.34, 85.31), ("Bhubaneswar", 1, 20.30, 85.82),
  ("Rajkot", 2, 22.30, 70.80), ("Ahmedabad", 2, 23.02, 72.57), ("Udaipur", 2, 24.59, 73.71), ("Vadodara", 2, 22.31, 73.18), ("Surat", 2, 21.17, 72.83), ("Nashik", 2, 20.00, 73.79), ("Mumbai", 2, 19.08, 72.88),
  ("Gwalior", 3, 26.22, 78.18), ("Bhopal", 3, 23.26, 77.41), ("Indore", 3, 22.72, 75.86), ("Jabalpur", 3, 23.18, 79.99), ("Nagpur", 3, 21.15, 79.09), ("Raipur", 3, 21.25, 81.63), ("Aurangabad", 3, 19.88, 75.34),
  ("Pune", 4, 18.52, 73.86), ("Panaji", 4, 15.49, 73.83), ("Hubballi", 4, 15.36, 75.12), ("Hyderabad", 4, 17.39, 78.49), ("Vijayawada", 4, 16.51, 80.65), ("Visakhapatnam", 4, 17.69, 83.22), ("Mangaluru", 4, 12.91, 74.86),
  ("Bengaluru", 5, 12.97, 77.59), ("Mysuru", 5, 12.30, 76.64), ("Chennai", 5, 13.08, 80.27), ("Coimbatore", 5, 11.02, 76.96), ("Kochi", 5, 9.93, 76.27), ("Madurai", 5, 9.93, 78.12), ("Thiruvananthapuram", 5, 8.52, 76.94),
]


def decode(topo):
    sx, sy = topo["transform"]["scale"]; tx, ty = topo["transform"]["translate"]; arcs = []
    for a in topo["arcs"]:
        x = y = 0; pts = []
        for dx, dy in a: x += dx; y += dy; pts.append((x * sx + tx, y * sy + ty))
        arcs.append(pts)
    def ring(ids):
        out = []
        for i in ids:
            pts = arcs[i] if i >= 0 else arcs[~i][::-1]; out.extend(pts if not out else pts[1:])
        return out
    geoms = {}
    for g in topo["objects"]["countries"]["geometries"]:
        polys = [g["arcs"]] if g["type"] == "Polygon" else g["arcs"] if g["type"] == "MultiPolygon" else []
        if polys: geoms[g["properties"]["name"]] = unary_union([make_valid(Polygon(ring(p[0]))) for p in polys])
    return geoms


def albers(lat1=29.5, lat2=45.5, lat0=37.5, lon0=-96):
    p1, p2, p0 = map(math.radians, (lat1, lat2, lat0)); n = (math.sin(p1) + math.sin(p2)) / 2
    C = math.cos(p1) ** 2 + 2 * n * math.sin(p1); r0 = math.sqrt(C - 2 * n * math.sin(p0)) / n
    def f(lon, lat):
        th = n * math.radians(lon - lon0); r = math.sqrt(C - 2 * n * math.sin(math.radians(lat))) / n
        return r * math.sin(th), -(r0 - r * math.cos(th))
    return f
def plate(lat0):
    k = math.cos(math.radians(lat0)); return lambda lon, lat: (math.radians(lon) * k, -math.radians(lat))


def tf(g, f):
    from shapely import transform as T
    import numpy as np
    return T(g, lambda a: np.array([f(x, y) for x, y in a]))


def path(g, nd=1):
    out = []
    for p in (g.geoms if hasattr(g, "geoms") else [g]):
        if p.is_empty or not isinstance(p, Polygon): continue
        for r in [p.exterior, *p.interiors]:
            cs = list(r.coords)[:-1]
            out.append("M" + "L".join(f"{x:.{nd}f} {y:.{nd}f}" for x, y in cs) + "Z")
    return "".join(out)


def layout(name, geoms, country, cities, regions_of, proj, W=1200, gap=58, margin=70, clip=None):
    land_ll = geoms[country] if clip is None else geoms[country].intersection(box(*clip))
    pts = [proj(lon, lat) for (lat, lon) in cities]
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    k = (W - 2 * margin) / (max(xs) - min(xs)); ox, oy = min(xs), min(ys)
    to = lambda x, y: ((x - ox) * k + margin, (y - oy) * k + margin)
    anchor = [list(to(*p)) for p in pts]; pos = [a[:] for a in anchor]
    H = max(p[1] for p in anchor) + margin
    land = tf(tf(land_ll, proj), to).buffer(0)
    for _ in range(500):   # push crowded cities apart, gently pulled home
        for i in range(len(pos)):
            for j in range(i + 1, len(pos)):
                dx, dy = pos[j][0] - pos[i][0], pos[j][1] - pos[i][1]; d = math.hypot(dx, dy) or .01
                if d < gap: s = (gap - d) / 2 / d; pos[i][0] -= dx * s; pos[i][1] -= dy * s; pos[j][0] += dx * s; pos[j][1] += dy * s
        for p, a in zip(pos, anchor):
            pull = .015 if land.buffer(-6).contains(Point(p)) else .2
            p[0] += (a[0] - p[0]) * pull; p[1] += (a[1] - p[1]) * pull
    frame = box(0, 0, W, H)
    others = unary_union([tf(tf(g, proj), to).buffer(0).intersection(frame.buffer(200)) for n, g in geoms.items() if n != country and n != "Antarctica"]).difference(land)
    cells = voronoi_diagram(MultiPoint([Point(p) for p in pos]), envelope=frame.buffer(400))
    regs = [[] for _ in range(6)]
    for c in cells.geoms:
        i = min(range(len(pos)), key=lambda i: c.distance(Point(pos[i])))
        regs[regions_of[i]].append(c)
    land_f = land.intersection(frame.buffer(100))
    rpolys = [unary_union(r).intersection(land_f).buffer(0).simplify(.6) for r in regs]
    return {"w": W, "h": round(H), "land": path(land_f.simplify(.5)), "others": path(others.intersection(frame.buffer(60)).simplify(.8)),
            "regions": [path(r) for r in rpolys], "cities": [[round(x, 1), round(y, 1)] for x, y in pos],
            "anchors": [[round(x, 1), round(y, 1)] for x, y in anchor]}


def india_network(lay):
    """Planar network: shortest links first, no crossings, a few per city; cost from real distance."""
    n = len(INDIA); P = lay["cities"]
    def km(a, b):
        p1, p2, l1, l2 = map(math.radians, (INDIA[a][2], INDIA[b][2], INDIA[a][3], INDIA[b][3]))
        return 6371 * math.acos(min(1, math.sin(p1) * math.sin(p2) + math.cos(p1) * math.cos(p2) * math.cos(l1 - l2)))
    cand = sorted(((km(a, b), a, b) for a in range(n) for b in range(a + 1, n)), key=lambda x: x[0])
    edges, deg, segs = [], [0] * n, []
    for d, a, b in cand:
        if d > 640 or deg[a] >= 5 or deg[b] >= 5: continue
        s = LineString([P[a], P[b]])
        if any(s.crosses(t) for t in segs): continue
        if any(Point(P[c]).distance(s) < 16 for c in range(n) if c not in (a, b)): continue
        edges.append([str(a), str(b), max(2, min(22, round(3 + d / 35)))]); deg[a] += 1; deg[b] += 1; segs.append(s)
    return edges


def main():
    geoms = decode(json.load(open(TOPO)))
    g_names = list(GERMANY); u_names = list(USA)
    import subprocess
    regs = json.loads(subprocess.check_output(["node", "-e", 'import("./powergrid/maps.js").then(({MAPS})=>console.log(JSON.stringify({germany:MAPS.germany.cities.map(c=>[c.name,c.region]),usa:MAPS.usa.cities.map(c=>[c.name,c.region])})))'], cwd=HERE.parent).decode())
    out = {}
    for key, table, country, proj, clip in [("germany", GERMANY, "Germany", plate(51), None), ("usa", USA, "United States of America", albers(), (-125, 24, -66, 50))]:
        names = [c[0] for c in regs[key]]; assert set(names) == set(table), set(names) ^ set(table)
        out[key] = layout(key, geoms, country, [table[n] for n in names], [c[1] for c in regs[key]], proj, gap=66 if key == "germany" else 62, clip=clip, W=1200 if key == "germany" else 1500)
    ind = layout("india", geoms, "India", [(c[2], c[3]) for c in INDIA], [c[1] for c in INDIA], plate(22), gap=56)
    out["india"] = ind
    edges = india_network(ind)
    (HERE / "geo.js").write_text("// Generated by tools/build_geo.py from Natural Earth (public domain). Do not edit by hand.\nexport const GEO = " + json.dumps(out, separators=(",", ":"), ensure_ascii=False) + ";\n")
    india = {"name": "India", "width": ind["w"], "height": ind["h"], "regions": INDIA_REGIONS,
             "cities": [{"id": str(i), "name": c[0], "region": c[1], "x": ind["cities"][i][0], "y": ind["cities"][i][1]} for i, c in enumerate(INDIA)], "edges": edges}
    (HERE / "india.js").write_text("// India board: our own 42-city network (generated by tools/build_geo.py). Costs come from real distances.\nexport const INDIA = " + json.dumps(india, ensure_ascii=False, indent=1) + ";\n")
    print("geo.js", (HERE / "geo.js").stat().st_size // 1024, "KB;", "india edges", len(edges))
    deg = [0] * 42
    for a, b, c in edges: deg[int(a)] += 1; deg[int(b)] += 1
    print("india degree min/max", min(deg), max(deg), [INDIA[i][0] for i, d in enumerate(deg) if d < 2])


main()
