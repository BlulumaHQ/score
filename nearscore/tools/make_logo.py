# Builds NearScore logo files: hand-built vector mark + wordmark converted to paths.
import sys, os, subprocess
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
FONT = "/tmp/fonts/package/files/bricolage-grotesque-latin-800-normal.woff2"
INK, COBALT, PAPER = "#12161C", "#2B3BFF", "#FFFFFF"

def text_path(txt, size, track=-0.02):
    f = TTFont(FONT); gs = f.getGlyphSet(); cmap = f.getBestCmap(); upm = f["head"].unitsPerEm
    s = size / upm; x = 0; pen = SVGPathPen(gs)
    for ch in txt:
        g = cmap[ord(ch)]
        tp = TransformPen(pen, (s, 0, 0, -s, x, 0))
        gs[g].draw(tp)
        x += gs[g].width * s + track * size
    asc = f["OS/2"].sCapHeight * s
    return pen.getCommands(), x - track * size, asc

def mark(cx, cy, k, fg, ring, mid):
    # map pin (near) holding a 270-degree score gauge (score); geometry in a 100-unit box
    P = lambda x, y: f"{cx + (x-50)*k:.2f} {cy + (y-50)*k:.2f}"
    pin = f"M{P(50,96)} L{P(23.58,63.4)} A{34*k:.2f} {34*k:.2f} 0 1 1 {P(76.42,63.4)} Z"
    arc = f"M{P(36.57,55.43)} A{19*k:.2f} {19*k:.2f} 0 1 1 {P(63.43,55.43)}"
    return (f'<path d="{pin}" fill="{fg}"/>'
            f'<path d="{arc}" fill="none" stroke="{ring}" stroke-width="{7*k:.2f}" stroke-linecap="round"/>'
            f'<path d="M{P(50,42)} L{P(58.5,33.5)}" stroke="{mid}" stroke-width="{6*k:.2f}" stroke-linecap="round"/>'
            f'<circle cx="{cx:.2f}" cy="{cy + (42-50)*k:.2f}" r="{4.6*k:.2f}" fill="{mid}"/>')

d, w, cap = text_path("NearScore", 100)
H = 120; k = 1.12; markw = 76 * k  # pin is ~68 wide
mx = 6 + 38 * k
tx = mx + 38 * k + 26
W = tx + w + 6
base = 60 + cap / 2
def horiz(ink, pinc, ring):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W:.0f} {H}" role="img" aria-label="NearScore">'
            + mark(mx, 60, k, pinc, ring, ring)
            + f'<path transform="translate({tx:.2f} {base:.2f})" d="{d}" fill="{ink}"/></svg>')
open(f"{OUT}/logo.svg", "w").write(horiz(INK, COBALT, PAPER))
open(f"{OUT}/logo-white.svg", "w").write(horiz(PAPER, PAPER, COBALT))
open(f"{OUT}/logo-ink.svg", "w").write(horiz(INK, INK, PAPER))
open(f"{OUT}/mark.svg", "w").write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" role="img" aria-label="NearScore">' + mark(50, 50, 1, COBALT, PAPER, PAPER) + '</svg>')
open(f"{OUT}/mark-white.svg", "w").write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" role="img" aria-label="NearScore">' + mark(50, 50, 1, PAPER, COBALT, COBALT) + '</svg>')
# app icon: cobalt rounded square with white pin
icon = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="112" fill="{COBALT}"/>'
        + mark(256, 262, 3.9, PAPER, COBALT, COBALT) + '</svg>')
open(f"{OUT}/app-icon.svg", "w").write(icon)
fav = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="{COBALT}"/>'
       + mark(32, 33, 0.52, PAPER, COBALT, COBALT) + '</svg>')
open(f"{OUT}/favicon.svg", "w").write(fav)
print("W", W)
