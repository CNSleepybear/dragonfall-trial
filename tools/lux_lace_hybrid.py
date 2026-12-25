#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Lux (girl2) cuff/ribbon skinning via crease-component + mesh-label vertex splitting.
Small/medium crease-connected garment patches get ONE ownership label per whole patch;
large main shell uses local triangle vote. Split shared vertices only where labels differ,
then smooth weights within each ownership group separately (zero cross-group graph edges).
"""
import io
import os
import numpy as np
from PIL import Image
from scipy.sparse import csr_matrix
from scipy.spatial import cKDTree

import rig_girls as rg
from finger_weights import compute_finger_weights

F_BASE = ('Thumb', 'Index', 'Middle', 'Ring', 'Pinky')
ARM_NAMES = [f'{p}{s}' for p in ('UpperArm', 'LowerArm', 'Hand') for s in ('_L', '_R')]


def _tex_lum(j, b, uv):
    mat = j['materials'][0]
    ti = mat['pbrMetallicRoughness']['baseColorTexture']['index']
    tsrc = j['textures'][ti].get('source', ti)
    bv = j['bufferViews'][j['images'][tsrc]['bufferView']]
    bo = bv.get('byteOffset', 0)
    im = Image.open(io.BytesIO(b[bo:bo + bv['byteLength']])).convert('RGB')
    tex = np.asarray(im, dtype=np.float64)
    H, W = tex.shape[:2]
    u = np.clip((uv[:, 0] % 1.0) * (W - 1), 0, W - 1).astype(int)
    v = np.clip((uv[:, 1] % 1.0) * (H - 1), 0, H - 1).astype(int)
    return tex[v, u].mean(axis=1)


def build_hybrid_lux_weights(rig, pos, nrm, uv, tri, j, b, Wd_base,
                             comp_label_max_tris=18000, small_warm_thr=0.42,
                             big_f_thr=0.35, smooth_iters=12):
    N = len(pos)
    bi = rig.bindex
    # Remove bone-heat far-foot outliers (e.g. Foot_R ~45% on left hair-curl shell at y~0.85 which
    # stretched a 40-50 cm vertical wire down to the floor during run/climb). Zero cross-group mixing.
    from base_weight_smooth import remove_far_foot_weights_dense
    Wd_base, _foot_removed = remove_far_foot_weights_dense(Wd_base, pos, rig, max_d=0.11)

    # 1. Crease/length-cut triangle connected components on welded vertex positions
    key_p = np.round(pos * 2e4).astype(np.int64)
    _, wid = np.unique(key_p, axis=0, return_inverse=True)
    wid = wid.reshape(-1)
    nW = int(wid.max()) + 1
    tw = wid[tri]
    # representative position per welded vertex
    cntW = np.bincount(wid, minlength=nW)
    Pw = np.stack([np.bincount(wid, weights=pos[:, k], minlength=nW) / cntW for k in range(3)], axis=1)

    fn = np.cross(pos[tri[:, 1]] - pos[tri[:, 0]], pos[tri[:, 2]] - pos[tri[:, 0]])
    fn /= np.maximum(1e-12, np.linalg.norm(fn, axis=1, keepdims=True))

    from collections import defaultdict
    edge_tris = defaultdict(set)
    for ti in range(len(tri)):
        a, b_, c = tw[ti]
        for x, y in ((a, b_), (b_, c), (c, a)):
            edge_tris[(min(int(x), int(y)), max(int(x), int(y)))].add(ti)

    parent = list(range(len(tri)))
    def find(x):
        while parent[x] != x:
            parent[x] = parent[parent[x]]; x = parent[x]
        return x
    for (x, y), tids in edge_tris.items():
        if np.linalg.norm(Pw[x] - Pw[y]) > 0.028:
            continue
        tl = sorted(tids)
        for i in range(len(tl)):
            for jj in range(i + 1, len(tl)):
                if np.dot(fn[tl[i]], fn[tl[jj]]) > 0.5:
                    ra, rb = find(tl[i]), find(tl[jj])
                    if ra != rb:
                        parent[rb] = ra
    roots = np.array([find(t) for t in range(len(tri))])
    _, tcomp = np.unique(roots, return_inverse=True)
    tcomp = tcomp.reshape(-1)
    comp_size = np.bincount(tcomp, minlength=int(tcomp.max()) + 1)

    # 2. Arm score per vertex (arm + finger weights vs rest)
    arm_cols = [bi[n] for n in ARM_NAMES]
    f_cols = [bi[f'{fn}{k}{s}'] for fn in F_BASE for k in (0, 1, 2) for s in ('_L', '_R') if f'{fn}{k}{s}' in bi]
    wArm_v = Wd_base[:, arm_cols + f_cols].sum(axis=1)
    lum_v = _tex_lum(j, b, uv)

    wArm_t_mean = wArm_v[tri].mean(axis=1)
    comp_warm = np.bincount(tcomp, weights=wArm_t_mean, minlength=len(comp_size)) / np.maximum(1, comp_size)
    comp_lum = np.bincount(tcomp, weights=lum_v[tri].mean(axis=1), minlength=len(comp_size)) / np.maximum(1, comp_size)

    # Per-triangle initial labels in active wrist region; outside region label -1
    tc = pos[tri].mean(axis=1)
    dL_t = np.linalg.norm(tc - rig.pos[bi['Hand_L']], axis=1)
    dR_t = np.linalg.norm(tc - rig.pos[bi['Hand_R']], axis=1)
    near_wrist_t = (np.minimum(dL_t, dR_t) < 0.16) & (tc[:, 1] > 0.42) & (tc[:, 1] < 0.82)

    labels = np.full(len(tri), -1, dtype=np.int64)
    # Small/medium components inside wrist neighborhood: whole-component label by mean wArm (or lum)
    for c in np.where((comp_size < comp_label_max_tris) & (comp_size >= 8))[0]:
        tids = np.where(tcomp == c)[0]
        # if component touches wrist neighborhood meaningfully
        frac_near = near_wrist_t[tids].mean()
        if frac_near > 0.25:
            lbl = 1 if (comp_warm[c] > small_warm_thr and not (comp_lum[c] < 95 and comp_warm[c] < 0.6)) else 0
            labels[tids] = lbl

    # Big component triangles near wrist: per-triangle label via f_arm and brightness
    big_in_zone = (labels < 0) & near_wrist_t & (np.abs(tc[:, 0]) > 0.05)
    labels[big_in_zone] = (wArm_t_mean[big_in_zone] > big_f_thr).astype(np.int64)
    # Force bright cream cuff lace & hand triangles in cuff vicinity to arm
    cuff_bright = big_in_zone & (lum_v[tri].mean(axis=1) > 125) & (np.minimum(dL_t, dR_t) < 0.09)
    labels[cuff_bright] = 1

    # Triangle adjacency for vote smoothing on big-component labels
    ef = np.concatenate([tw[:, [0, 1]], tw[:, [1, 2]], tw[:, [2, 0]]], axis=0)
    tr_rep = np.tile(np.arange(len(tri)), 3)
    order = np.lexsort((ef[:, 1], ef[:, 0]))
    es = ef[order]; trs = tr_rep[order]
    same = (es[1:, 0] == es[:-1, 0]) & (es[1:, 1] == es[:-1, 1])
    ta, tb = trs[:-1][same], trs[1:][same]
    At = csr_matrix((np.ones(len(ta) * 2), (np.concatenate([ta, tb]), np.concatenate([tb, ta]))), shape=(len(tri), len(tri)))

    # only vote on big-component zone triangles (small components pinned by their whole-component label)
    small_comp_mask = comp_size[tcomp] < comp_label_max_tris
    vote_mask = (labels >= 0) & (~small_comp_mask)
    for _ in range(4):
        lf = np.where(vote_mask, labels, 0).astype(float)
        mz = vote_mask.astype(float)
        num = np.asarray(At @ lf).ravel()
        den = np.asarray(At @ mz).ravel()
        upd = vote_mask & (den > 0)
        nl = labels.copy()
        nl[upd] = (num[upd] / den[upd] > 0.5).astype(int)
        labels = nl

    # Per-vertex fallback label for unlabeled triangles
    inc_sum = np.bincount(tri.ravel(), weights=np.repeat(np.maximum(labels, 0), 3), minlength=N)
    inc_cnt = np.bincount(tri.ravel(), weights=np.repeat((labels >= 0).astype(float), 3), minlength=N)
    dom_v = np.where(inc_cnt > 0, (inc_sum / np.maximum(1e-9, inc_cnt)) > 0.5, wArm_v > 0.5).astype(np.int64)
    corner_lab = np.where((labels >= 0)[:, None], np.maximum(labels, 0)[:, None], dom_v[tri]).astype(np.int64)

    ckeys = tri.ravel() * 2 + corner_lab.ravel()
    uniq_ck, inv_new = np.unique(ckeys, return_inverse=True)
    inv_new = inv_new.reshape(-1)
    orig_v_new = uniq_ck // 2
    label_new = uniq_ck % 2
    M = len(uniq_ck)
    idx_new = inv_new.astype(np.int64)
    pos_exp, nrm_exp, uv_exp = pos[orig_v_new], nrm[orig_v_new], uv[orig_v_new]

    # Pure arm heat matrices WB_L / WB_R for arm group (smooth natural arm weights)
    z = np.load(os.path.join(rg.SCR, 'boneheat3', 's3_2.npz'))
    WB = {}
    for key_m, list_key, tag in (('WB_L', 'armL_names', '_L'), ('WB_R', 'armR_names', '_R')):
        mat = np.zeros((N, rig.nb), dtype=np.float64)
        for k, nm in enumerate(z[list_key]):
            mat[:, bi[str(nm)]] = z[key_m][:, k]
        rs = mat.sum(1)
        good = np.where(rs > 1e-4)[0]; bad = np.where(rs <= 1e-4)[0]
        if len(bad):
            mat[bad] = mat[cKDTree(pos[good]).query(pos[bad])[1]]
        mat /= np.maximum(1e-12, mat.sum(1, keepdims=True))
        WB[tag] = mat

    # For arm group, keep existing arm weights where vertex already strongly arm-weighted (wArm_v > 0.8 keeps finger proportions? Use WB for uniform smooth, or blend WB with own arm weights)
    W = np.zeros((M, rig.nb), dtype=np.float64)

    dL_e = np.linalg.norm(pos_exp - rig.pos[bi['Hand_L']], axis=1)
    dR_e = np.linalg.norm(pos_exp - rig.pos[bi['Hand_R']], axis=1)
    use_r = dR_e < dL_e
    m_arm = label_new == 1
    # use pure WB heat on arm group (smooth, clean LowerArm/Hand/UpperArm proportions)
    for ms, tag in ((m_arm & ~use_r, '_L'), (m_arm & use_r, '_R')):
        cols_s = [bi['UpperArm' + tag], bi['LowerArm' + tag], bi['Hand' + tag]]
        oa_cols = [bi['UpperArm' + tag], bi['LowerArm' + tag], bi['Hand' + tag]]
        own_sub = Wd_base[orig_v_new[ms]][:, oa_cols]
        own_sub = own_sub / np.maximum(1e-12, own_sub.sum(1, keepdims=True))
        sub = 0.3 * WB[tag][orig_v_new[ms]][:, cols_s] + 0.7 * own_sub
        sub /= np.maximum(1e-12, sub.sum(1, keepdims=True))
        Wsub = np.zeros((int(ms.sum()), rig.nb))
        for kk, cc in enumerate(cols_s):
            Wsub[:, cc] = sub[:, kk]
        W[ms] = Wsub

    # Dark maroon cuff-bow pieces on arm group: shift most Hand weight to same-side LowerArm so bows stay near forearm
    lum_e = lum_v[orig_v_new]
    for mask_s, la_name, hd_name in ((m_arm & ~use_r, 'LowerArm_L', 'Hand_L'), (m_arm & use_r, 'LowerArm_R', 'Hand_R')):
        la_i, hd_i = bi[la_name], bi[hd_name]
        dark_m = mask_s & (lum_e < 138.0)
        mv = W[dark_m, hd_i] * 0.92
        W[dark_m, hd_i] -= mv
        W[dark_m, la_i] += mv

    # Skirt group: base non-arm (non-finger) weights renormalized
    non_arm_no_f = [j2 for j2 in range(rig.nb) if j2 not in set(arm_cols + f_cols)]
    i0 = np.where(~m_arm)[0]
    W[i0] = 0.0
    sub0 = Wd_base[orig_v_new[i0]][:, non_arm_no_f]
    sub0 /= np.maximum(1e-12, sub0.sum(1, keepdims=True))
    W[i0[:, None], np.array(non_arm_no_f)[None, :]] = sub0
    zr = W.sum(1) < 1e-6
    W[zr] = Wd_base[orig_v_new[zr]]

    # Allowed mask for pure group projection during smoothing
    allowed = np.zeros((M, rig.nb))
    allowed[m_arm] = 0.0
    allowed[np.ix_(m_arm, np.array(arm_cols))] = 1.0
    allowed[~m_arm] = 0.0
    na_row = np.zeros((1, rig.nb)); na_row[0, non_arm_no_f] = 1.0
    allowed[~m_arm] = na_row

    tri_exp = idx_new.reshape(-1, 3)
    ee = np.concatenate([tri_exp[:, [0, 1]], tri_exp[:, [1, 2]], tri_exp[:, [2, 0]]], axis=0)
    wp = cKDTree(pos_exp).query_pairs(0.0003, output_type='ndarray')
    if len(wp):
        wp = wp[label_new[wp[:, 0]] == label_new[wp[:, 1]]]
        ee = np.concatenate([ee, wp], axis=0)
    ee = np.unique(np.sort(ee, axis=1), axis=0)
    A = csr_matrix((np.ones(len(ee) * 2), (np.concatenate([ee[:, 0], ee[:, 1]]), np.concatenate([ee[:, 1], ee[:, 0]]))), shape=(M, M))
    deg = np.maximum(1.0, np.asarray(A.sum(axis=1)).ravel())

    W *= allowed
    W /= np.maximum(1e-12, W.sum(1, keepdims=True))
    for _ in range(smooth_iters):
        Wn = 0.5 * W + 0.5 * ((A @ W) / deg[:, None])
        Wn *= allowed
        rs = Wn.sum(1, keepdims=True)
        bad = rs.ravel() < 1e-9
        if bad.any():
            Wn[bad] = W[bad]; rs[bad] = W[bad].sum(1)
        W = Wn / np.maximum(1e-12, rs)

    # Finger weights carved on arm group only (compute on expanded arm group vertices via compute_finger_weights with custom dense?
    # compute_finger_weights uses full rig.bindex finger positions, fine on all M then mask finger cols to arm group only)
    t4 = np.argsort(-W, axis=1)[:, :4].astype(np.uint8)
    w4 = np.take_along_axis(W, t4.astype(int), axis=1)
    w4 /= np.maximum(1e-12, w4.sum(1, keepdims=True))
    Ji_f, Wf_f = compute_finger_weights(2, pos_exp, rig, t4, w4)
    Wf_d = np.zeros((M, rig.nb))
    for k in range(4):
        np.add.at(Wf_d, (np.arange(M), Ji_f[:, k].astype(int)), Wf_f[:, k])
    allowed_f = allowed.copy()
    allowed_f[np.ix_(m_arm, np.array(f_cols))] = 1.0
    Wf_d *= allowed_f
    Wf_d = np.nan_to_num(Wf_d, nan=0.0)
    rs = Wf_d.sum(1)
    bad = rs < 1e-6
    if bad.any():
        Wf_d[bad] = W[bad] * allowed_f[bad]
        rs = Wf_d.sum(1)
        bad2 = rs < 1e-6
        if bad2.any():
            Wf_d[bad2] = W[bad2]
    # Final guard on expanded vertices: Foot/Toe weights far from foot segment must never survive
    Wf_d, _ = remove_far_foot_weights_dense(Wf_d, pos_exp, rig, max_d=0.11)
    Wf_d /= np.maximum(1e-12, Wf_d.sum(1, keepdims=True))
    Ji_out = np.argsort(-Wf_d, axis=1)[:, :4].astype(np.uint8)
    Wf_out = np.take_along_axis(Wf_d, Ji_out.astype(int), axis=1).astype(np.float32)
    Wf_out /= np.maximum(1e-12, Wf_out.sum(1, keepdims=True))
    return (pos_exp.astype(np.float32), nrm_exp.astype(np.float32), uv_exp.astype(np.float32), idx_new), Ji_out, Wf_out, int(M - N)
