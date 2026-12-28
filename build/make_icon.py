"""Redraws the app icon (sliders with a play knob) at high resolution.
Proportions and colors were measured from the reference picture."""
from PIL import Image, ImageDraw

SS = 4                      # supersampling factor
N = 1024 * SS               # canvas
M = int(N * 0.035)          # transparent margin so corners stay smooth
S = N - 2 * M               # rounded-square size
BG, ORANGE, TRACK, KNOB = (23, 23, 28), (255, 138, 61), (58, 58, 68), (245, 242, 234)

def P(v):  # relative (0..1 of the square) -> pixels
    return M + v * S

im = Image.new('RGBA', (N, N), (0, 0, 0, 0))
d = ImageDraw.Draw(im)
d.rounded_rectangle([M, M, N - M, N - M], radius=int(0.18 * S), fill=BG)

T = 0.042 * S               # track thickness
def bar(x0, x1, y, color):
    r = T / 2
    d.rounded_rectangle([P(x0) - r, P(y) - r, P(x1) + r, P(y) + r], radius=r, fill=color)

def knob(x, y, r=0.058):
    d.ellipse([P(x - r), P(y - r), P(x + r), P(y + r)], fill=KNOB)

L, R = 0.215, 0.785
ys = (0.315, 0.503, 0.686)

# top slider
bar(L, R, ys[0], TRACK); bar(L, 0.60, ys[0], ORANGE); knob(0.607, ys[0])
# middle: play arrow on the track
bar(L, R, ys[1], TRACK); bar(L, 0.40, ys[1], ORANGE)
base, tip, half = 0.335, 0.49, 0.088
tri = [(P(base), P(ys[1] - half)), (P(tip), P(ys[1])), (P(base), P(ys[1] + half))]
round_r = int(0.022 * S)
d.polygon(tri, fill=ORANGE)
d.line(tri + [tri[0]], fill=ORANGE, width=2 * round_r, joint='curve')
for (x, y) in tri:
    d.ellipse([x - round_r, y - round_r, x + round_r, y + round_r], fill=ORANGE)
# bottom slider
bar(L, R, ys[2], TRACK); bar(L, 0.68, ys[2], ORANGE); knob(0.691, ys[2])

icon = im.resize((1024, 1024), Image.LANCZOS)
icon.save('icon.png')
icon.resize((512, 512), Image.LANCZOS).save('icon-512.png')
icon.save('icon.ico', sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
print('icon.png, icon-512.png, icon.ico written')
