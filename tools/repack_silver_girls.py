#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Repack Silver Girls rigged GLBs into assets/silver-girls/ from canonical weights
(assets/silver-girls/weights/girl*-weights.npz). Girl2 (Lux) additionally runs the
crease/hybrid lace skin repair on top of the pre-finger base weights and packs with
split seam vertices; other 4 girls use canonical (N,4) weights unchanged."""
import os
import sys
import time
import shutil
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import rig_girls as rg

OUT_DIR = os.path.join(rg.ROOT, 'assets', 'silver-girls')


def main():
    only = [int(a) for a in sys.argv[1:] if a.isdigit()]
    gids = only or [1, 2, 3, 4, 5]
    for gid in gids:
        t0 = time.time()
        dest = os.path.join(OUT_DIR, f'girl{gid}.glb')
        tmp = dest + '.packtmp'
        if gid == 2:
            from lux_lace_hybrid import build_hybrid_lux_weights
            src = os.path.join(rg.SCR, 'static-glb-backup', 'girl2.glb')
            j, b = rg.read_glb(src)
            prim = j['meshes'][0]['primitives'][0]
            pos = rg.read_accessor(j, b, prim['attributes']['POSITION']).astype(np.float64)
            nrm = rg.read_accessor(j, b, prim['attributes']['NORMAL']).astype(np.float64)
            uv = rg.read_accessor(j, b, prim['attributes']['TEXCOORD_0']).astype(np.float64)
            tri = rg.read_accessor(j, b, prim['indices']).astype(np.int64).reshape(-1, 3)
            wz_base = np.load(os.path.join(rg.ROOT, 'tools', 'skin_base_weights', 'girl2-weights.npz'))
            rig = rg.RigDef(rg.CHAR_CFG[2])
            Wd_pre = np.zeros((len(pos), rig.nb), dtype=np.float64)
            for k in range(4):
                np.add.at(Wd_pre, (np.arange(len(pos)), wz_base['Ji'][:, k].astype(int)), wz_base['Wf'][:, k])
            em, Ji, Wf, added = build_hybrid_lux_weights(
                rig, pos, nrm, uv, tri, j, b, Wd_pre,
                comp_label_max_tris=18000, small_warm_thr=0.42, big_f_thr=0.35, smooth_iters=28)
            rg.build_rigged_glb(gid, tmp, external_weights=(Ji, Wf), expanded_mesh=em)
            print(f'[girl2] hybrid lace skin packed (added seam verts={added})', flush=True)
        else:
            rg.build_rigged_glb(gid, tmp)  # loads canonical weights automatically
        shutil.move(tmp, dest)
        print(f'[girl{gid}] packed -> {dest} ({os.path.getsize(dest)/1024/1024:.2f}MB, {time.time()-t0:.1f}s)', flush=True)


if __name__ == '__main__':
    main()
