#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Combine three structurally pure Bone Heat matrices (body+legs WA, left-arm WAL, right-arm WAR)
using smooth surface-geodesic arm masks on the welded-position mesh topology (crossing UV seams).
Skirt helper bones take a gentle carve from Hips only; hair helper bones take a gentle carve from Head only.
Pure Laplacian smoothing, top-4 normalize, pack with twist-free IK animations into standard glTF skins.
"""
import os
import sys
import numpy as np
from scipy.sparse import coo_matrix, diags
from scipy.sparse.csgraph import dijkstra as cs_dijkstra, connected_components
from scipy.spatial import cKDTree

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import rig_girls as rg
from pack_glb import read_glb, read_accessor

SCR = rg.SCR
BH_DIR = os.path.join(SCR, 'boneheat3')
OUT_DIR = os.path.join(SCR, 'rigged-glb')
os.makedirs(OUT_DIR, exist_ok=True)


def ss(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0 + 1e-12), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def build_arm_masks(rig, pos, tri):
    """Smooth surface-geodesic hand ratio + smooth forearm/upper-arm capsules (no hard binary regions)."""
    cfg = rig.cfg
    N = len(pos)
    bi = rig.bindex
    yN = rig.pos[bi['Neck'], 1]

    pairs = cKDTree(pos).query_pairs(0.0002, output_type='ndarray')
    if len(pairs):
        Ww = coo_matrix((np.ones(len(pairs)), (pairs[:, 0], pairs[:, 1])), shape=(N, N))
        n_comp, labels = connected_components(Ww, directed=False)
    else:
        n_comp, labels = N, np.arange(N)

    weld_tri = labels[tri]
    edges_w = np.unique(np.sort(np.vstack([
        np.stack([weld_tri[:, 0], weld_tri[:, 1]], axis=1),
        np.stack([weld_tri[:, 1], weld_tri[:, 2]], axis=1),
        np.stack([weld_tri[:, 2], weld_tri[:, 0]], axis=1),
    ]), axis=1), axis=0)
    edges_w = edges_w[edges_w[:, 0] != edges_w[:, 1]]
    counts = np.maximum(np.bincount(labels, minlength=n_comp), 1)
    rep = np.stack([np.bincount(labels, weights=pos[:, ax], minlength=n_comp) for ax in range(3)], axis=1) / counts[:, None]
    dl_w = np.linalg.norm(rep[edges_w[:, 0]] - rep[edges_w[:, 1]], axis=1)
    rw = np.concatenate([edges_w[:, 0], edges_w[:, 1]])
    cw = np.concatenate([edges_w[:, 1], edges_w[:, 0]])
    Wg = coo_matrix((np.maximum(np.concatenate([dl_w, dl_w]), 1e-5), (rw, cw)), shape=(n_comp, n_comp)).tocsr()

    dArmMin = np.full(N, 99.0)
    for side in (1, -1):
        a = cfg['arm']
        pts = [(side * a[k][0], a[k][1], a[k][2]) for k in ('sh', 'el', 'wr', 'tip')]
        _, da, _, _ = rg.polyline_param_dist(pos, pts)
        dArmMin = np.minimum(dArmMin, da)

    def seed_labels(pts):
        return list(set(int(labels[int(np.argmin(np.sum((pos - np.asarray(p)[None, :]) ** 2, axis=1)))]) for p in pts))

    waistY, hemY = cfg['skirt']['waist_y'], cfg['skirt']['hem_y']
    body_seeds = []
    for yy in np.linspace(waistY + 0.04, cfg['chest'][1] + 0.02, 5):
        body_seeds.append((0, yy, 0.06)); body_seeds.append((0, yy, -0.065))
    phi = np.arctan2(pos[:, 0], pos[:, 2])
    for sec in range(8):
        a0 = -np.pi + sec * np.pi / 4
        sm = (pos[:, 1] > hemY + 0.02) & (pos[:, 1] < waistY - 0.03) & (phi >= a0) & (phi < a0 + np.pi / 4) & (dArmMin > 0.075)
        if sm.sum() > 10:
            sub = pos[sm]
            rr = np.hypot(sub[:, 0], sub[:, 2])
            body_seeds.append(tuple(np.median(sub[rr >= np.percentile(rr, 70)], axis=0)))
    for s in (1, -1):
        an = cfg['leg']['ankle']; kn = cfg['leg']['knee']
        body_seeds.append((s * an[0], an[1] + 0.05, an[2])); body_seeds.append((s * kn[0], kn[1], kn[2]))
    gb_lab = np.nan_to_num(cs_dijkstra(Wg, directed=False, indices=seed_labels(body_seeds), min_only=True), nan=2.0, posinf=2.0)
    gb = gb_lab[labels]

    e_lab_r = np.concatenate([edges_w[:, 0], edges_w[:, 1]])
    e_lab_c = np.concatenate([edges_w[:, 1], edges_w[:, 0]])
    A_lab = coo_matrix((np.ones(len(e_lab_r)), (e_lab_r, e_lab_c)), shape=(n_comp, n_comp)).tocsr()
    deg_lab = np.maximum(np.asarray(A_lab.sum(axis=1)).ravel(), 1.0)
    Dinv_lab = diags(1.0 / deg_lab)

    ws = []
    for side in (1, -1):
        a = cfg['arm']
        S = np.array([side * a['sh'][0], a['sh'][1], a['sh'][2]])
        E = np.array([side * a['el'][0], a['el'][1], a['el'][2]])
        Wr = np.array([side * a['wr'][0], a['wr'][1], a['wr'][2]])
        Tp = np.array([side * a['tip'][0], a['tip'][1], a['tip'][2]])
        palm_seeds = [tuple(Wr * k + Tp * (1 - k)) for k in (0.75, 0.45, 0.15)]
        gh_lab = np.nan_to_num(cs_dijkstra(Wg, directed=False, indices=seed_labels(palm_seeds), min_only=True), nan=2.0, posinf=2.0)
        gh = gh_lab[labels]
        r_g = gh / np.maximum(gh + gb, 1e-6)
        w_hand = 1.0 - ss(0.24, 0.44, r_g)

        _, dF, _, _ = rg.polyline_param_dist(pos, [E, Wr])
        _, dU, _, _ = rg.polyline_param_dist(pos, [S, E])
        g_body_geo = ss(0.32, 0.52, r_g)
        w_fore = (1.0 - ss(0.030, 0.056, dF)) * (1.0 - 0.85 * g_body_geo)
        w_up = (1.0 - ss(0.040, 0.072, dU)) * (1.0 - 0.85 * g_body_geo)

        w_side = 1.0 - (1.0 - w_hand) * (1.0 - w_fore) * (1.0 - w_up)
        lat = side * pos[:, 0]
        w_side *= ss(a['sh'][0] * 0.30, a['sh'][0] * 0.62, lat)
        w_side *= (1.0 - ss(yN + 0.01, yN + 0.05, pos[:, 1]))

        wl = np.bincount(labels, weights=w_side, minlength=n_comp) / counts
        for _ in range(5):
            wl = 0.5 * wl + 0.5 * (Dinv_lab @ (A_lab @ wl))
        w_side_sm = np.clip(wl[labels], 0.0, 1.0)
        ws.append(w_side_sm)

    wL_raw, wR_raw = ws
    tot = wL_raw + wR_raw
    denom = np.maximum(tot, 1.0)
    wL = wL_raw / denom
    wR = wR_raw / denom
    body_w = 1.0 - (wL + wR)
    return wL, wR, body_w, labels, n_comp, counts


def build_combined_weights(gid, rig, pos, uv, tri, j, b, smooth_iters=10):
    z = np.load(os.path.join(BH_DIR, f's3_{gid}.npz'))
    N = len(pos)
    nb = rig.nb
    bi = rig.bindex
    cfg = rig.cfg

    WA_full = np.zeros((N, nb), dtype=np.float64)
    WAL_full = np.zeros((N, nb), dtype=np.float64)
    WAR_full = np.zeros((N, nb), dtype=np.float64)
    for k, nm in enumerate(z['body_names']):
        WA_full[:, bi[str(nm)]] = z['WA'][:, k]
    for k, nm in enumerate(z['armL_names']):
        WAL_full[:, bi[str(nm)]] = z['WB_L'][:, k]
    for k, nm in enumerate(z['armR_names']):
        WAR_full[:, bi[str(nm)]] = z['WB_R'][:, k]

    # Fill any zero/near-zero weight rows from nearest non-zero row in 3D before combining
    # (Data Transfer can leave tiny off-surface vertices with sum=0; never allow them into blend!)
    for mat in (WA_full, WAL_full, WAR_full):
        rs = mat.sum(axis=1)
        good = np.where(rs > 1e-4)[0]
        bad = np.where(rs <= 1e-4)[0]
        if len(bad) and len(good):
            kd = cKDTree(pos[good])
            _, nn_idx = kd.query(pos[bad], k=1)
            mat[bad] = mat[good[nn_idx]]
        rs2 = mat.sum(axis=1, keepdims=True)
        mat[:] = mat / np.maximum(rs2, 1e-12)

    wL, wR, body_w, labels, n_comp, counts = build_arm_masks(rig, pos, tri)
    W = body_w[:, None] * WA_full + wL[:, None] * WAL_full + wR[:, None] * WAR_full
    W /= np.maximum(W.sum(axis=1, keepdims=True), 1e-12)

    # Gentle skirt helper carve from Hips ONLY (children of Hips -> stay attached to pelvis)
    y = pos[:, 1]
    sk = cfg['skirt']
    waistY, hemY = sk['waist_y'], sk['hem_y']
    phi = np.arctan2(pos[:, 0], pos[:, 2])
    azF = np.maximum(0.0, np.cos(phi)) ** 2.0
    azB = np.maximum(0.0, -np.cos(phi)) ** 2.0
    azL = np.maximum(0.0, np.sin(phi)) ** 2.0
    azR = np.maximum(0.0, -np.sin(phi)) ** 2.0
    azSum = azF + azB + azL + azR + 1e-9
    tDown = ss(waistY, hemY, y)
    carve = (0.42 * tDown) * W[:, bi['Hips']]
    W[:, bi['Hips']] -= carve
    W[:, bi['Skirt_F']] += carve * (azF / azSum)
    W[:, bi['Skirt_B']] += carve * (azB / azSum)
    W[:, bi['Skirt_L']] += carve * (azL / azSum)
    W[:, bi['Skirt_R']] += carve * (azR / azSum)

    # Gentle hair helper carve from Head ONLY (hair bones are children of Head -> hair follows head + soft sway)
    hair_carve_total = np.zeros(N)
    hair_dir_w = np.zeros((N, nb))
    for hc in cfg['hair_chains']:
        p0, p1, p2 = [np.array(pt, dtype=np.float64) for pt in hc['pts']]
        s, dh, _, _ = rg.polyline_param_dist(pos, [p0, p1, p2])
        L1 = np.linalg.norm(p1 - p0)
        n0, n1 = hc['names']
        rad = hc['rad']
        cm = (1.0 - ss(rad * 0.55, rad, dh)) * (1.0 - ss(p0[1] + 0.01, p0[1] + 0.045, y))
        if hc['side'] != 0:
            cm *= ss(0.045, 0.08, hc['side'] * pos[:, 0])
        w1 = ss(L1 - 0.04, L1 + 0.04, s)
        c_amt = np.clip(cm * 0.38, 0.0, 0.38) * (1.0 - hair_carve_total)
        W[:, bi[n0]] += c_amt * W[:, bi['Head']] * (1.0 - w1)
        W[:, bi[n1]] += c_amt * W[:, bi['Head']] * w1
        W[:, bi['Head']] -= c_amt * W[:, bi['Head']]
        hair_carve_total += c_amt

    # Pure Laplacian smoothing on WELDED-POSITION graph (crosses UV seams; co-located vertices share identical weights)
    wt_tri = labels[tri]
    e_w = np.unique(np.sort(np.vstack([
        np.stack([wt_tri[:, 0], wt_tri[:, 1]], axis=1),
        np.stack([wt_tri[:, 1], wt_tri[:, 2]], axis=1),
        np.stack([wt_tri[:, 2], wt_tri[:, 0]], axis=1),
    ]), axis=1), axis=0)
    e_w = e_w[e_w[:, 0] != e_w[:, 1]]
    rep = np.stack([np.bincount(labels, weights=pos[:, ax], minlength=n_comp) for ax in range(3)], axis=1) / counts[:, None]
    dl = np.linalg.norm(rep[e_w[:, 0]] - rep[e_w[:, 1]], axis=1)
    e_w = e_w[dl < 0.035]
    r = np.concatenate([e_w[:, 0], e_w[:, 1]])
    c = np.concatenate([e_w[:, 1], e_w[:, 0]])
    A = coo_matrix((np.ones(len(r), dtype=np.float64), (r, c)), shape=(n_comp, n_comp)).tocsr()
    deg = np.asarray(A.sum(axis=1)).ravel()
    iso = deg == 0
    deg[iso] = 1.0
    Dinv = diags(1.0 / deg)

    W_lab = np.zeros((n_comp, nb), dtype=np.float64)
    for bcol in range(nb):
        W_lab[:, bcol] = np.bincount(labels, weights=W[:, bcol], minlength=n_comp)
    W_lab /= np.maximum(W_lab.sum(axis=1, keepdims=True), 1e-12)
    for _ in range(smooth_iters):
        Wn = 0.5 * W_lab + 0.5 * (Dinv @ (A @ W_lab))
        Wn[iso] = W_lab[iso]
        W_lab = Wn
    W = W_lab[labels]

    W = np.maximum(W, 0.0)
    W /= np.maximum(W.sum(axis=1, keepdims=True), 1e-12)
    top4 = np.argsort(-W, axis=1)[:, :4]
    W4 = np.take_along_axis(W, top4, axis=1)
    W4 /= (W4.sum(axis=1, keepdims=True) + 1e-12)
    assert np.all(np.isfinite(W4))
    return top4.astype(np.uint8), W4.astype(np.float32)


if __name__ == '__main__':
    for gid in range(1, 6):
        src_glb = os.path.join(SCR, 'static-glb-backup', f'girl{gid}.glb')
        j, b = read_glb(src_glb)
        prim = j['meshes'][0]['primitives'][0]
        pos = read_accessor(j, b, prim['attributes']['POSITION']).astype(np.float32)
        uv = read_accessor(j, b, prim['attributes']['TEXCOORD_0']).astype(np.float32)
        tri = read_accessor(j, b, prim['indices']).astype(np.int64).reshape(-1, 3)
        rig = rg.RigDef(rg.CHAR_CFG[gid])
        Ji, Wf = build_combined_weights(gid, rig, pos, uv, tri, j, b)
        out_p = os.path.join(OUT_DIR, f'girl{gid}.glb')
        rg.build_rigged_glb(gid, out_p, external_weights=(Ji, Wf))
        print(f'[girl{gid}] packed {os.path.getsize(out_p) / 1024 / 1024:.2f}MB')
