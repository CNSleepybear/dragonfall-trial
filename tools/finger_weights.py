#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Welded-position-consistent, strip-exclusive 3-bone (or legacy 2-bone) finger skin weights.

Root causes fixed vs the old Gaussian cross-finger weights:
  1. Seam tearing on split UV/normal vertices: identical 3D positions used to carry different
     base weights Wd and wH_old-dependent blend factors, so they got different bone weights and
     ripped apart into pointy shards. Here ALL weights are computed on welded position groups
     (0.05 mm grid, group-averaged base weights) and expanded back, with stable top-4 sorting,
     guaranteeing bit-identical (Ji, Wf) for coincident vertices.
  2. Cross-finger Gaussian bleed (s_lat=5.5 mm) gave adjacent fingers 10-50% of fn1/fn2 on finger
     walls and webs, fusing fingers when spreading (V-sign) and stretching web triangles into
     spikes. Here each vertex has a single owner finger (nearest centerline). Distal joints
     fn1/fn2 are NEVER shared across fingers; only a narrow proximal web band (distance to the
     2nd-nearest finger axis within 3.5 mm AND proximal to the PIP joint) blends owner with
     neighbor profiles, which there are pure Hand/fn0 anyway.
  3. Pure axial profile per finger over {Hand, fn0, fn1, fn2} along centerline arc length s:
     MCP ramp E(s) (Hand -> chain around the knuckle, proximal to the MCP pivot) and exact
     telescoping smoothstep partition across joints (PIP at L0, DIP at L0+L1), all C-infinity
     smooth with sum == 1.

