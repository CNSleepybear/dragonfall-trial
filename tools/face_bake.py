"""Bake front face texture maps in rest-mm coordinates using a Z-buffer."""
import json, base64
import numpy as np
from PIL import Image

X0, X1, Y0, Y1 = -90, 90, 1390, 1600
PPM = 6  # pixels per mm
W = (X1 - X0) * PPM
H = (Y1 - Y0) * PPM

def load_geom(h):
    d = json.load(open(f'tests/.model-lab/geom-h{h}.json'))
    p = np.frombuffer(base64.b64decode(d['p']), dtype=np.float32).reshape(-1, 3)
    u = np.frombuffer(base64.b64decode(d['u']), dtype=np.float32).reshape(-1, 2)
    i = np.frombuffer(base64.b64decode(d['i']), dtype=np.uint32).reshape(-1, 3)
    return p, u, i

def bake(h):
    tex = np.array(Image.open(f'tests/.model-lab/tex-h{h}.png').convert('RGB'))
    th, tw, _ = tex.shape
    p, uv, idx = load_geom(h)
    # pixel coords: px = (x - X0)*PPM, py = (Y1 - y)*PPM
    px = (p[:, 0] - X0) * PPM
    py = (Y1 - p[:, 1]) * PPM
    pz = p[:, 2]
    out = np.zeros((H, W, 3), dtype=np.float32)
    zbuf = np.full((H, W), -1e9, dtype=np.float32)
    # unwrapped uv per triangle corner
    u = uv[idx[:, 0]].copy()
    v0 = uv[:, 0][idx]
    v1 = uv[:, 1][idx]
    # unwrap per column
    U = v0.copy()
    U[:, 1] += np.round(U[:, 0] - U[:, 1])
    U[:, 2] += np.round(U[:, 0] - U[:, 2])
    V = v1.copy()
    V[:, 1] += np.round(V[:, 0] - V[:, 1])
    V[:, 2] += np.round(V[:, 0] - V[:, 2])

    xs = px[idx]  # (T,3)
    ys = py[idx]
    zs = pz[idx]
    # backface cull: keep triangles facing +z in rest pose (signed area in x_mm, y_mm)
    area = (xs[:, 1] - xs[:, 0]) * (ys[:, 2] - ys[:, 0]) - (ys[:, 1] - ys[:, 0]) * (xs[:, 2] - xs[:, 0])
    # note py flips y, so screen area sign inverted; use mm y
    mm_y = p[:, 1][idx]
    area_mm = (xs[:, 1] - xs[:, 0]) * (mm_y[:, 2] - mm_y[:, 0]) - (mm_y[:, 1] - mm_y[:, 0]) * (xs[:, 2] - xs[:, 0])
    # In mm space (x right, y up), CCW front-facing gives positive area_mm. Check orientation via known front face:
    # Instead of culling blindly, Z-buffer alone handles front-most surface; degenerate zero-area skip.

    for t in range(len(idx)):
        x0, x1, x2 = xs[t]
        y0, y1, y2 = ys[t]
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
        inside = (l0 >= -1e-4) & (l1 >= -1e-4) & (l2 >= -1e-4)
        if not inside.any():
            continue
        z = l0 * zs[t, 0] + l1 * zs[t, 1] + l2 * zs[t, 2]
        sub_z = zbuf[miny:maxy + 1, minx:maxx + 1]
        upd = inside & (z > sub_z)
        if not upd.any():
            continue
        uu = (l0 * U[t, 0] + l1 * U[t, 1] + l2 * U[t, 2]) % 1.0
        vv = (l0 * V[t, 0] + l1 * V[t, 1] + l2 * V[t, 2]) % 1.0
        fx = uu * tw - 0.5
        fy = (1.0 - vv) * th - 0.5
        ix = np.floor(fx).astype(np.int32) % tw
        iy = np.floor(fy).astype(np.int32) % th
        tx = (ix + 1) % tw
        ty = (iy + 1) % th
        wx = (fx - np.floor(fx))[..., None]
        wy = (fy - np.floor(fy))[..., None]
        c = (tex[iy, ix] * (1 - wx) * (1 - wy) + tex[iy, tx] * wx * (1 - wy) +
             tex[ty, ix] * (1 - wx) * wy + tex[ty, tx] * wx * wy)
        sub_out = out[miny:maxy + 1, minx:maxx + 1]
        sub_out[upd] = c[upd]
        sub_z[upd] = z[upd]
    Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).save(f'tests/.model-lab/baked-face-h{h}.png')
    np.save(f'tests/.model-lab/baked-z-h{h}.npy', zbuf)
    np.save(f'tests/.model-lab/baked-rgb-h{h}.npy', out)
    print(f'Baked hero {h} ({W}x{H})')

if __name__ == '__main__':
    for h in range(4):
        bake(h)
