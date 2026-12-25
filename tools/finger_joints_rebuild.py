#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Reproducible 3-bone (4-point) finger joint rebuild from pure hand-skin views.

Pipeline:
  1. Compute per-vertex keep masks (base Hand weight > 0.6) from immutable tools/skin_base_weights
     and hand rest frames; call `node tools/render_clean_hand_views.mjs` to render orthographic
     pure-skin images (no cuffs, sleeves, props or other-hand occlusion).
  2. Four long fingers: on each orthographic view, find a wide horizontal cut plateau where cutting
     above ycut separates the 4 finger silhouettes into 4 connected components; per finger (Index on
     thumb side -> Pinky on ulnar side) track 2D centerline slices, raycast against pure-skin triangles
     and take the FIRST solid interval midpoint (entry/exit midpoint of flesh thickness), then fit a
     robust 3D line (iterative perpendicular outlier trimming). Place joints at 0%, 45%, 76%, 98.5%
     of the knuckle-to-tip span (anatomical proximal/middle/distal proportion ~45/31/24).
  3. Thumb: on the az=90 side view where thumb is side-on and isolated from the palm run, extract the
     longest contiguous row band of isolated thumb runs (outside the main palm run, gap >= 1.2 mm),
     raycast first-interval midpoints along that band, robust 3D line fit and 4-point placement.
  4. Verify 4 views per hand afterwards (overlay joint polylines on bind-pose xray renders).

