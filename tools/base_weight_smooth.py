#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Deterministic base-weight sanitizer for non-Lux Silver Girls (girl1, girl3, girl4, girl5).

Why needed: the immutable Bone Heat base weights on split-UV meshes leave some adjacent 2 mm shoulder
or skirt-bridge vertices with sharp weight discontinuities (e.g. one vertex 50% UpperArm and its
2 mm neighbor 0% UpperArm) and occasional far-limb outlier weights (e.g. Foot weight >0.11 m away
from foot segment). Under Stride's vigorous climb/vault/turn motions these pull long stretched fins.

Method (provably monotone Dirichlet-energy smoothing, NO cross-air bridging):
  1. Weld coincident positions on a 0.05 mm grid: average base weights within each group (so UV-split
     duplicates get identical weights), build strict welded triangle-edge adjacency graph (edges
     between mesh-adjacent vertices only; never connects separate skirt panels across air).
  2. Remove physically outlier Foot weights (distance from vertex to foot/toe segment > 0.11 m).
  3. Apply `iters` convex Jacobi steps of symmetric normalized Laplacian:
       W <- (1 - lam) W + lam (D^-1/2 A D^-1/2) W    (lam = 0.5 -> eigenvalues in [0, 1], contraction)
     followed by non-negative row normalization.

Lux (girl2) is intentionally EXCLUDED: Lux uses `tools/lux_lace_hybrid.py` crease-cut shells and
separate lace/skin weights, and smoothing those hybrid weights would re-mix skirt lace into arms.
"""
import numpy as np
from scipy import sparse


def seg_dist(P, a, b):
    ab = b - a
    L2 = float(np.dot(ab, ab)) + 1e-12
    t = np.clip(((P - a) @ ab) / L2, 0, 1)
    return np.linalg.norm(P - (a + t[:, None] * ab[None]), axis=1)


def dense_from_top4(Ji, Wf, nb):
    Wd = np.zeros((Ji.shape[0], nb), dtype=np.float64)
    for k in range(Ji.shape[1]):
        jj = Ji[:, k].astype(np.int64)
        ok = (jj >= 0) & (jj < nb)
        np.add.at(Wd, (np.where(ok)[0], jj[ok]), Wf[ok, k])
    Wd /= np.maximum(1e-12, Wd.sum(axis=1, keepdims=True))
    return Wd


def top4_from_dense(Wd):
    idx = np.argsort(-Wd, axis=1, kind='stable')[:, :4].astype(np.uint8)
    w = np.take_along_axis(Wd, idx.astype(np.int64), axis=1)
    w /= np.maximum(1e-12, w.sum(axis=1, keepdims=True))
    return idx.astype(np.uint8), w.astype(np.float32)


def smooth_base_weights(Wd, pos, tri, rig, iters=8, lam=0.5):
    nb = rig.nb
    key = np.round(pos / 5e-5).astype(np.int64)
    uniq, inv, counts = np.unique(key, axis=0, return_inverse=True, return_counts=True)
    n_u = len(counts)
    ic = inv.astype(np.int64)
    pos_u = np.stack([np.bincount(ic, weights=pos[:, c], minlength=n_u) / counts for c in range(3)], axis=1)
    Wu = np.zeros((n_u, nb), dtype=np.float64)
    for bc in range(nb):
        Wu[:, bc] = np.bincount(ic, weights=Wd[:, bc], minlength=n_u) / counts

    # Surgical cleanup of physically outlier foot weights (>0.11m from foot/toe segment)
    bi = rig.bindex
    n_removed = 0
    for fn in ('Foot_L', 'Foot_R', 'Toe_L', 'Toe_R'):
        if fn in bi:
            fb = bi[fn]
            ds = seg_dist(pos_u, rig.pos[fb], rig.bones[fb]['tail'])
            bad = (ds > 0.11) & (Wu[:, fb] > 0)
            n_removed += int(bad.sum())
            Wu[bad, fb] = 0.0
    Wu = np.maximum(0.0, Wu)
    Wu /= np.maximum(1e-12, Wu.sum(1, keepdims=True))

    tri_u = inv[tri]
    e = np.vstack([tri_u[:, [0, 1]], tri_u[:, [1, 2]], tri_u[:, [2, 0]]])
    e = e[e[:, 0] != e[:, 1]]
    rows = np.concatenate([e[:, 0], e[:, 1]])
    cols = np.concatenate([e[:, 1], e[:, 0]])
    A = sparse.coo_matrix((np.ones(len(rows)), (rows, cols)), shape=(n_u, n_u)).tocsr()
    A.data[:] = 1.0
    deg = np.asarray(A.sum(axis=1)).ravel()
    deg[deg < 1e-9] = 1.0
    Dinv_half = sparse.diags(1.0 / np.sqrt(deg))
    An = Dinv_half @ A @ Dinv_half
    M = (1.0 - lam) * sparse.eye(n_u) + lam * An
    for _ in range(iters):
        Wu = M @ Wu
    Wu = np.maximum(0.0, Wu)
    Wu /= np.maximum(1e-12, Wu.sum(1, keepdims=True))
    return Wu[inv], n_removed


def remove_far_foot_weights_dense(Wd, pos, rig, max_d=0.11):
    """Remove physically impossible Foot/Toe weights farther than max_d from foot segment.

    Pure outlier projection: zeroes those bone columns and renormalizes remaining weights in row;
    no smoothing or cross-group mixing. Rows that would lose all mass keep their original weights.
    """
    W = np.array(Wd, dtype=np.float64, copy=True)
    orig_sum = W.sum(axis=1, keepdims=True)
    orig = W / np.maximum(1e-12, orig_sum)
    bi = rig.bindex
    n_changed = 0
    for fn in ('Foot_L', 'Foot_R', 'Toe_L', 'Toe_R'):
        if fn in bi:
            fb = bi[fn]
            ds = seg_dist(pos, rig.pos[fb], rig.bones[fb]['tail'])
            bad = (ds > max_d) & (W[:, fb] > 0)
            n_changed += int(bad.sum())
            W[bad, fb] = 0.0
    W = np.maximum(0.0, W)
    rs = W.sum(axis=1, keepdims=True)
    bad0 = rs.ravel() < 1e-8
    if bad0.any():
        W[bad0] = orig[bad0]
    else:
        W /= rs
    return W, n_changed
