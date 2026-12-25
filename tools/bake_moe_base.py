"""Bake clean hair-free mm-space front face textures from original atlases.

Only triangles lying on the continuous facial skin surface (depth within a few mm
of interpolated skin depth zSkin, plus skin-chroma support) participate in the
Z-buffer, so hair bangs hanging in front of the forehead/eyes are excluded.
Output textures are indexed purely by rest mm (lockP), free of UV seams and hair.
"""
import json, base64, os
import numpy as np
from PIL import Image

SCR = os.environ.get('LAB_SCRATCH', 'C:/Users/Administrator/AppData/Local/Temp/dragonfall-lab-scratch')
X0, X1 = -90, 90
Y0, Y1 = 1385, 1605
PPM = 6
W, H = (X1 - X0) * PPM, (Y1 - Y0) * PPM  # 1080 x 1320


def lin(c):
    c = c / 255.0
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def sm(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def load_geom(h):
    d = json.load(open(os.path.join(SCR, f'geom-h{h}.json')))
    p = np.frombuffer(base64.b64decode(d['p']), dtype=np.float32).reshape(-1, 3).astype(np.float64)
    u = np.frombuffer(base64.b64decode(d['u']), dtype=np.float32).reshape(-1, 2).astype(np.float64)
    i = np.frombuffer(base64.b64decode(d['i']), dtype=np.uint32).reshape(-1, 3)
    return p, u, i


def zskin_lookup(p, skinCh):
    GX0, GY0, GS, GW, GH = -80.0, 1420.0, 2.0, 80, 85
    zsum = np.zeros((GH, GW)); zc = np.zeros((GH, GW))
    m = (skinCh > 0.6) & (np.abs(p[:, 0]) < 62) & (p[:, 1] > 1425) & (p[:, 1] < 1580) & (p[:, 2] > 30)
    xs, ys, zs = p[m, 0], p[m, 1], p[m, 2]
    bx = np.clip(((xs - GX0) / GS).astype(int), 0, GW - 1)
    by = np.clip(((ys - GY0) / GS).astype(int), 0, GH - 1)
    np.add.at(zsum, (by, bx), zs)
    np.add.at(zc, (by, bx), 1)
    grid = np.where(zc > 0, zsum / np.maximum(zc, 1), 0)
    filled = zc > 0
    for _ in range(30):
        if filled.all():
            break
        nf = filled.copy(); ng = grid.copy()
        for dy, dx in [(0, 1), (0, -1), (1, 0), (-1, 0)]:
            sh_f = np.roll(np.roll(filled, dy, axis=0), dx, axis=1)
            sh_g = np.roll(np.roll(grid, dy, axis=0), dx, axis=1)
            add = (~filled) & sh_f
            ng[add] = sh_g[add]; nf[add] = True
        grid, filled = ng, nf
    for _ in range(8):
        ng = grid.copy()
        ng[1:-1, 1:-1] = (grid[1:-1, 1:-1] * 4 + grid[1:-1, :-2] + grid[1:-1, 2:] + grid[:-2, 1:-1] + grid[2:, 1:-1]) / 8
        grid = ng

    def zskin_at(x, y):
        gx = np.clip((x - GX0) / GS, 0, GW - 1.001)
        gy = np.clip((y - GY0) / GS, 0, GH - 1.001)
        ix = gx.astype(int); iy = gy.astype(int); fx = gx - ix; fy = gy - iy
        return (grid[iy, ix] * (1 - fx) + grid[iy, ix + 1] * fx) * (1 - fy) + (grid[iy + 1, ix] * (1 - fx) + grid[iy + 1, ix + 1] * fx) * fy
    return zskin_at


def bake(h):
    tex = np.array(Image.open(os.path.join(SCR, f'tex-h{h}.png')).convert('RGB'))
    th, tw, _ = tex.shape
    p, uv, idx = load_geom(h)

    # Vertex skin chroma from texture
    tx = np.clip(np.round(uv[:, 0] * tw).astype(int), 0, tw - 1)
    ty = np.clip(np.round((1 - uv[:, 1]) * th).astype(int), 0, th - 1)
    rgb = tex[ty, tx].astype(float)
    r, g, b = lin(rgb[:, 0]), lin(rgb[:, 1]), lin(rgb[:, 2])
    skinCh = sm(.008, .078, r - b) * sm(.129, .29, g)
    zskin_at = zskin_lookup(p, skinCh)

    # Precompute zSkin on pixel grid for closest-to-skin-depth selection.
    px = (p[:, 0] - X0) * PPM
    py = (Y1 - p[:, 1]) * PPM
    pz = p[:, 2]
    gx_m = X0 + (np.arange(W) + 0.5) / PPM
    gy_m = Y1 - (np.arange(H) + 0.5) / PPM
    XXm, YYm = np.meshgrid(gx_m, gy_m)
    zSkinPix = zskin_at(XXm, YYm)

    T = len(idx)
    cx = p[idx, 0].mean(axis=1); cy = p[idx, 1].mean(axis=1); cz = p[idx, 2].mean(axis=1)
    zd = cz - zskin_at(cx, cy)
    eligible = (np.abs(zd) < 9.0) & (np.abs(cx) < 68) & (cy > 1400) & (cy < 1592)

    U = np.empty((T, 3), dtype=np.float64)
    V = np.empty((T, 3), dtype=np.float64)
    for c in range(3):
        uu = uv[idx[:, c], 0]; vv = uv[idx[:, c], 1]
        if c == 0:
            U[:, 0], V[:, 0] = uu, vv
        else:
            du = uu - U[:, 0]; du -= np.round(du)
            dv = vv - V[:, 0]; dv -= np.round(dv)
            U[:, c] = U[:, 0] + du
            V[:, c] = V[:, 0] + dv

    xs = px[idx]; ys = py[idx]; zs = pz[idx]
    out = np.zeros((H, W, 3), dtype=np.float32)
    errbuf = np.full((H, W), 1e9, dtype=np.float32)
    zbuf = np.full((H, W), -1e9, dtype=np.float32)

    for t in range(T):
        if not eligible[t]:
            continue
        x0, x1, x2 = xs[t]; y0, y1, y2 = ys[t]
        minx = max(0, int(np.floor(min(x0, x1, x2))))
        maxx = min(W - 1, int(np.ceil(max(x0, x1, x2))))
        miny = max(0, int(np.floor(min(y0, y1, y2))))
        maxy = min(H - 1, int(np.ceil(max(y0, y1, y2))))
        if minx > maxx or miny > maxy:
            continue
        den = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2)
        if abs(den) < 1e-6:
            continue
        gx, gy = np.meshgrid(np.arange(minx, maxx + 1) + 0.5, np.arange(miny, maxy + 1) + 0.5)
        l0 = ((y1 - y2) * (gx - x2) + (x2 - x1) * (gy - y2)) / den
        l1 = ((y2 - y0) * (gx - x2) + (x0 - x2) * (gy - y2)) / den
        l2 = 1.0 - l0 - l1
        inside = (l0 >= -1e-3) & (l1 >= -1e-3) & (l2 >= -1e-3)
        if not inside.any():
            continue
        z = l0 * zs[t, 0] + l1 * zs[t, 1] + l2 * zs[t, 2]
        err = np.abs(z - zSkinPix[miny:maxy + 1, minx:maxx + 1])
        sub_e = errbuf[miny:maxy + 1, minx:maxx + 1]
        upd = inside & (err < sub_e - 0.05) & (err < 7.0)
        if not upd.any():
            continue
        uu = (l0 * U[t, 0] + l1 * U[t, 1] + l2 * U[t, 2]) % 1.0
        vv = (l0 * V[t, 0] + l1 * V[t, 1] + l2 * V[t, 2]) % 1.0
        fx = uu * tw - 0.5
        fy = (1.0 - vv) * th - 0.5
        ix = np.floor(fx).astype(np.int32) % tw
        iy = np.floor(fy).astype(np.int32) % th
        tx2 = (ix + 1) % tw
        ty2 = (iy + 1) % th
        wx = (fx - np.floor(fx))[..., None]
        wy = (fy - np.floor(fy))[..., None]
        c = (tex[iy, ix] * (1 - wx) * (1 - wy) + tex[iy, tx2] * wx * (1 - wy) +
             tex[ty2, ix] * (1 - wx) * wy + tex[ty2, tx2] * wx * wy)
        # Penalise coloured hair texels so underlying skin/eye/lip wins every pixel.
        if h == 2:
            pen = ((c[..., 0] - c[..., 1]) > 80) & (c[..., 1] < 100) & (c[..., 0] > 90)
            eff_err = err + pen.astype(np.float32) * 100.0
        elif h == 1:
            # Blue/lavender hair texels on forehead vs warm peach skin: hair has B > R
            pen = (c[..., 2] > c[..., 0] + 6) & (c[..., 2] > c[..., 1] + 4)
            eff_err = err + pen.astype(np.float32) * 80.0
        elif h == 0:
            pen = (c[..., 2] > c[..., 0] + 8) & (c[..., 0] > 80)  # cool silver-lavender hair (avoid eyes below 1528? eye box protected via depth anyway)
            # Only penalise above upper lid line so we never touch cyan iris:
            yy_grid = Y1 - (np.arange(miny, maxy + 1) + 0.5)[:, None] / PPM
            pen = pen & (yy_grid > 1529.5)
            eff_err = err + pen.astype(np.float32) * 80.0
        else:
            eff_err = err
        upd = inside & (eff_err < sub_e - 0.05) & (err < 7.0)
        if not upd.any():
            continue
        sub_out = out[miny:maxy + 1, minx:maxx + 1]
        sub_out[upd] = c[upd]
        sub_e[upd] = eff_err[upd]
        sub_z = zbuf[miny:maxy + 1, minx:maxx + 1]
        sub_z[upd] = z[upd]

    out_u8 = np.clip(np.round(out), 0, 255).astype(np.uint8)
    filled = errbuf < 1e8
    for _ in range(40):
        if filled.all():
            break
        nf = filled.copy(); no = out_u8.copy()
        for dy, dx in [(0, 1), (0, -1), (1, 0), (-1, 0)]:
            sf = np.roll(np.roll(filled, dy, axis=0), dx, axis=1)
            so = np.roll(np.roll(out_u8, dy, axis=0), dx, axis=1)
            add = (~filled) & sf
            no[add] = so[add]; nf[add] = True
        out_u8, filled = no, nf

    # Clean residual hair pixels on forehead/cheeks outside protected feature boxes.
    xs_m = (np.arange(W) + 0.5) / PPM + X0
    ys_m = Y1 - (np.arange(H) + 0.5) / PPM
    Xm, Ym = np.meshgrid(xs_m, ys_m)
    uAbs = np.abs(Xm)
    r8 = out_u8[:, :, 0].astype(np.float64); g8 = out_u8[:, :, 1].astype(np.float64); b8 = out_u8[:, :, 2].astype(np.float64)
    lum8 = 0.299 * r8 + 0.587 * g8 + 0.114 * b8
    # Protected feature boxes (eye + margin, lips, nose tip/nostrils).
    eye_cfg = [(37.2, 1516.5, 19.0, 12.5), (39.2, 1511.2, 19.5, 12.0), (35.8, 1524.5, 18.5, 12.0), (31.5, 1530.0, 18.0, 11.0)][h]
    eyeBox = (np.abs(uAbs - eye_cfg[0]) < eye_cfg[2]) & (np.abs(Ym - eye_cfg[1]) < eye_cfg[3])
    lipY = [1469.0, 1463.8, 1469.2, 1470.0][h]
    lipBox = (uAbs < 20) & (np.abs(Ym - lipY) < 6.5)
    noseBox = (uAbs < 9) & (Ym > lipY + 5) & (Ym < lipY + 25)
    faceAreaBox = (uAbs < 57) & (Ym > 1406) & (Ym < 1580)
    if h == 2:
        hairPix = (r8 - g8 > 55) & (lum8 < 175)
    elif h == 3:
        hairPix = (lum8 < 105) & ((np.maximum(np.maximum(r8, g8), b8) - np.minimum(np.minimum(r8, g8), b8)) < 45)
    else:
        hairPix = (b8 > r8 + 6) & (lum8 < 225)
    dirty = hairPix & (~eyeBox) & (~lipBox) & (~noseBox) & faceAreaBox & filled

    # Solve diffusion per connected bounding region (whole face bbox is fine and fast).
    uy = np.where(dirty.any(axis=1))[0]; ux = np.where(dirty.any(axis=0))[0]
    if len(uy) and len(ux):
        y0b, y1b = max(0, uy.min() - 4), min(H - 1, uy.max() + 4)
        x0b, x1b = max(0, ux.min() - 4), min(W - 1, ux.max() + 4)
        sub = out_u8[y0b:y1b + 1, x0b:x1b + 1].astype(np.float32)
        hmask = dirty[y0b:y1b + 1, x0b:x1b + 1]
        R = sub[:, :, 0].copy(); G = sub[:, :, 1].copy(); B = sub[:, :, 2].copy()
        for _ in range(350):
            R[hmask] = (R[np.roll(np.arange(sub.shape[0]), 0)[:, None] * 0 + np.arange(sub.shape[0])[:, None], np.arange(sub.shape[1])[None, :]] * 0)[hmask] if False else R[hmask]
            # vectorized 4-neighbour update on interior rows/cols
            Ri = R[1:-1, 1:-1]; Gi = G[1:-1, 1:-1]; Bi = B[1:-1, 1:-1]
            hm = hmask[1:-1, 1:-1]
            Rn = (R[1:-1, :-2] + R[1:-1, 2:] + R[:-2, 1:-1] + R[2:, 1:-1]) * 0.25
            Gn = (G[1:-1, :-2] + G[1:-1, 2:] + G[:-2, 1:-1] + G[2:, 1:-1]) * 0.25
            Bn = (B[1:-1, :-2] + B[1:-1, 2:] + B[:-2, 1:-1] + B[2:, 1:-1]) * 0.25
            Ri[hm] = Rn[hm]; Gi[hm] = Gn[hm]; Bi[hm] = Bn[hm]
        res = out_u8[y0b:y1b + 1, x0b:x1b + 1].copy()
        res[hmask, 0] = np.clip(np.round(R[hmask]), 0, 255).astype(np.uint8)
        res[hmask, 1] = np.clip(np.round(G[hmask]), 0, 255).astype(np.uint8)
        res[hmask, 2] = np.clip(np.round(B[hmask]), 0, 255).astype(np.uint8)
        out_u8[y0b:y1b + 1, x0b:x1b + 1] = res

    img = Image.fromarray(out_u8)
    img.save(f'actors/optics/moe-base-{h}.webp', 'WEBP', lossless=True)
    print(f'Saved closest-to-skin actors/optics/moe-base-{h}.webp; filled cells: {int((errbuf < 1e8).sum())}/{W*H}')


if __name__ == '__main__':
    for h in range(4):
        bake(h)
