#!/usr/bin/env python3
"""Generate assets/demo.gif: an animated terminal demo of claude-handoff.

Pure Pillow (no emoji fonts; shapes are drawn so they never become tofu).
Run: python tools/make_demo.py
"""
import os
from PIL import Image, ImageDraw, ImageFont

W, H = 820, 470
BG = (13, 17, 23)
BAR = (22, 27, 34)
FG = (201, 209, 217)
DIM = (118, 126, 138)
WHITE = (236, 241, 246)
CYAN = (88, 166, 255)
GREEN = (63, 185, 80)
RED = (248, 110, 95)
PURPLE = (197, 154, 255)
ORANGE = (230, 160, 70)

FONTS = r"C:\Windows\Fonts"


def load(name, size, fallback="DejaVuSansMono.ttf"):
    for cand in (name, fallback):
        p = os.path.join(FONTS, cand)
        if os.path.exists(p):
            return ImageFont.truetype(p, size)
    try:
        return ImageFont.truetype(name, size)
    except Exception:
        return ImageFont.load_default()


MONO = load("consola.ttf", 18)
MONOB = load("consolab.ttf", 18)
SMALL = load("consolab.ttf", 14)

LH = 26
PAD_X = 26
TOP = 58

frames, durs = [], []


def add(img, dur):
    frames.append(img)
    durs.append(dur)


def base(title):
    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, W, 40], fill=BAR)
    for i, c in enumerate([(255, 95, 86), (255, 189, 46), (39, 201, 63)]):
        cx = 24 + i * 22
        d.ellipse([cx - 6, 14, cx + 6, 26], fill=c)
    d.text((96, 12), title, font=SMALL, fill=DIM)
    return img, d


def check(d, x, y):
    """Draw a small green check mark."""
    d.line([(x, y + 13), (x + 5, y + 18), (x + 13, y + 6)], fill=GREEN, width=2)


def draw(d, lines):
    """Draw lines (each a list of (text,color,bold) segs). Return last end (x,y)."""
    y = TOP
    ex, ey = PAD_X, TOP
    for segs in lines:
        x = PAD_X
        for text, color, bold in segs:
            f = MONOB if bold else MONO
            d.text((x, y), text, font=f, fill=color)
            x += int(d.textlength(text, font=f))
        ex, ey = x, y
        y += LH
    return ex, ey


def cursor(d, x, y):
    d.rectangle([x + 1, y + 4, x + 10, y + LH - 3], fill=(120, 162, 255))


def type_cmd(title, base_lines, prompt, text, step=2, ms=55, hold=650):
    n = len(text)
    i = 0
    while i <= n:
        line = list(prompt) + [(text[:i], WHITE, False)]
        img, d = base(title)
        ex, ey = draw(d, base_lines + [line])
        cursor(d, ex, ey)
        add(img, ms if i < n else hold)
        i += step
    return base_lines + [list(prompt) + [(text, WHITE, False)]]


def reveal(title, base_lines, new_lines, per=300, last_hold=1500, checks=()):
    cur = list(base_lines)
    for k, nl in enumerate(new_lines):
        cur = cur + [nl]
        img, d = base(title)
        draw(d, cur)
        for ci in checks:
            if ci <= len(cur) - 1 and ci == len(cur) - 1:
                check(d, PAD_X, TOP + ci * LH)
        add(img, last_hold if k == len(new_lines) - 1 else per)
    # final frame with all checks
    img, d = base(title)
    draw(d, cur)
    for ci in checks:
        check(d, PAD_X, TOP + ci * LH)
    add(img, last_hold)
    return cur


# ---------------------------------------------------------------- Screen A
TA = "claude code   ~/my-app   (feature/auth)"
img, d = base(TA)
add(img, 700)
a = type_cmd(TA, [], [("> ", CYAN, True)], "implement login")
a = reveal(
    TA, a,
    [
        [("  ", FG, False), ("ok ", GREEN, True), ("going with JWT in an httpOnly cookie", FG, False)],
        [("  ", FG, False), ("x  ", RED, True), ("tried in-memory tokens  ->  lost on restart", DIM, False)],
        [("  ", FG, False), ("x  ", RED, True), ("tried axios refresh interceptor  ->  401 loop", DIM, False)],
        [("", FG, False)],
    ],
    per=320, last_hold=450,
)
a = type_cmd(TA, a, [("> ", CYAN, True)], "/handoff", hold=350)
img, d = base(TA)
end = draw(d, a + [[("  ", FG, False), ("    wrote .claude/HANDOFF.md  (gitignored)", FG, False)]])
check(d, PAD_X + int(d.textlength("  ", font=MONO)), TOP + len(a) * LH)
add(img, 1900)

# ---------------------------------------------------------------- Screen B
TB = ".claude/HANDOFF.md   (re-injected next time)"
reveal(
    TB, [],
    [
        [("# Handoff - my-app", PURPLE, True)],
        [("branch: feature/auth", DIM, False)],
        [("", FG, False)],
        [("DECISIONS", CYAN, True)],
        [("- JWT in an httpOnly cookie", FG, False)],
        [("", FG, False)],
        [("DEAD ENDS (do not repeat)", ORANGE, True)],
        [("- in-memory session tokens  ->  lost on restart", FG, False)],
        [("- axios refresh interceptor  ->  401 loop", FG, False)],
        [("", FG, False)],
        [("NEXT STEPS", CYAN, True)],
        [("- [ ] POST /refresh with token rotation", FG, False)],
    ],
    per=210, last_hold=2200,
)

# ---------------------------------------------------------------- Screen C
TC = "claude code   ~/my-app   (feature/auth)   - next day"
c = [
    [("<< ", PURPLE, True), ("claude-handoff: restoring previous session", DIM, False)],
    [("", FG, False)],
]
img, d = base(TC)
draw(d, c)
add(img, 900)
c = type_cmd(TC, c, [("> ", CYAN, True)], "continue the auth work", hold=500)
reveal(
    TC, c,
    [
        [("  ", FG, False), ("ok ", GREEN, True), ("Resuming: JWT in an httpOnly cookie.", WHITE, False)],
        [("     skipping the in-memory + axios-interceptor dead ends.", DIM, False)],
        [("     next up: POST /refresh with token rotation.", FG, False)],
    ],
    per=360, last_hold=2600,
)

# ---------------------------------------------------------------- Title card
img = Image.new("RGB", (W, H), BG)
d = ImageDraw.Draw(img)
big = load("consolab.ttf", 40)
sub = load("consola.ttf", 20)
t1 = "claude-handoff"
t2 = "no more cross-session amnesia"
d.text(((W - d.textlength(t1, font=big)) / 2, H / 2 - 56), t1, font=big, fill=PURPLE)
d.text(((W - d.textlength(t2, font=sub)) / 2, H / 2 + 4), t2, font=sub, fill=DIM)
add(img, 2600)

out = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets", "demo.gif")
os.makedirs(os.path.dirname(out), exist_ok=True)
frames[0].save(
    out, save_all=True, append_images=frames[1:], duration=durs,
    loop=0, optimize=True, disposal=2,
)
total = sum(durs)
print(f"wrote {out}")
print(f"frames={len(frames)}  duration={total/1000:.1f}s  size={os.path.getsize(out)/1024:.0f} KB")
