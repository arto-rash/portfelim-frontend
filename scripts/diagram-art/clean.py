"""Cleans a source SVG for the diagram library.

python3 -I clean.py src.svg els.json rules.json out.svg
rules: {"drop": [k...], "drop_if": {"fill": [...], "tag": [...], "outside": [x0,y0,x1,y1]}, "crop": [x0,y0,x1,y1] | null,
        "parts": {"part_id": [k...]}, "width": 600, "pad": 6}
Elements are matched by their document-order index k (as inspect.mjs numbers them).
"""
import json, re, sys
import xml.etree.ElementTree as ET

src, elsf, rulesf, out = sys.argv[1:5]
els = {e["k"]: e for e in json.load(open(elsf))}
R = json.load(open(rulesf))
SVG = "http://www.w3.org/2000/svg"
XL = "http://www.w3.org/1999/xlink"
ET.register_namespace("", SVG)
ET.register_namespace("xlink", XL)
tree = ET.parse(src)
root = tree.getroot()
TAGS = {"path", "rect", "ellipse", "circle", "polygon", "polyline", "line", "text", "use", "image"}
local = lambda el: el.tag.split("}")[-1]
parent = {c: p for p in root.iter() for c in p}


drop = set(R.get("drop", []))
cond = R.get("drop_if", {})
k = 0
order = []
for el in root.iter():
    if local(el) in TAGS:
        order.append((k, el))
        k += 1
for gid in R.get("drop_groups", []):
    for el in list(root.iter()):
        for c in list(el):
            if c.get("id") == gid:
                el.remove(c)
kept_boxes = []
part_of = {kk: pid for pid, ks in R.get("parts", {}).items() for kk in ks}
for kk, el in order:
    e = els.get(kk)
    if not e:
        continue
    if e["anc"] and any(a in ("defs",) for a in e["anc"].split("<")):
        continue
    bad = any(a in R.get("drop_groups", []) for a in (e["anc"] or "").split("<")) or kk in drop or e["tag"] in cond.get("tag", []) or e["fill"] in cond.get("fill", [])
    if e["box"] and "outside" in cond:
        x0, y0, x1, y1 = cond["outside"]
        cx, cy = (e["box"][0] + e["box"][2]) / 2, (e["box"][1] + e["box"][3]) / 2
        bad = bad or not (x0 <= cx <= x1 and y0 <= cy <= y1)
    if e["tag"] == "text" and cond.get("text", True):
        bad = True
    if not bad and e.get("box") and e.get("vis"):
        kept_boxes.append(e["box"])
    if bad and kk not in part_of:
        p = parent.get(el)
        if p is not None:
            p.remove(el)
    elif kk in part_of:
        el.set("data-part", part_of[kk])

# Editor junk and metadata out.
for el in list(root.iter()):
    for c in list(el):
        if local(c) in ("metadata", "namedview", "title", "desc", "switch") or c.tag.startswith("{http://sodipodi") or c.tag.startswith("{http://www.inkscape"):
            el.remove(c)
    for a in list(el.attrib):
        if a.startswith("{http://www.inkscape") or a.startswith("{http://sodipodi") or a in ("id",) and not R.get("keep_ids"):
            pass
        if a.startswith("{http://www.inkscape") or a.startswith("{http://sodipodi"):
            del el.attrib[a]
# Empty groups out (repeat for nesting).
for _ in range(8):
    for el in list(root.iter()):
        for c in list(el):
            if local(c) == "g" and len(c) == 0:
                el.remove(c)

x0, y0, x1, y1 = R["crop"] if R.get("crop") not in (None, "auto") else (min(b[0] for b in kept_boxes), min(b[1] for b in kept_boxes), max(b[2] for b in kept_boxes), max(b[3] for b in kept_boxes))
print("crop", x0, y0, x1, y1)
pad = R.get("pad", 6)
W = R.get("width", 600)
s = (W - 2 * pad) / (x1 - x0)
H = round((y1 - y0) * s + 2 * pad)
body = "".join(ET.tostring(c, encoding="unicode") for c in root if local(c) not in ("defs",))
defs = "".join(ET.tostring(c, encoding="unicode") for c in root if local(c) == "defs")
# Gradients written loose at the top level (Illustrator) stay as they are: they are in body.
rot = R.get("rotate", 0)
if rot in (90, -90):
    s = (W - 2 * pad) / (y1 - y0)
    H = round((x1 - x0) * s + 2 * pad)
    # Turned about the crop's corner, then moved back into view.
    inner_t = f"rotate({rot}) translate({-x0} {-y0})" if rot == 90 else f"rotate({rot}) translate({-x0} {-y0})"
    shift = f"translate({pad + (y1 - y0) * s if rot == 90 else pad} {pad if rot == 90 else pad + (x1 - x0) * s})"
    group = f'<g transform="{shift} scale({s:.5f}) {inner_t}">'
else:
    group = f'<g transform="translate({pad} {pad}) scale({s:.5f}) translate({-x0} {-y0})">'
txt = f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 {W} {H}" width="{W}" height="{H}">{defs}{group}{body}</g></svg>'
txt = re.sub(r"\s+xmlns(:\w+)?=\"[^\"]*\"", "", txt[: txt.index(">") + 1]) .replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"', 1) + re.sub(r"\s+xmlns(:\w+)?=\"[^\"]*\"", "", txt[txt.index(">") + 1 :])
# Path data rounded to 2 decimals (plenty at this size); transforms and everything else kept exact,
# since a matrix's tiny factors would move shapes.
txt = re.sub(r'\s(d|points)="([^"]*)"', lambda m: f' {m.group(1)}="' + re.sub(r"(\d+\.\d{2})\d+", r"\1", m.group(2)) + '"', txt)
txt = re.sub(r"ns\d+:", "", txt)
open(out, "w").write(txt)
print(out, W, H, len(txt))
