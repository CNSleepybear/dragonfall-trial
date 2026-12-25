"""Clean baked mm-space face textures into pure porcelain skin canvases.

Reads the raw Z-buffer bake backup (re-runnable/idempotent) and removes ALL old
eye makeup, lashes, brows, lips, hair strands, earrings and smudges, protecting
only original nostril ellipses on h0..h2. Fresh moe eyes/brows/lips are painted
on this pure skin canvas at runtime (no original eye pixels are needed at all).

Pass MOE_EYE_JSON from moe-face.js so forced eye cleanup tracks runtime eye bounds.
"""
import json
import os
import numpy as np
from PIL import Image

SCR = os.environ.get('LAB_SCRATCH', 'C:/Users/Administrator/AppData/Local/Temp/dragonfall-lab-scratch')
SRC_DIR = os.path.join(SCR, 'moe-base-raw-backup')
OUT_DIR = 'actors/optics'

X0, X1, Y0, Y1, PPM = -90, 90, 1385, 1605, 6
W, H = (X1 - X0) * PPM, (Y1 - Y0) * PPM

FALLBACK_EYES = [
    {'uIn': 17.4, 'uOut': 55.6, 'top5': [1517.4, 1524.4, 1526.8, 1526.0, 1520.8], 'bot5': [1517.4, 1511.0, 1510.6, 1511.6, 1520.8]},
    {'uIn': 18.4, 'uOut': 55.8, 'top5': [1509.8, 1520.0, 1522.2, 1522.0, 1516.6], 'bot5': [1509.8, 1505.4, 1505.0, 1505.8, 1516.6]},
    {'uIn': 17.2, 'uOut': 54.0, 'top5': [1521.8, 1530.0, 1533.8, 1533.2, 1525.4], 'bot5': [1521.8, 1518.8, 1518.4, 1519.0, 1525.4]},
    {'uIn': 12.6, 'uOut': 52.0, 'top5': [1530.2, 1538.4, 1540.2, 1539.0, 1532.4], 'bot5': [1530.2, 1526.4, 1525.8, 1526.6, 1532.4]},
]
EYES = json.loads(os.environ['MOE_EYE_JSON']) if os.environ.get('MOE_EYE_JSON') else FALLBACK_EYES


