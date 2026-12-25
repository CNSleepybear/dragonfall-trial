#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Deterministically build canonical weights from immutable pre-finger base weights
(tools/skin_base_weights/girl*-weights.npz) + smooth single-finger-exclusive finger weights.
Note: Lux (girl2) official GLB repack additionally runs lux_lace_hybrid on the pre-finger
base weights (which internally applies finger weights on the arm group only)."""
import os
import sys
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import rig_girls as rg
from finger_weights import compute_finger_weights

ROOT = rg.ROOT


def top4_from_dense(Wd):
    top_idx = np.argsort(-Wd, axis=1)[:, :4].astype(np.uint8)
    top_w = np.take_along_axis(Wd, top_idx.astype(np.int64), axis=1)
    top_w /= np.maximum(1e-12, top_w.sum(axis=1, keepdims=True))
    return top_idx.astype(np.uint8), top_w.astype(np.float32)


def main():
    for gid in range(1, 6):
        base_p = os.path.join(ROOT, 'tools', 'skin_base_weights', f'girl{gid}-weights.npz')
        wz = np.load(base_p)
        Ji_b, Wf_b = wz['Ji'], wz['Wf']
        j, b = rg.read_glb(os.path.join(rg.SCR, 'static-glb-backup', f'girl{gid}.glb'))
        pos = rg.read_accessor(j, b, j['meshes'][0]['primitives'][0]['attributes']['POSITION']).astype(np.float64)
        tri = rg.read_accessor(j, b, j['meshes'][0]['primitives'][0]['indices']).astype(np.int64).reshape(-1, 3)
        rig = rg.RigDef(rg.CHAR_CFG[gid])
        # Non-Lux base smoothing: welded-position seam unification + symmetric normalized Laplacian (girls 1/3/4/5).
        # Lux (girl2) keeps her specialized lux_lace_hybrid base untouched.
        if gid != 2:
            from base_weight_smooth import dense_from_top4, smooth_base_weights, top4_from_dense
            Wd_b = dense_from_top4(Ji_b, Wf_b, rig.nb)
            Wd_s, _ = smooth_base_weights(Wd_b, pos, tri, rig, iters=8, lam=0.5)
            Ji_b, Wf_b = top4_from_dense(Wd_s)
        # finger weights
        Ji_f, Wf_f = compute_finger_weights(gid, pos, rig, Ji_b, Wf_b)
        Wd = np.zeros((len(pos), rig.nb), dtype=np.float64)
        for k in range(4):
            np.add.at(Wd, (np.arange(len(pos)), Ji_f[:, k].astype(np.int64)), Wf_f[:, k].astype(np.float64))
        Ji, Wf = top4_from_dense(Wd)
        assert np.all(np.abs(Wf.sum(axis=1) - 1.0) < 1e-4)
        out_p = os.path.join(ROOT, 'assets', 'silver-girls', 'weights', f'girl{gid}-weights.npz')
        np.savez_compressed(out_p, Ji=Ji, Wf=Wf)
        print(f'[girl{gid}] canonical written: nb={rig.nb}, maxJi={int(Ji.max())}, Wsum_err={float(np.max(np.abs(Wf.sum(1)-1))):.2e}')


if __name__ == '__main__':
    main()