Usage: python tools/finger_joints_rebuild.py [--out tools/finger_joints.json]
"""
import os
import sys
import json
import tempfile
import subprocess

import numpy as np
from scipy import ndimage

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import rig_girls as rg
import finger_pose as fp
from finger_weights import polyline_sd

F_ORDER = ('Index', 'Middle', 'Ring', 'Pinky', 'Thumb')
HALF = 56.0
S = 700
YY, XX = np.mgrid[0:S, 0:S]
YG = HALF - YY / S * (2 * HALF)
XG = XX / S * (2 * HALF) - HALF


class PureRaycaster:
    def __init__(self, rig, pos, tri, Wb, sfx, m):
        self.ctr = np.array(m['ctr'])
        self.right = np.array(m['right'])
        self.up = np.array(m['up'])
        self.fwd = np.array(m['fwd'])
        self.sfx = sfx
        hb = rig.bindex['Hand' + sfx]
        sel = (Wb[:, hb] > 0.6) & (np.linalg.norm(pos - self.ctr, axis=1) < 0.105)
        ts = tri[sel[tri].all(axis=1)]
        V0 = pos[ts[:, 0]]
        self.V0, self.E1, self.E2 = V0, pos[ts[:, 1]] - V0, pos[ts[:, 2]] - V0

    def first_mid(self, x_mm, y_mm, max_thick=26.0):
        O = self.ctr + (x_mm * 0.001) * self.right + (y_mm * 0.001) * self.up - 0.35 * self.fwd
        D = self.fwd
        h = np.cross(D, self.E2)
        a = np.einsum('ij,ij->i', self.E1, h)
        ok = np.abs(a) > 1e-12
        f = np.where(ok, 1.0 / np.where(ok, a, 1.0), 0.0)
        s = O[None] - self.V0
        u = f * np.einsum('ij,ij->i', s, h)
        q = np.cross(s, self.E1)
        v = f * np.einsum('j,ij->i', D, q)
        t = f * np.einsum('ij,ij->i', self.E2, q)
        good = ok & (u >= -1e-5) & (v >= -1e-5) & (u + v <= 1.0 + 1e-5) & (t > 1e-4)
        tv = np.sort(t[good] * 1000.0)
        tv = tv[np.abs(tv - 350.0) < 75.0]
        if len(tv) < 2:
            return None, 0.0
        groups = [[float(tv[0])]]
        for x in tv[1:]:
            if x - groups[-1][-1] > 0.8:
                groups.append([float(x)])
            else:
                groups[-1].append(float(x))
        if len(groups) < 2:
            return None, 0.0
        t_in, t_out = float(np.mean(groups[0])), float(np.mean(groups[1]))
        th = t_out - t_in
        tm = 0.5 * (t_in + t_out)
        if abs(tm - 350.0) < 58.0 and 1.5 <= th <= max_thick:
            return O + (tm * 0.001) * D, th
        return None, 0.0


def robust_line_3d(P, ref_dir):
    P = np.asarray(P, dtype=float)
    c = P.mean(0)
    ax = fp._nrm(ref_dir)
    for it in range(6):
        rel = P - c
        perp = rel - np.outer(rel @ ax, ax)
        d = np.linalg.norm(perp, axis=1) * 1000.0
        thr = 5.0 if it < 2 else (3.8 if it < 4 else 3.0)
        keep = d < thr
        if keep.sum() < 5:
            break
        Pk = P[keep]
        c = Pk.mean(0)
        _, _, vt = np.linalg.svd(Pk - c, full_matrices=False)
        ax2 = vt[0]
        if np.dot(ax2, ax) < 0:
            ax2 = -ax2
        ax = fp._nrm(ax2)
    return c, ax


def pure_mask(tag, az, wdir):
    from PIL import Image
    im = np.array(Image.open(os.path.join(wdir, f'{tag}_az{az}_raw.png')).convert('RGB'))
    mk = im[..., 0] > 85
    lab0, n0 = ndimage.label(mk)
    if n0 > 1:
        sz = ndimage.sum(mk, lab0, range(1, n0 + 1))
        mk = (lab0 == (int(np.argmax(sz)) + 1))
    return mk


def four_candidates(tag, wdir):
    cands = []
    for az in (0, 45, 90, 135, 180, 225, 270, 315):
        mk = pure_mask(tag, az, wdir)
        runs_y = []
        for ycut in np.arange(-18, 8.5, 1.0):
            sub = mk & (YG > ycut)
            lab, n = ndimage.label(sub)
            if n == 4 and np.min(ndimage.sum(sub, lab, range(1, 5))) >= 250:
                runs_y.append(ycut)
        if not runs_y:
            continue
        runs_y = np.array(runs_y)
        groups = [g for g in np.split(runs_y, np.where(np.diff(runs_y) > 1.01)[0] + 1) if len(g) >= 5]
        if not groups:
            continue
        g = max(groups, key=lambda a: len(a))
        plat = float(g[-1] - g[0])
        score = min(plat, 26.0) + (3.0 if az in (0, 180) else 0.0) - abs(g[0] + 14.0) * 0.5
        cands.append((score, az, float(g[0] + 2.0), mk))
    cands.sort(key=lambda c: -c[0])
    return cands


def build_four_finger(rig, pos, tri, Wb, sfx, tag, fn_idx, wdir, meta):
    d_mean, u_lat, _ = fp.hand_rest_frame(rig, sfx)
    for _, az, ycut, mk in four_candidates(tag, wdir):
        rc = PureRaycaster(rig, pos, tri, Wb, sfx, meta[tag][str(az)])
        s_thumb = 1.0 if np.dot(u_lat, rc.right) > 0 else -1.0
        sub = mk & (YG > ycut)
        lab, n = ndimage.label(sub)
        comps = []
        for li in range(1, n + 1):
            rr, cc = np.where(lab == li)
            comps.append((float(np.mean(XG[rr, cc])), XG[rr, cc], YG[rr, cc]))
        comps.sort(key=lambda t: -s_thumb * t[0])
        _, xs_c, ys_c = comps[fn_idx]
        ymax = float(ys_c.max())
        pts2 = []
        for yv in np.arange(ycut, ymax - 1.0, 2.0):
            sel = np.abs(ys_c - yv) < 1.3
            if sel.sum() >= 5:
                pts2.append((float(np.mean(xs_c[sel])), float(yv)))
        if len(pts2) < 4:
            continue
        pts2 = np.array(pts2)
        top_m = ys_c >= ymax - 3.0
        x_tip, y_tip = float(np.mean(xs_c[top_m])), float(np.mean(ys_c[top_m]))
        d_init = pts2[min(4, len(pts2) - 1)] - pts2[0]
        d_init /= np.linalg.norm(d_init)
        root2 = pts2[0] - 2.5 * d_init
        poly = np.vstack([root2, pts2, [x_tip, y_tip]])
        arc = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(poly, axis=0), axis=1))])
        L2 = arc[-1]
        p3, s3 = [], []
        for st in np.linspace(0, max(2.0, L2 - 1.2), 30):
            xx = float(np.interp(st, arc, poly[:, 0]))
            yy = float(np.interp(st, arc, poly[:, 1]))
            P, th = rc.first_mid(xx, yy, max_thick=26.0)
            if P is not None and th >= 2.5:
                p3.append(P)
                s3.append(st)
        if len(p3) < 18:
            continue
        Pm = np.array(p3)
        ref_d = (pts2[-1][0] - pts2[0][0]) * rc.right + (pts2[-1][1] - pts2[0][1]) * rc.up
        c, ax = robust_line_3d(Pm, ref_d)
        perp_d = np.linalg.norm((Pm - c) - np.outer((Pm - c) @ ax, ax), axis=1) * 1000.0
        ok = perp_d < 4.0
        if ok.sum() < 16:
            continue
        t_ax = (Pm - c) @ ax * 1000.0
        s_arr = np.array(s3)
        coef = np.linalg.lstsq(np.vstack([np.ones_like(s_arr[ok]), s_arr[ok]]).T, t_ax[ok], rcond=None)[0]
        tmean = float(np.mean(t_ax[ok]))
        at_t = lambda tv: c + ((tv - tmean) * 0.001) * ax
        t0 = coef[0]
        span = (coef[0] + coef[1] * L2) - t0
        out = [np.round(p, 6).tolist() for p in (at_t(t0), at_t(t0 + 0.45 * span), at_t(t0 + 0.76 * span), at_t(t0 + 0.985 * span))]
        Ltot = float(np.linalg.norm(np.diff(np.array(out), axis=0), axis=1).sum()) * 1000.0
        if 14.0 <= Ltot <= 58.0 and np.isfinite(Ltot):
            return out
    raise RuntimeError(f'four finger idx {fn_idx} failed all az on {tag}')


def build_thumb(rig, pos, tri, Wb, sfx, tag, wdir, meta):
    mkt = pure_mask(tag, 90, wdir)
    rct = PureRaycaster(rig, pos, tri, Wb, sfx, meta[tag]['90'])
    row_map = {}
    for yv in np.arange(-36.0, 10.0, 1.0):
        r = int(round((HALF - yv) / (2 * HALF) * S))
        band = mkt[max(0, r - 3):min(S, r + 4)].any(axis=0)
        xs_px = np.where(band)[0]
        if len(xs_px) == 0:
            continue
        us = xs_px / S * (2 * HALF) - HALF
        runs = [seg for seg in np.split(us, np.where(np.diff(us) > 1.5)[0] + 1) if seg.max() - seg.min() >= 2.0]
        if len(runs) < 2:
            continue
        main = max(runs, key=lambda g: g.max() - g.min())
        others = [g for g in runs if g is not main and 2.5 <= (g.max() - g.min()) <= 20.0]
        if not others:
            continue
        tb = max(others, key=lambda g: abs(np.mean(g) - np.mean(main)))
        gap = abs(tb.min() - main.max()) if tb.min() > main.max() else abs(main.min() - tb.max())
        if gap >= 1.2:
            row_map[int(yv)] = (0.5 * (tb.min() + tb.max()), yv)
    ys = sorted(row_map.keys())
    seqs, cur = [], []
    for y in ys:
        if cur and y - cur[-1] > 1:
            seqs.append(cur)
            cur = []
        cur.append(y)
    if cur:
        seqs.append(cur)
    best_seq = max(seqs, key=lambda s: len(s))
    r2_root = np.array(row_map[best_seq[0]])
    r2_tip = np.array(row_map[best_seq[-1]])
    pm, fo = [], []
    for f in np.linspace(0, 1, 28):
        xy = r2_root + f * (r2_tip - r2_root)
        P, th = rct.first_mid(xy[0], xy[1], max_thick=26.0)
        if P is not None and th >= 2.5:
            pm.append(P)
            fo.append(f)
    Pm = np.array(pm)
    ref_d = (r2_tip[0] - r2_root[0]) * rct.right + (r2_tip[1] - r2_root[1]) * rct.up
    c, ax = robust_line_3d(Pm, ref_d)
    t_ax = (Pm - c) @ ax * 1000.0
    perp_d = np.linalg.norm((Pm - c) - np.outer((Pm - c) @ ax, ax), axis=1) * 1000.0
    ok = perp_d < 4.0
    f_arr = np.array(fo)[ok]
    coef = np.linalg.lstsq(np.vstack([np.ones_like(f_arr), f_arr]).T, t_ax[ok], rcond=None)[0]
    tmean = float(np.mean(t_ax[ok]))
    at_f = lambda fv: c + (((coef[0] + coef[1] * fv) - tmean) * 0.001) * ax
    return [np.round(p, 6).tolist() for p in (at_f(0.02), at_f(0.40), at_f(0.72), at_f(0.985))]


def main():
    out_p = 'tools/finger_joints.json'
    if '--out' in sys.argv:
        out_p = sys.argv[sys.argv.index('--out') + 1]

    SCR = rg.SCR
    keep, frames = {}, {}
    for gid in range(1, 6):
        rig = rg.RigDef(rg.CHAR_CFG[gid])
        wz = np.load(f'tools/skin_base_weights/girl{gid}-weights.npz')
        Ji_b, Wf_b = wz['Ji'], wz['Wf']
        Wb = np.zeros((Ji_b.shape[0], rig.nb))
        for k in range(4):
            np.add.at(Wb, (np.arange(Ji_b.shape[0]), Ji_b[:, k].astype(int)), Wf_b[:, k])
        keep[str(gid)] = {}
        frames[str(gid)] = {}
        for sfx in ('_R', '_L'):
            hb = rig.bindex['Hand' + sfx]
            keep[str(gid)][sfx] = (Wb[:, hb] > 0.6).astype(np.uint8).tolist()
            d_mean, u_lat, _ = fp.hand_rest_frame(rig, sfx)
            # knuckle row estimate: use Hand tail (palm end) + average MCP from current finger_joints if available
            hj = json.load(open('tools/finger_joints.json', encoding='utf-8'))
            p_kn = np.mean([np.array(hj[str(gid)][sfx][fn][0]) for fn in ('Index', 'Middle', 'Ring', 'Pinky')], axis=0)
            p_tip = np.mean([np.array(hj[str(gid)][sfx][fn][-1]) for fn in ('Index', 'Middle', 'Ring', 'Pinky')], axis=0)
            ctr = 0.55 * p_kn + 0.45 * p_tip
            frames[str(gid)][sfx] = {'dMean': d_mean.tolist(), 'uLat': u_lat.tolist(), 'ctr': ctr.tolist()}

    with tempfile.TemporaryDirectory(prefix='fj_rebuild_') as tmp:
        inp_p = os.path.join(tmp, 'input.json')
        wdir = os.path.join(tmp, 'views')
        json.dump({'SCR': SCR, 'keep': keep, 'frames': frames}, open(inp_p, 'w', encoding='utf-8'))
        subprocess.run('node tools/render_clean_hand_views.mjs "' + inp_p + '" "' + wdir + '"', shell=True, check=True)
        meta = json.load(open(os.path.join(wdir, 'meta.json'), encoding='utf-8'))

        res = {}
        for gid in range(1, 6):
            rig = rg.RigDef(rg.CHAR_CFG[gid])
            j, b = rg.read_glb(f'{SCR}/static-glb-backup/girl{gid}.glb')
            pos = rg.read_accessor(j, b, j['meshes'][0]['primitives'][0]['attributes']['POSITION']).astype(np.float64)
            tri = rg.read_accessor(j, b, j['meshes'][0]['primitives'][0]['indices']).astype(np.int64).reshape(-1, 3)
            wz = np.load(f'tools/skin_base_weights/girl{gid}-weights.npz')
            Ji_b, Wf_b = wz['Ji'], wz['Wf']
            Wb = np.zeros((len(pos), rig.nb))
            for k in range(4):
                np.add.at(Wb, (np.arange(len(pos)), Ji_b[:, k].astype(int)), Wf_b[:, k])
            res[str(gid)] = {}
            for sfx in ('_R', '_L'):
                tag = f'g{gid}{"R" if sfx == "_R" else "L"}'
                side = {}
                for idx, fn in enumerate(('Index', 'Middle', 'Ring', 'Pinky')):
                    side[fn] = build_four_finger(rig, pos, tri, Wb, sfx, tag, idx, wdir, meta)
                side['Thumb'] = build_thumb(rig, pos, tri, Wb, sfx, tag, wdir, meta)
                res[str(gid)][sfx] = {fn: side[fn] for fn in F_ORDER}
                print(f'[rebuilt] {tag} ok')

    json.dump(res, open(out_p, 'w', encoding='utf-8'), indent=2)
    print('wrote', out_p)


if __name__ == '__main__':
    main()