Self-test prints seam L1 spread, distal cross-finger leak counts, and LBS edge elongation.
"""
import os
import numpy as np
import rig_girls as rg

F_NAMES = ('Thumb', 'Index', 'Middle', 'Ring', 'Pinky')


def smoothstep_np(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0 + 1e-12), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def polyline_sd(P, pts):
    """Arc-length s from pts[0], min Euclidean distance d, total length, and segment lengths list."""
    N = len(P)
    best_d2 = np.full(N, np.inf)
    best_s = np.zeros(N)
    segs = []
    total = 0.0
    for k in range(len(pts) - 1):
        a, b = np.asarray(pts[k], float), np.asarray(pts[k + 1], float)
        L = float(np.linalg.norm(b - a))
        segs.append((a, b, L, total))
        total += L
    for a, b, L, s0 in segs:
        ab = b - a
        L2 = float(np.dot(ab, ab)) + 1e-12
        t = np.clip(((P - a) @ ab) / L2, 0.0, 1.0)
        proj = a[None, :] + t[:, None] * ab[None, :]
        d2 = np.sum((P - proj) ** 2, axis=1)
        m = d2 < best_d2
        best_d2[m] = d2[m]
        best_s[m] = s0 + t[m] * L
    return best_s, np.sqrt(best_d2), total, [sg[2] for sg in segs]


def axial_profile(s, seg_lens, fn_is_thumb=False):
    """Return (n, 1+n_bones) weights over [Hand, fn0, ..., fn_{n-1}] summing to 1."""
    n_b = len(seg_lens)
    L0 = seg_lens[0]
    if fn_is_thumb:
        lo, hi = -0.55 * L0, 0.25 * L0
    else:
        lo, hi = -0.52 * L0, 0.24 * L0
    E = smoothstep_np(lo, hi, s)

    Bs = []
    cum = 0.0
    for j in range(1, n_b):
        cum += seg_lens[j - 1]
        L_adj = min(seg_lens[j - 1], seg_lens[j])
        wj = min(0.0042, max(0.0016, 0.30 * L_adj))
        Bs.append(smoothstep_np(cum - wj, cum + wj, s))

    f_parts = []
    prod_B = np.ones_like(s)
    for i in range(n_b - 1):
        if i == 0:
            f_parts.append(1.0 - Bs[0])
        else:
            f_parts.append(prod_B * (1.0 - Bs[i]))
        prod_B = prod_B * Bs[i]
    if n_b > 0:
        f_parts.append(prod_B)

    cols = [1.0 - E] + [E * fp for fp in f_parts]
    return np.stack(cols, axis=1)


def compute_finger_weights(gid, pos, rig, Ji_old, Wf_old, s_lat=None, mcp_lo=None, mcp_hi=None):
    n_v = len(pos)
    nb = rig.nb
    Wd_raw = np.zeros((n_v, nb), dtype=np.float64)
    for k in range(Ji_old.shape[1]):
        ji_k = Ji_old[:, k].astype(np.int64)
        valid = (ji_k >= 0) & (ji_k < nb)
        rows = np.where(valid)[0]
        np.add.at(Wd_raw, (rows, ji_k[valid]), Wf_old[valid, k].astype(np.float64))
    Wd_raw /= np.maximum(1e-12, Wd_raw.sum(axis=1, keepdims=True))

    # Weld coincident positions (0.05 mm grid) so all coincident vertices share identical weights.
    key = np.round(pos / 5e-5).astype(np.int64)
    _, inv, counts = np.unique(key, axis=0, return_inverse=True, return_counts=True)
    n_u = len(counts)
    inv_c = inv.astype(np.int64)
    pos_u = np.zeros((n_u, 3), dtype=np.float64)
    for c in range(3):
        pos_u[:, c] = np.bincount(inv_c, weights=pos[:, c], minlength=n_u) / counts
    Wd = np.zeros((n_u, nb), dtype=np.float64)
    for bcol in range(nb):
        Wd[:, bcol] = np.bincount(inv_c, weights=Wd_raw[:, bcol], minlength=n_u) / counts
    Wd /= np.maximum(1e-12, Wd.sum(axis=1, keepdims=True))
    Wg = Wd.copy()

    for sfx in ('_L', '_R'):
        hb = rig.bindex.get('Hand' + sfx)
        if hb is None:
            continue
        wH_old = Wd[:, hb]
        finger_data = []
        for fn in F_NAMES:
            bones = []
            k = 0
            while rig.bindex.get(f'{fn}{k}{sfx}') is not None:
                bones.append(rig.bindex[f'{fn}{k}{sfx}'])
                k += 1
            if len(bones) < 2:
                continue
            pts = [np.asarray(rig.pos[b], float) for b in bones] + [np.asarray(rig.bones[bones[-1]]['tail'], float)]
            s, d, _, seg_lens = polyline_sd(pos_u, pts)
            prof = axial_profile(s, seg_lens, fn_is_thumb=(fn == 'Thumb'))  # (n_u, 1+n_b)
            cols = [hb] + bones
            finger_data.append((fn, s, d, seg_lens, prof, cols))

        if not finger_data:
            continue
        D = np.stack([fd[2] for fd in finger_data], axis=1)  # (n_u, n_f)
        order = np.argsort(D, axis=1)
        o1 = order[:, 0]
        o2 = order[:, 1]
        d1 = np.take_along_axis(D, o1[:, None], axis=1)[:, 0]
        d2 = np.take_along_axis(D, o2[:, None], axis=1)[:, 0]

        # Owner strip profile
        n_f = len(finger_data)
        prof_dim = finger_data[0][4].shape[1]
        prof_o1 = np.zeros((n_u, prof_dim), dtype=np.float64)
        cols_per_f = [fd[5] for fd in finger_data]
        # build full dense finger-chain matrix directly to avoid column-mismatch gather issues
        W_own = np.zeros_like(Wg)
        W_nb = np.zeros_like(Wg)
        for fi in range(n_f):
            cols = finger_data[fi][5]
            prof = finger_data[fi][4]
            m1 = (o1 == fi).astype(np.float64)
            m2 = (o2 == fi).astype(np.float64)
            for col_b, pr in zip(cols, prof.T):
                W_own[:, col_b] += m1 * pr
                W_nb[:, col_b] += m2 * pr

        # Web-only neighbor blend: only when nearly equidistant to owner & neighbor axis AND proximal to PIP
        diff = d2 - d1
        w_2nd = 0.5 * (1.0 - smoothstep_np(0.0012, 0.0036, diff))
        L0_own = np.zeros(n_u)
        s_own = np.zeros(n_u)
        for fi in range(n_f):
            sel = (o1 == fi)
            L0_own[sel] = finger_data[fi][3][0]
            s_own[sel] = finger_data[fi][1][sel]
        prox_gate = 1.0 - smoothstep_np(0.45 * L0_own, 0.95 * L0_own, s_own)
        w_2nd = w_2nd * prox_gate
        w_own = 1.0 - w_2nd
        Wl = w_own[:, None] * W_own + w_2nd[:, None] * W_nb

        # Spatial + base-Hand gate: full strength on finger skin (d1 <= 8mm), smooth fade into hand back by 16mm
        a_d = 1.0 - smoothstep_np(0.0085, 0.0165, d1)
        a_w = smoothstep_np(0.30, 0.70, wH_old)
        alpha = (a_d * a_w)[:, None]
        # Accumulate onto current Wg (NOT base Wd!) so second hand pass never wipes first hand's finger weights.
        Wg = (1.0 - alpha) * Wg + alpha * Wl

    Wg = np.maximum(0.0, Wg)
    Wg /= np.maximum(1e-12, Wg.sum(axis=1, keepdims=True))
    Wg[Wg < 0.008] = 0.0
    Wg /= np.maximum(1e-12, Wg.sum(axis=1, keepdims=True))

    W_full = Wg[inv_c]
    top_idx = np.argsort(-W_full, axis=1, kind='stable')[:, :4].astype(np.uint8)
    top_w = np.take_along_axis(W_full, top_idx.astype(np.int64), axis=1)
    top_w /= np.maximum(1e-12, top_w.sum(axis=1, keepdims=True))
    return top_idx.astype(np.uint8), top_w.astype(np.float32)


if __name__ == '__main__':
    for gid in range(1, 6):
        base = np.load(f'tools/skin_base_weights/girl{gid}-weights.npz')
        j, b = rg.read_glb(rg.SCR + f'/static-glb-backup/girl{gid}.glb')
        prim = j['meshes'][0]['primitives'][0]
        pos = rg.read_accessor(j, b, prim['attributes']['POSITION']).astype(np.float64)
        tri = rg.read_accessor(j, b, prim['indices']).astype(np.int64).reshape(-1, 3)
        rig = rg.RigDef(rg.CHAR_CFG[gid])
        Ji, Wf = compute_finger_weights(gid, pos, rig, base['Ji'], base['Wf'])
        Wd = np.zeros((len(pos), rig.nb))
        for k in range(4):
            np.add.at(Wd, (np.arange(len(pos)), Ji[:, k].astype(int)), Wf[:, k])

        # 1. Seam consistency check: coincident positions must have identical weight vectors
        key = np.round(pos / 5e-5).astype(np.int64)
        uniq, inv = np.unique(key, axis=0, return_inverse=True)
        # check via sorting rows by key and comparing within groups: compute max deviation from group mean
        n_u = len(uniq)
        Wmean = np.zeros((n_u, rig.nb))
        cnt = np.bincount(inv, minlength=n_u).astype(float)
        for bc in range(rig.nb):
            Wmean[:, bc] = np.bincount(inv, weights=Wd[:, bc], minlength=n_u) / cnt
        seam_max_l1 = float(np.abs(Wd - Wmean[inv]).sum(axis=1).max())

        # 2. Cross-finger leak check: vertices dominated by finger A must not carry other fingers' distal bones fn1/fn2
        cross_distal_viol = 0
        for sfx in ('_L', '_R'):
            f_owner_w = {}
            for fn in F_NAMES:
                cols = [rig.bindex[f'{fn}{k}{sfx}'] for k in (0, 1, 2) if rig.bindex.get(f'{fn}{k}{sfx}') is not None]
                f_owner_w[fn] = (Wd[:, cols].sum(1), cols)
            for fn, (wtot, _) in f_owner_w.items():
                owner_mask = wtot > 0.55
                other_distal = [rig.bindex[f'{of}{k}{sfx}'] for of in F_NAMES if of != fn for k in (1, 2) if rig.bindex.get(f'{of}{k}{sfx}') is not None]
                leak = (Wd[owner_mask][:, other_distal].sum(axis=1) > 0.02).sum()
                cross_distal_viol += int(leak)

        # 3. LBS deformation on finger-skin edges across clips
        fcols_all = [rig.bindex[f'{fn}{k}{sfx}'] for sfx in ('_L', '_R') for fn in F_NAMES for k in (0, 1, 2) if rig.bindex.get(f'{fn}{k}{sfx}') is not None]
        wF_tri = (Wd[:, fcols_all].sum(1)[tri] > 0.25).all(axis=1)
        ee = np.unique(np.sort(np.concatenate([tri[wF_tri][:, [0, 1]], tri[wF_tri][:, [1, 2]], tri[wF_tri][:, [2, 0]]], axis=0), axis=1), axis=0)
        e0 = np.linalg.norm(pos[ee[:, 0]] - pos[ee[:, 1]], axis=1)
        p995_list, max_list, frac18_list = [], [], []
        for cn, ph in (('peace', 0.12), ('peace', 0.5), ('run', 0.25), ('wave', 0.3), ('idle', 0.4)):
            spec = rg.clip_spec(rig, cn, ph)
            lq = np.tile(rg.qid(), (rig.nb, 1))
            for bn, qv in spec['local_q'].items():
                if bn in rig.bindex:
                    lq[rig.bindex[bn]] = qv
            wt, wq = rig.fk(lq)
            M = np.zeros((rig.nb, 4, 4))
            for bb in range(rig.nb):
                r1 = rg.qrot(wq[bb], np.array([1.0, 0, 0])); r2 = rg.qrot(wq[bb], np.array([0, 1.0, 0])); r3 = rg.qrot(wq[bb], np.array([0, 0, 1.0]))
                Rm = np.stack([r1, r2, r3], axis=1)
                M[bb, :3, :3] = Rm
                M[bb, :3, 3] = wt[bb] - Rm @ rig.pos[bb]
            P = np.zeros_like(pos)
            for k in range(4):
                Ph = np.einsum('nij,nj->ni', M[Ji[:, k].astype(int)], np.hstack([pos, np.ones((len(pos), 1))]))
                P += Wf[:, k][:, None] * Ph[:, :3]
            e1 = np.linalg.norm(P[ee[:, 0]] - P[ee[:, 1]], axis=1)
            de = np.abs(e1 - e0) * 1000.0
            p995_list.append(float(np.percentile(de, 99.5)))
            max_list.append(float(de.max()))
            frac18_list.append(float(np.mean(e1 / np.maximum(1e-4, e0) > 1.8)) * 100.0)

        # 4. Per-finger mass check: BOTH hands' every finger must receive real weight mass (no wiped side!)
        mass_L = [round(float(Wd[:, [rig.bindex[f'{fn}{k}_L'] for k in (0, 1, 2)]].sum()), 2) for fn in F_NAMES]
        mass_R = [round(float(Wd[:, [rig.bindex[f'{fn}{k}_R'] for k in (0, 1, 2)]].sum()), 2) for fn in F_NAMES]
        assert min(mass_L + mass_R) > 3.0, f'wiped finger mass g{gid} L={mass_L} R={mass_R}'

        print(f'girl{gid}: seam_L1_max={seam_max_l1:.2e} | distal cross-finger leaks={cross_distal_viol} | '
              f'mass L={mass_L} R={mass_R} | finger-edge dL p99.5={max(p995_list):.2f}mm max={max(max_list):.2f}mm nb={rig.nb}')
        assert seam_max_l1 < 1e-5, f'seam inconsistency {seam_max_l1}'
        assert cross_distal_viol == 0, f'cross distal leaks {cross_distal_viol}'
