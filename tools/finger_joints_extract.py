#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Reproducible finger-chain extractor (Index/Middle/Ring/Pinky) from world-position buffers.

Pipeline:
  1. Render orthographic RGBA32F world-position buffers (bind pose) via:
       node tools/render_hand_worldpos.mjs <specs.json> <wpos_dir>
     (cameras: dorsal=-n_palm, palmar=+n_palm, lat=+u_lat, ulnar=-u_lat at tgt + off*0.30,
      up=d_mean, halfH=0.052, res=800; tgt = 0.4*(Index0+Pinky0)/2 + 0.6*(Middle0+Middle1_tail)/2).
  2. Run: python tools/finger_joints_extract.py --wpos-dir <wpos_dir> --base-json tools/finger_joints.json --out tools/finger_joints.json

Method: dorsal clean front-skin mask (|(P-tgt).n_palm|<28mm, above wrist) -> 4-finger seed row ->
up/down strip tracking -> fingertip top & web cleft rows -> cross-section center locking lateral
u_lat to straight fitted dorsal line and taking dorsal+0.5*clamped_thickness depth from palmar skin
match -> exact collinear P1 = 0.5*(P0+P2). Thumb keeps calibrated positions from --base-json.
"""
import os, sys, json, argparse
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import rig_girls as rg, finger_pose as fp

RES = 800
HALF = 0.052
F_ORDER = ('Index', 'Middle', 'Ring', 'Pinky')
WPOS_DIR = '.fix-work/wpos'

def load_wpos(tag):
    a = np.flipud(np.fromfile(os.path.join(WPOS_DIR, f'{tag}.f32'), dtype=np.float32).reshape(RES, RES, 4)).copy()
    xyz = a[..., :3].astype(np.float64)
    fg = (np.abs(xyz[..., 0]) + np.abs(xyz[..., 1]) + np.abs(xyz[..., 2])) > 1e-4
    return xyz, fg

def runs_1d(b):
    d = np.diff(np.concatenate([[0], np.asarray(b, int), [0]]))
    return list(zip(np.where(d == 1)[0].tolist(), (np.where(d == -1)[0] - 1).tolist()))



def main():
    global fj_old, out_j, WPOS_DIR
    ap = argparse.ArgumentParser()
    ap.add_argument("--wpos-dir", required=True)
    ap.add_argument("--base-json", default="tools/finger_joints.json")
    ap.add_argument("--out", default="tools/finger_joints.json")
    args = ap.parse_args()
    WPOS_DIR = args.wpos_dir
    fj_old = json.load(open(args.base_json, encoding="utf-8"))
    out_j = json.loads(json.dumps(fj_old))

    for gid in range(1, 6):
        rig = rg.RigDef(rg.CHAR_CFG[gid])
        for sfx in ('_R', '_L'):
            d_mean, u_lat, n_palm = fp.hand_rest_frame(rig, sfx)
            pHand = rig.pos[rig.bindex['Hand' + sfx]]
            pM0 = rig.pos[rig.bindex['Middle0' + sfx]]; pM2 = rig.bones[rig.bindex['Middle1' + sfx]]['tail']
            tgt = 0.4 * (0.5 * (rig.pos[rig.bindex['Index0' + sfx]] + rig.pos[rig.bindex['Pinky0' + sfx]])) + 0.6 * (0.5 * (pM0 + pM2))
            zd, fd = load_wpos(f'g{gid}{sfx}_dorsal')
            zp, fpal = load_wpos(f'g{gid}{sfx}_palmar')
            dp_t = (zd - tgt) @ n_palm
            sa_d = (zd - pHand) @ d_mean
            fg_c = fd & (np.abs(dp_t) < 0.028) & (sa_d > 0.010)
            # full dorsal fg for thumb (thumb may deviate slightly more in depth from tgt)
            fg_d_all = fd & (sa_d > 0.005)

            def row_runs(y, mask, wmin=20, wmax=115):
                out = []
                for a, b in runs_1d(mask[y]):
                    w = b - a + 1
                    if wmin <= w <= wmax:
                        out.append((0.5 * (a + b), w, a, b))
                return out

            best_seed = None
            for y in range(180, 360, 2):
                rs = row_runs(y, fg_c)
                if len(rs) == 4:
                    cs = [r[0] for r in rs]
                    if min(np.diff(cs)) >= 40 and 180 <= (cs[-1] - cs[0]) <= 360:
                        sc = abs(y - 275) + abs((cs[-1] - cs[0]) - 265) * 0.15
                        if best_seed is None or sc < best_seed[0]:
                            best_seed = (sc, y, sorted(rs, key=lambda r: r[0]))

            xc_dir = np.cross(d_mean, -n_palm); xc_dir /= np.linalg.norm(xc_dir)
            sign_u_col = 1.0 if np.dot(xc_dir, u_lat) > 0 else -1.0
            u_c0 = float((tgt - n_palm * 0.30 - pHand) @ u_lat)
            u_per_px = float(np.dot(xc_dir, u_lat)) * HALF / (RES / 2)
            def u_of_col(col): return u_c0 + (col - RES / 2) * u_per_px
            def s_of_row(y): return float((tgt - pHand) @ d_mean) + (RES / 2 - y) / (RES / 2) * HALF

            pal_u = (zp - pHand) @ u_lat
            pal_s = (zp - pHand) @ d_mean
            pal_d = (zp - pHand) @ n_palm
            pal_m = fpal & (np.abs((zp - tgt) @ n_palm) < 0.035)
            dors_d = (zd - pHand) @ n_palm

            def center_at_row(y_img, col_center, mask_use, u_half_m=0.0046):
                s_y = s_of_row(y_img)
                # find run containing/nearest col_center at row y_img for exact dorsal skin depth
                yi = int(round(y_img))
                lo = max(0, int(col_center) - 45); hi = min(RES, int(col_center) + 45)
                best_run = None
                for a, b in runs_1d(mask_use[yi, lo:hi]):
                    w = b - a + 1
                    cc = lo + 0.5 * (a + b)
                    if 15 <= w <= 125 and abs(cc - col_center) < 20:
                        if best_run is None or abs(cc - col_center) < best_run[0]:
                            best_run = (abs(cc - col_center), cc, lo + a, lo + b)
                if best_run is not None:
                    _, cc_px, ca, cb = best_run
                    # lateral coordinate strictly locked to fitted straight line u_c, not run mean
                    u_c = u_of_col(col_center)
                    d_dors = float(np.median(dors_d[yi, ca:cb + 1]))
                else:
                    u_c = u_of_col(col_center)
                    # fallback dorsal depth from neighborhood points
                    dd_u = (zd - pHand) @ u_lat; dd_s = (zd - pHand) @ d_mean
                    mm = fd & (np.abs(dd_u - u_c) < 0.004) & (np.abs(dd_s - s_y) < 0.003) & (np.abs((zd - tgt) @ n_palm) < 0.02)
                    d_dors = float(np.median(dors_d[mm])) if mm.sum() >= 5 else None
                if d_dors is None:
                    return pHand + s_y * d_mean + u_c * u_lat - 0.052 * n_palm
                # palmar skin depth matched near u_c (allow slightly wider u window to find palmar surface)
                mp = pal_m & (np.abs(pal_s - s_y) < 0.0035) & (np.abs(pal_u - u_c) < u_half_m) & (pal_d > d_dors + 0.003) & (pal_d < d_dors + 0.020)
                if mp.sum() >= 12:
                    thick = float(np.clip(float(np.median(pal_d[mp])) - d_dors, 0.006, 0.015))
                    d_center = d_dors + 0.5 * thick
                else:
                    d_center = d_dors + 0.0045
                return pHand + s_y * d_mean + u_c * u_lat + d_center * n_palm

            tracks = {}
            if best_seed is not None:
                y_seed = best_seed[1]
                seed_runs = best_seed[2]
                ordered = seed_runs[::-1] if sign_u_col > 0 else seed_runs
                for fn, (x_s, w_s, _, _) in zip(F_ORDER, ordered):
                    # walk UP with fixed min width 22px and step-tracking
                    x_prev = x_s
                    y = y_seed; miss = 0; last_u = y_seed
                    up_pts = []
                    while y > 6 and miss <= 1:
                        cands = [(abs(cc - x_prev), cc, ww) for (cc, ww, _, _) in row_runs(y, fg_c, 20, 115) if abs(cc - x_prev) < 14]
                        if cands:
                            cands.sort(key=lambda t: t[0])
                            x_prev = cands[0][1]
                            up_pts.append((y, x_prev, cands[0][2]))
                            last_u = y; y -= 2; miss = 0
                        else:
                            miss += 1; y -= 2
                    y_top = last_u - 2
                    seg = [(yy, xx, ww) for (yy, xx, ww) in up_pts if y_top + 20 <= yy <= min(y_seed + 10, y_top + 220)]
                    if len(seg) >= 5:
                        b, a = np.polyfit(np.array([s[0] for s in seg], float), np.array([s[1] for s in seg], float), 1)
                        w_med = float(np.median([s[2] for s in seg]))
                    else:
                        b, a, w_med = 0.0, x_s, w_s
                    tracks[fn] = {'a': float(a), 'b': float(b), 'w': w_med, 'y_top': int(y_top)}

            # web cleft bottoms between fitted lines on fg_c
            web_y = {}
            for fa, fb in (('Index', 'Middle'), ('Middle', 'Ring'), ('Ring', 'Pinky')):
                if fa not in tracks or fb not in tracks: continue
                ta, tb = tracks[fa], tracks[fb]
                y_web, fbg = None, False
                for y in range(max(ta['y_top'], tb['y_top']) + 40, 660):
                    xm = int(round(0.5 * (ta['a'] + ta['b'] * y + tb['a'] + tb['b'] * y)))
                    if 1 <= xm < RES - 1:
                        if not fg_c[y, xm]: fbg = True; continue
                        if fbg and fg_c[y + 2, xm] and fg_c[y + 4, xm]: y_web = y; break
                if y_web is not None: web_y[(fa, fb)] = y_web

            res = {}
            for i, fn in enumerate(F_ORDER):
                t = tracks.get(fn)
                if t is None:
                    res[fn] = fj_old[str(gid)][sfx][fn]; continue
                y_top = t['y_top']
                y_pad = y_top + 16.0
                adj_w = []
                if i < 3 and (fn, F_ORDER[i + 1]) in web_y: adj_w.append(web_y[(fn, F_ORDER[i + 1])])
                if i > 0 and (F_ORDER[i - 1], fn) in web_y: adj_w.append(web_y[(F_ORDER[i - 1], fn)])
                y_web_f = float(np.mean(adj_w)) if adj_w else (y_pad + 330.0)
                y_kn = y_web_f + 1.05 * t['w']
                min_span, max_span = (275.0, 435.0) if fn != 'Pinky' else (205.0, 350.0)
                if y_kn - y_pad < min_span: y_kn = y_pad + min_span
                if y_kn - y_pad > max_span: y_kn = y_pad + max_span
                P0 = 0.5 * (center_at_row(y_kn - 3, t['a'] + t['b'] * (y_kn - 3), fg_c) + center_at_row(y_kn + 3, t['a'] + t['b'] * (y_kn + 3), fg_c))
                P2 = 0.5 * (center_at_row(y_pad - 3, t['a'] + t['b'] * (y_pad - 3), fg_c, 0.004) + center_at_row(y_pad + 3, t['a'] + t['b'] * (y_pad + 3), fg_c, 0.004))
                ym = 0.5 * (y_kn + y_pad)
                P1m = center_at_row(ym, t['a'] + t['b'] * ym, fg_c)
                P1 = 0.5 * P1m + 0.5 * (0.5 * (P0 + P2))
                res[fn] = [np.round(P0, 6).tolist(), np.round(P1, 6).tolist(), np.round(P2, 6).tolist()]

            for _fn in F_ORDER:
                _p0 = np.array(res[_fn][0]); _p2 = np.array(res[_fn][2])
                res[_fn] = [np.round(_p0, 6).tolist(), np.round(0.5 * (_p0 + _p2), 6).tolist(), np.round(_p2, 6).tolist()]
            res['Thumb'] = [list(v) for v in fj_old[str(gid)][sfx]['Thumb']]
            out_j[str(gid)][sfx] = res
            print(f'g{gid}{sfx} lengths_mm=' + str({k: round(float(np.linalg.norm(np.array(res[k][2]) - np.array(res[k][0])) * 1000), 1) for k in F_ORDER}))


    json.dump(out_j, open(args.out, 'w', encoding='utf-8'), indent=2)
    print('saved', args.out)


if __name__ == '__main__':
    main()