def sm(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def curve5(u, uin, uout, vals):
    t = np.clip((u - uin) / (uout - uin), 0.0, 1.0) * 4.0
    i = np.clip(np.floor(t).astype(int), 0, 3)
    f = np.clip(t - i, 0.0, 1.0)
    v = np.asarray(vals, dtype=np.float64)
    p0 = v[np.clip(i - 1, 0, 4)]
    p1 = v[i]
    p2 = v[i + 1]
    p3 = v[np.clip(i + 2, 0, 4)]
    return 0.5 * ((2 * p1) + (-p0 + p2) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f +
                  (-p0 + 3 * p1 - 3 * p2 + p3) * f * f * f)


def poly_dist(U, Y, pts):
    best = np.full(U.shape, 1e9, dtype=np.float64)
    for k in range(len(pts) - 1):
        ax, ay = pts[k]
        bx, by = pts[k + 1]
        dx, dy = bx - ax, by - ay
        t = np.clip(((U - ax) * dx + (Y - ay) * dy) / (dx * dx + dy * dy + 1e-9), 0.0, 1.0)
        best = np.minimum(best, np.hypot(U - (ax + t * dx), Y - (ay + t * dy)))
    return best


BROW_BANDS = [
    ([[13, 1542.5], [26, 1540.2], [38, 1537.8], [50, 1535.0]], 3.4),
    ([[19, 1538.0], [32, 1538.4], [45, 1538.0]], 3.6),
    ([[16, 1535.5], [27, 1539.2], [37, 1543.2], [48, 1547.0]], 4.4),
    ([[12, 1540.8], [23, 1542.2], [32, 1543.6], [42, 1545.5]], 5.2),
]
OLD_LIPS = [(0.0, 1469.0, 13.5, 5.4), (0.0, 1459.8, 12.5, 5.2), (0.0, 1470.5, 15.5, 6.2), (0.0, 1476.5, 16.0, 6.8)]
# Generous boxes covering ALL original painted eye makeup & lower lashes on each side.
OLD_EYE_BOX = [(36.5, 1519.0, 25.0, 14.0), (37.5, 1513.0, 26.5, 13.5), (35.5, 1524.5, 24.5, 13.0), (31.0, 1532.5, 24.0, 10.5)]
NOSE_BOX = [
    [(-3.5, 1488.2), (3.5, 1488.2)],
    [(-3.5, 1483.0), (3.5, 1483.0)],
    [(-4.0, 1485.5), (4.0, 1485.5)],
    [],
]
EXTRA_HARD = [[], [], [], [(4.5, 1494.8, 4.6), (-4.5, 1494.8, 4.6)]]


def clean(h):
    a = np.array(Image.open(os.path.join(SRC_DIR, f'moe-base-{h}.webp')).convert('RGB')).astype(np.float64)
    xs = X0 + (np.arange(W) + 0.5) / PPM
    ys = Y1 - (np.arange(H) + 0.5) / PPM
    XX, YY = np.meshgrid(xs, ys)
    uAbs = np.abs(XX)

    r, g, b = a[:, :, 0], a[:, :, 1], a[:, :, 2]
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    rmb = r - b
    rmg = r - g
    gmb = g - b

    # Warm peach/pink skin purity (slightly relaxed so natural cheek/nose shading survives).
    pure = (lum > 170.0) & (rmb > 11.0) & (rmg > 17.0) & (rmg < 46.0) & (gmb > -10.0) & (gmb < 16.0)
    if h == 2:
        pure = pure & (rmg < 50.0)

    faceZone = (uAbs < 74.0) & (YY > 1410.0) & (YY < 1580.0)

    # Protect only nostrils (h0..h2). New canvas eye art paints opaquely over new opening.
    prot = np.zeros((H, W), dtype=bool)
    for (nx, ny) in NOSE_BOX[h]:
        prot |= (((XX - nx) / 3.4) ** 2 + ((YY - ny) / 2.9) ** 2) < 1.0

    # New painted eye opening (our canvas sclera+iris covers this opaquely at open; closed band covers on blink).
    ec = EYES[h]
    uInD, uOutD = ec['uIn'], ec['uOut']
    yTop = curve5(uAbs, uInD, uOutD, ec['top5'])
    yBot = curve5(uAbs, uInD, uOutD, ec['bot5'])
    newCover = (uAbs > uInD - 1.5) & (uAbs < uOutD + 2.5) & (YY > yBot - 1.5) & (YY < yTop + 2.4)

    # Old eye box: force clean all old eye makeup that lies OUTSIDE our painted coverage (plus lash strip handled by canvas).
    ocx, ocy, orx, ory = OLD_EYE_BOX[h]
    oldBox = ((uAbs - ocx) / orx) ** 2 + ((YY - ocy) / ory) ** 2 < 1.0
    # Pixels above our new lash ribbon (> yTop + 2.0) and below our lower liner (< yBot - 1.4) must be clean skin.
    outsideNewLash = (YY > yTop + 2.0) | (YY < yBot - 1.4)
    forceOldEye = oldBox & (~newCover | outsideNewLash)

    dirty = faceZone & (~pure) & (~prot)
    hard = (dirty | forceOldEye) & faceZone & (~prot)
    alpha = np.where(dirty, 1.0, 0.0).astype(np.float64)
    alpha = np.maximum(alpha, np.where(forceOldEye, 1.0, 0.0))

    bpts, bhalf = BROW_BANDS[h]
    d = poly_dist(uAbs, YY, bpts)
    m = sm(bhalf + 2.2, bhalf - 0.2, d) * faceZone * (~prot)
    alpha = np.maximum(alpha, m)
    hard |= (d < bhalf * 0.95) & faceZone & (~prot)

    cx, cy, rx, ry = OLD_LIPS[h]
    rl = np.hypot(XX / rx, (YY - cy) / ry)
    ml = sm(1.12, 0.92, rl) * faceZone
    alpha = np.maximum(alpha, ml)
    hard |= (rl < 0.92) & faceZone

    for (ex, ey, er) in EXTRA_HARD[h]:
        re = np.hypot((uAbs - abs(ex)) / er, (YY - ey) / (er * 0.85))
        me = sm(1.15, 0.95, re) * faceZone
        alpha = np.maximum(alpha, me)
        hard |= (re < 0.95) & faceZone

    # Dilate hard mask 3px to swallow anti-aliased fringes (never into prot).
    hm = hard.copy()
    for _ in range(3):
        hn = hm.copy()
        hn[1:, :] |= hm[:-1, :]
        hn[:-1, :] |= hm[1:, :]
        hn[:, 1:] |= hm[:, :-1]
        hn[:, :-1] |= hm[:, 1:]
        hm = hn & faceZone & (~prot)
    # Swallow fringes into alpha slightly beyond hard core.
    hm_soft = hm.copy()
    for _ in range(3):
        hn = hm_soft.copy()
        hn[1:, :] |= hm_soft[:-1, :]
        hn[:-1, :] |= hm_soft[1:, :]
        hn[:, 1:] |= hm_soft[:, :-1]
        hn[:, :-1] |= hm_soft[:, 1:]
        hm_soft = hn & faceZone & (~prot)
    alpha = np.where(hm_soft, np.maximum(alpha, 0.85), alpha)
    hard = hm

    yy_idx, xx_idx = np.where(hard | (alpha > 0.001))
    y0b, y1b = max(1, yy_idx.min() - 3), min(H - 2, yy_idx.max() + 3)
    x0b, x1b = max(1, xx_idx.min() - 3), min(W - 2, xx_idx.max() + 3)

    sub = a[y0b:y1b + 1, x0b:x1b + 1].copy()
    Hm = hard[y0b:y1b + 1, x0b:x1b + 1]
    Am = alpha[y0b:y1b + 1, x0b:x1b + 1]
    R, G, B = sub[:, :, 0].copy(), sub[:, :, 1].copy(), sub[:, :, 2].copy()

    bh, bw = Hm.shape
    known = ~Hm
    src_y = np.broadcast_to(np.arange(bh)[:, None], (bh, bw)).copy()
    src_x = np.broadcast_to(np.arange(bw)[None, :], (bh, bw)).copy()
    for _ in range(240):
        if known.all():
            break
        pk = known.copy()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            take = (~known) & np.roll(pk, (dy, dx), (0, 1))
            if take.any():
                sy = np.roll(src_y, (dy, dx), (0, 1))[take]
                sx = np.roll(src_x, (dy, dx), (0, 1))[take]
                src_y[take] = sy
                src_x[take] = sx
                known[take] = True
    R[Hm] = R[src_y, src_x][Hm]
    G[Hm] = G[src_y, src_x][Hm]
    B[Hm] = B[src_y, src_x][Hm]

    for _ in range(900):
        hm = Hm[1:-1, 1:-1]
        if not hm.any():
            break
        Rm = R[1:-1, 1:-1]; Gm = G[1:-1, 1:-1]; Bm = B[1:-1, 1:-1]
        Rn = (R[1:-1, :-2] + R[1:-1, 2:] + R[:-2, 1:-1] + R[2:, 1:-1]) * 0.25
        Gn = (G[1:-1, :-2] + G[1:-1, 2:] + G[:-2, 1:-1] + G[2:, 1:-1]) * 0.25
        Bn = (B[1:-1, :-2] + B[1:-1, 2:] + B[:-2, 1:-1] + B[2:, 1:-1]) * 0.25
        Rm[hm] = Rn[hm]; Gm[hm] = Gn[hm]; Bm[hm] = Bn[hm]

    a_sub = a[y0b:y1b + 1, x0b:x1b + 1]
    a_sub[:, :, 0] = a_sub[:, :, 0] * (1 - Am) + R * Am
    a_sub[:, :, 1] = a_sub[:, :, 1] * (1 - Am) + G * Am
    a_sub[:, :, 2] = a_sub[:, :, 2] * (1 - Am) + B * Am

    out = np.clip(np.round(a), 0, 255).astype(np.uint8)
    os.makedirs(OUT_DIR, exist_ok=True)
    Image.fromarray(out).save(os.path.join(OUT_DIR, f'moe-base-{h}.webp'), 'WEBP', lossless=True)
    print(f'Cleaned pure skin h{h}: hard px={int(hard.sum())}')


if __name__ == '__main__':
    for hero in range(4):
        clean(hero)
