#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Retarget Ajian Motion (MIT) full-body tracks onto the five Silver Girls' GLBs.

Source: tools/ajian_data/curated_tracks.json (10 project/MIT tracks + 1 custom scene track)
and tools/ajian_data/rig_schema.json (MIT 51-joint interchange schema).
Output: appends 11 `aj_*` clips to assets/silver-girls/girl1~5.glb while keeping all existing
41 original/Stride + 9 cb_ battle clips untouched (idempotent from pre_ajian backup).

Method:
- Vectorized Ajian unpack to source world positions p and world rotation matrices D.
- Torso/Neck/Head/Hand/Foot: world rotation delta from rest mapped onto girl bones
  (q_local = qinv(Q_parent_world) * q_world_desired) in one topological FK pass.
- Legs: source knee bend plane + world ankle target positions scaled by body ratio,
  analytic 2-bone knee IK + hip vertical ceiling for reachability (feet stay on ground).
- Arms: dual segment direction alignment (upper & forearm) from source world joint positions.
- Custom blade-direction aim on Hand_R for `aj_sword_salute` (reuses exact weapon local axis).

Usage: python tools/ajian_retarget.py [gid ...]
"""
import os
import sys
import json
import math
import shutil
import struct
import numpy as np
from scipy.spatial.transform import Rotation as R

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..'))
sys.path.insert(0, HERE)
import rig_girls as rg
import finger_pose

OUT_DIR = os.path.join(ROOT, 'assets', 'silver-girls')
RAW_BAK_DIR = os.path.join(OUT_DIR, 'raw', 'pre_ajian')
DATA_DIR = os.path.join(HERE, 'ajian_data')
BATTLE_DATA = os.path.join(HERE, 'battle_data', 'weapon_local_axes.json')

SCHEMA = json.load(open(os.path.join(DATA_DIR, 'rig_schema.json'), encoding='utf-8'))
TRACKS = json.load(open(os.path.join(DATA_DIR, 'curated_tracks.json'), encoding='utf-8'))['clips']
WEAPON_AXES = json.load(open(BATTLE_DATA, encoding='utf-8'))


def qid():
    return np.array([0.0, 0.0, 0.0, 1.0], dtype=np.float64)


def qnorm(q):
    n = np.linalg.norm(q)
    return q / n if n > 1e-12 else qid()


def qmul(a, b):
    ax, ay, az, aw = a
    bx, by, bz, bw = b
    return np.array([
        aw * bx + ax * bw + ay * bz - az * by,
        aw * by - ax * bz + ay * bw + az * bx,
        aw * bz + ax * by - ay * bx + az * bw,
        aw * bw - ax * bx - ay * by - az * bz
    ], dtype=np.float64)


def qinv(q):
    return np.array([-q[0], -q[1], -q[2], q[3]], dtype=np.float64)


def qrot(q, v):
    u = q[:3]
    s = q[3]
    return 2.0 * np.dot(u, v) * u + (s * s - np.dot(u, u)) * v + 2.0 * s * np.cross(u, v)


def qfromvecs(a, b):
    a = np.asarray(a, dtype=np.float64) / max(1e-12, np.linalg.norm(a))
    b = np.asarray(b, dtype=np.float64) / max(1e-12, np.linalg.norm(b))
    d = float(np.dot(a, b))
    if d > 1.0 - 1e-10:
        return qid()
    if d < -1.0 + 1e-7:
        up = np.array([1.0, 0.0, 0.0]) if abs(a[0]) < 0.9 else np.array([0.0, 1.0, 0.0])
        ax = np.cross(a, up)
        ax = ax / np.linalg.norm(ax)
        return np.array([ax[0], ax[1], ax[2], 0.0], dtype=np.float64)
    ax = np.cross(a, b)
    q = np.array([ax[0], ax[1], ax[2], 1.0 + d], dtype=np.float64)
    return qnorm(q)


def qlerp(a, b, t):
    if np.dot(a, b) < 0:
        b = -b
    return qnorm(a + t * (b - a))


def qmat(m):
    return qnorm(R.from_matrix(np.asarray(m, dtype=np.float64)).as_quat())


# ---------- Ajian vectorized unpack ----------
IDS = SCHEMA['ids']
PAR = {int(k): v for k, v in SCHEMA['parent'].items()}
T_SRC = {int(k): np.array(v, dtype=np.float64) for k, v in SCHEMA['T'].items()}
B_MAT = {k: R.from_quat(np.array(SCHEMA['B_quat'][str(k)])).as_matrix() for k in IDS}
B_MAT[0] = np.eye(3)
BT_MAT = {k: B_MAT[k].T for k in IDS}


def unpack_ajian(hips_xyz, local_q_rows):
    """hips_xyz: (N,3); local_q_rows: (N, 204) xyzw quats in IDS order."""
    n = len(hips_xyz)
    Q = R.from_quat(local_q_rows.reshape(n, 51, 4)).as_matrix().reshape(n, 51, 3, 3)
    D = {0: np.broadcast_to(np.eye(3), (n, 3, 3)).copy()}
    P = {0: np.zeros((n, 3))}
    for idx, k in enumerate(IDS):
        h = PAR[k]
        # rig.py: D[k]=D[h]@B[h]@Q[:,j]@tr(B[k]); p[k]=p[h]+mv(D[h],T[k]-T[h])
        D[k] = D[h] @ B_MAT[h] @ Q[:, idx] @ BT_MAT[k]
        if k != 1:
            P[k] = P[h] + (D[h] @ (T_SRC[k] - T_SRC[h])[None, :, None])[..., 0]
        else:
            P[k] = hips_xyz
    return P, D


# Precompute source rest world D (identity local rotations) for delta computation
_REST_P, _D_REST = unpack_ajian(np.zeros((1, 3)), np.tile(np.array([0, 0, 0, 1.0]), (1, 51)).reshape(1, 204))
D_REST_WORLD = {k: _D_REST[k][0] for k in IDS}


# ---------- GLB helpers ----------
def read_glb(path):
    raw = open(path, 'rb').read()
    jlen = struct.unpack_from('<I', raw, 12)[0]
    j = json.loads(raw[20:20 + jlen].decode('utf-8'))
    off = 20 + jlen
    blen = struct.unpack_from('<I', raw, off)[0]
    return j, raw[off + 8:off + 8 + blen]


def write_appended_glb(j, b, clips_out):
    assert not any(a['name'].startswith('aj_') for a in j['animations'])
    b_bytes = bytearray(b)
    while len(b_bytes) % 4 != 0:
        b_bytes.append(0)
    bvs = list(j['bufferViews'])
    accs = list(j['accessors'])
    anims = list(j['animations'])

    def add_bv(raw):
        while len(b_bytes) % 4 != 0:
            b_bytes.append(0)
        off = len(b_bytes)
        b_bytes.extend(raw)
        bvs.append({'buffer': 0, 'byteOffset': off, 'byteLength': len(raw)})
        return len(bvs) - 1

    def add_acc(bvi, ct, cnt, at, mn=None, mx=None):
        a = {'bufferView': bvi, 'componentType': ct, 'count': cnt, 'type': at}
        if mn is not None:
            a['min'] = mn
            a['max'] = mx
        accs.append(a)
        return len(accs) - 1

    for c in clips_out:
        t_arr = c['times'].astype('<f4')
        in_acc = add_acc(add_bv(t_arr.tobytes()), 5126, len(t_arr), 'SCALAR', [0.0], [round(c['duration'], 6)])
        samplers, channels = [], []
        for node in c['track_nodes']:
            qarr = c['track_store'][node].astype('<f4')
            oa = add_acc(add_bv(qarr.tobytes()), 5126, len(qarr), 'VEC4')
            samplers.append({'input': in_acc, 'output': oa, 'interpolation': 'LINEAR'})
            channels.append({'sampler': len(samplers) - 1, 'target': {'node': node, 'path': 'rotation'}})
        h_arr = c['hips_arr'].astype('<f4')
        ha = add_acc(add_bv(h_arr.tobytes()), 5126, len(h_arr), 'VEC3')
        samplers.append({'input': in_acc, 'output': ha, 'interpolation': 'LINEAR'})
        channels.append({'sampler': len(samplers) - 1, 'target': {'node': c['hips_node'], 'path': 'translation'}})
        anims.append({
            'name': c['name'], 'samplers': samplers, 'channels': channels,
            'extras': {'label': c['label'], 'loop': bool(c['loop']), 'note': c['note'], 'source': c['source']},
        })
    j['bufferViews'] = bvs
    j['accessors'] = accs
    j['animations'] = anims
    j['buffers'][0]['byteLength'] = len(b_bytes)
    jb = json.dumps(j, separators=(',', ':'), ensure_ascii=False).encode('utf-8')
    while len(jb) % 4 != 0:
        jb += b' '
    hdr = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(jb) + 8 + len(b_bytes))
    return hdr + struct.pack('<II', len(jb), 0x4E4F534A) + jb + struct.pack('<II', len(b_bytes), 0x004E4942) + bytes(b_bytes)


def resample_track(track, fps=30):
    arr = np.asarray(track['poses'], dtype=np.float64)
    dur = float(track['duration'])
    n_src = len(arr)
    n_int = max(8, int(round(dur * fps)))
    n_fr = n_int + 1
    times = np.linspace(0.0, dur, n_fr)
    src_t = np.linspace(0.0, dur, n_src)
    # Fix quat sign continuity in source before interpolation
    Q = arr[:, 3:].reshape(n_src, 51, 4).copy()
    for k in range(1, n_src):
        flip = (np.sum(Q[k] * Q[k - 1], axis=1) < 0)
        Q[k][flip] *= -1
    hips = np.column_stack([np.interp(times, src_t, arr[:, c]) for c in range(3)])
    lq = np.zeros((n_fr, 51, 4))
    for j in range(51):
        for c in range(4):
            lq[:, j, c] = np.interp(times, src_t, Q[:, j, c])
        lq[:, j, :] /= np.linalg.norm(lq[:, j, :], axis=1)[:, None]
    # Hemisphere fix along target frames
    for k in range(1, n_fr):
        flip = np.sum(lq[k] * lq[k - 1], axis=1) < 0
        lq[k][flip] *= -1
    return times.astype(np.float32), hips, lq.reshape(n_fr, 204), dur


def solve_knee(H, F, pole_dir, a, b):
    v = F - H
    L = np.linalg.norm(v)
    maxR = (a + b) * 0.995
    minR = abs(a - b) + 0.002
    Lc = max(minR, min(maxR, L))
    d = v / max(1e-9, L)
    u = pole_dir - np.dot(pole_dir, d) * d
    if np.linalg.norm(u) < 1e-6:
        u = np.cross(d, np.array([0.0, 0.0, 1.0]))
    u /= max(1e-9, np.linalg.norm(u))
    dy = (a * a - b * b + Lc * Lc) / (2 * Lc)
    h = math.sqrt(max(0.0, a * a - dy * dy))
    K = H + dy * d + h * u
    return K, L - Lc


def retarget_girl(gid):
    cur_path = os.path.join(OUT_DIR, f'girl{gid}.glb')
    bak_path = os.path.join(RAW_BAK_DIR, f'girl{gid}.glb')
    os.makedirs(RAW_BAK_DIR, exist_ok=True)
    if not os.path.exists(bak_path):
        cj, _ = read_glb(cur_path)
        assert not any(a['name'].startswith('aj_') for a in cj['animations']), f'girl{gid} dirty before first ajian backup'
        shutil.copyfile(cur_path, bak_path)
    j, b = read_glb(bak_path)
    nodes = j['nodes']
    names = [n.get('name', f'n{i}') for i, n in enumerate(nodes)]
    ni = {nm: i for i, nm in enumerate(names)}
    parent = {}
    order = []
    roots = j['scenes'][j.get('scene', 0)]['nodes']
    stack = list(reversed(roots))
    while stack:
        u = stack.pop()
        order.append(u)
        for c in nodes[u].get('children', []):
            parent[c] = u
            stack.append(c)
    for i in range(len(nodes)):
        parent.setdefault(i, None)

    rest_t = [np.array(n.get('translation', [0, 0, 0]), dtype=np.float64) for n in nodes]
    rest_lq = [np.array(n.get('rotation', [0, 0, 0, 1]), dtype=np.float64) for n in nodes]

    # Compute girl rest world positions/quats for joint origins
    gw_p = {}
    gw_q = {}
    for idx in order:
        p = parent[idx]
        lq = rest_lq[idx]
        if p is None:
            gw_p[idx] = rest_t[idx].copy()
            gw_q[idx] = qnorm(lq)
        else:
            gw_q[idx] = qnorm(qmul(gw_q[p], lq))
            gw_p[idx] = gw_p[p] + qrot(gw_q[p], rest_t[idx])

    hips_node = ni['Hips']
    girl_hips_rest_world = gw_p[hips_node]
    src_hips_rest_y = T_SRC[1][1]
    s_pos = girl_hips_rest_world[1] / src_hips_rest_y  # GLB units per source metre

    # Verify spatial-side mapping (-X side vs +X side)
    # Girl _R is on -X (checked), assert explicitly and map Ajian negative-X joints to girl _R
    assert gw_p[ni['UpperArm_R']][0] < 0 and gw_p[ni['UpperLeg_R']][0] < 0, 'girl R must be on -X'
    assert gw_p[ni['UpperArm_L']][0] > 0 and gw_p[ni['UpperLeg_L']][0] > 0, 'girl L must be on +X'
    SIDE_MAP = {
        '_R': {'uA': 7, 'lA': 8, 'H': 9, 'uL': 69, 'lL': 70, 'F': 71},
        '_L': {'uA': 33, 'lA': 34, 'H': 35, 'uL': 83, 'lL': 84, 'F': 85},
    }
    torso_map = {'Hips': 1, 'Spine': 2, 'Chest': 3, 'Neck': 4, 'Head': 5}

    rig_def = rg.RigDef(rg.CHAR_CFG[gid])
    salute_grip = {
        'Index': (0.0, 54.0, 50.0, 34.0), 'Middle': (0.0, 60.0, 54.0, 36.0),
        'Ring': (0.5, 64.0, 56.0, 38.0), 'Pinky': (1.5, 66.0, 58.0, 40.0),
        'Thumb': (-14.0, 28.0, 22.0, 15.0),
    }
    grip_R_map = finger_pose.finger_chain_local_q(rig_def, '_R', salute_grip)
    relax_L_map = finger_pose.preset_side_local_q(rig_def, '_L', 'relax')
    open_R_map = finger_pose.preset_side_local_q(rig_def, '_R', 'open')
    open_L_map = finger_pose.preset_side_local_q(rig_def, '_L', 'open')
    relax_R_map = finger_pose.preset_side_local_q(rig_def, '_R', 'relax')

    v_blade_hand = np.array(WEAPON_AXES[str(gid)]['vBlade'], dtype=np.float64)
    v_blade_hand /= np.linalg.norm(v_blade_hand)

    clips_out = []
    for key, spec in TRACKS.items():
        times, hips_rows, lq_rows, dur = resample_track(spec)
        n_fr = len(times)
        P_src, D_src = unpack_ajian(hips_rows, lq_rows)
        # Per-clip source rest reference = frame 0 hips & ankle positions (for stable deltas)
        src_hip0 = P_src[1][0].copy()
        src_ankle0 = {'_R': P_src[71][0].copy(), '_L': P_src[85][0].copy()}

        # Determine wave side for finger open pose on wave clips
        wave_side = None
        if key in ('aj_wave_turn', 'aj_run_wave'):
            # More horizontal excursion hand is the waving hand
            r_rng = P_src[9][:, 1].max() - P_src[9][:, 1].min()
            l_rng = P_src[35][:, 1].max() - P_src[35][:, 1].min()
            wave_side = '_R' if r_rng >= l_rng else '_L'

        track_nodes = sorted(set(range(len(nodes))) & set(
            [ni[bn] for bn in ['Hips', 'Spine', 'Chest', 'Neck', 'Head', 'UpperLeg_L', 'LowerLeg_L', 'Foot_L', 'Toe_L',
                               'UpperLeg_R', 'LowerLeg_R', 'Foot_R', 'Toe_R', 'UpperArm_L', 'LowerArm_L', 'Hand_L',
                               'UpperArm_R', 'LowerArm_R', 'Hand_R']] +
            [ni[k] for k in grip_R_map] + [ni[k] for k in relax_L_map]
        ))
        track_store = {idx: np.zeros((n_fr, 4), dtype=np.float64) for idx in track_nodes}
        hips_arr = np.zeros((n_fr, 3), dtype=np.float64)
        max_dir_err_deg = 0.0

        # Rest upper/lower segment unit vectors in each bone's local frame
        u_rest_leg = {}
        v_rest_leg = {}
        u_rest_arm = {}
        v_rest_arm = {}
        for sfx in ('_L', '_R'):
            u_rest_leg[sfx] = rest_t[ni['LowerLeg' + sfx]] / np.linalg.norm(rest_t[ni['LowerLeg' + sfx]])
            v_rest_leg[sfx] = rest_t[ni['Foot' + sfx]] / np.linalg.norm(rest_t[ni['Foot' + sfx]])
            u_rest_arm[sfx] = rest_t[ni['LowerArm' + sfx]] / np.linalg.norm(rest_t[ni['LowerArm' + sfx]])
            v_rest_arm[sfx] = rest_t[ni['Hand' + sfx]] / np.linalg.norm(rest_t[ni['Hand' + sfx]])

        for k in range(n_fr):
            lq = [qnorm(q) for q in rest_lq]
            # Hips translation delta from source (preserving root motion for steps)
            travel_frac = (k / max(1, n_fr - 1)) if spec.get('in_place') else 0.0
            net_travel = (P_src[1][-1] - P_src[1][0]) * travel_frac
            net_travel[1] = 0.0
            d_hips = (P_src[1][k] - src_hip0 - net_travel) * s_pos
            hp_local = rest_t[hips_node] + d_hips
            # Keep feet planted: compute desired ankle targets first
            ankles = {}
            hips_w = gw_p[parent[hips_node]] + qrot(gw_q[parent[hips_node]], hp_local) if parent[hips_node] is not None else hp_local
            for sfx, sm in SIDE_MAP.items():
                f_rest_w = gw_p[ni['Foot' + sfx]]
                ankles[sfx] = f_rest_w + (P_src[sm['F']][k] - src_ankle0[sfx] - net_travel) * s_pos

            # Compute desired Hips local quat first from world delta
            q_hips_world_des = qmat(D_src[1][k] @ D_REST_WORLD[1].T)
            Q_root_w = gw_q[parent[hips_node]] if parent[hips_node] is not None else qid()
            q_hips_local = qnorm(qmul(qinv(Q_root_w), q_hips_world_des))
            lq[hips_node] = q_hips_local

            # Adjust hips y so both ankles reachable (keep ankles fixed on ground)
            Q_hips_w = qmul(Q_root_w, q_hips_local)
            for _pass in range(3):
                limit = hips_w[1]
                for sfx, sm in SIDE_MAP.items():
                    hip_w = hips_w + qrot(Q_hips_w, rest_t[ni['UpperLeg' + sfx]])
                    A_len = np.linalg.norm(rest_t[ni['LowerLeg' + sfx]])
                    B_len = np.linalg.norm(rest_t[ni['Foot' + sfx]])
                    v = ankles[sfx] - hip_w
                    xz2 = v[0] * v[0] + v[2] * v[2]
                    Lmax = (A_len + B_len) * 0.995
                    cap_y = ankles[sfx][1] + math.sqrt(max(0.0, Lmax * Lmax - xz2)) - (hip_w[1] - hips_w[1])
                    limit = min(limit, cap_y)
                hips_w[1] = min(hips_w[1], limit)
            hp_local = qrot(qinv(Q_root_w), hips_w - (gw_p[parent[hips_node]] if parent[hips_node] is not None else np.zeros(3)))
            hips_arr[k] = hp_local

            # Desired world rotations per special bones
            desired_wq = {}
            for bn, sj in torso_map.items():
                desired_wq[ni[bn]] = qmat(D_src[sj][k] @ D_REST_WORLD[sj].T)
            desired_wq[hips_node] = q_hips_world_des  # already computed

            # For legs we use IK directions computed in topological loop using positions
            world_q = {}
            world_p = {}
            for idx in order:
                p = parent[idx]
                if p is None:
                    Q_parent = qid()
                    P_parent = np.zeros(3)
                else:
                    Q_parent = world_q[p]
                    P_parent = world_p[p]
                tl = rest_t[idx].copy()
                if idx == hips_node:
                    tl = hp_local
                    wq = qnorm(qmul(Q_parent, lq[idx]))
                    wp = P_parent + qrot(Q_parent, tl)
                    world_q[idx] = wq
                    world_p[idx] = wp
                    continue

                if idx == ni['UpperLeg_L'] or idx == ni['UpperLeg_R']:
                    sfx = '_L' if idx == ni['UpperLeg_L'] else '_R'
                    hip_pos = P_parent + qrot(Q_parent, tl)
                    A_len = np.linalg.norm(rest_t[ni['LowerLeg' + sfx]])
                    B_len = np.linalg.norm(rest_t[ni['Foot' + sfx]])
                    # Source knee pole direction: source knee relative to hip-ankle chord, perpendicular component
                    sm = SIDE_MAP[sfx]
                    Hs = P_src[sm['uL']][k]
                    Fs = P_src[sm['F']][k]
                    Ks = P_src[sm['lL']][k]
                    # Convert source pole vector into girl proportions direction (axes match)
                    vs = Fs - Hs
                    dsn = vs / max(1e-9, np.linalg.norm(vs))
                    pole_src = Ks - Hs - np.dot(Ks - Hs, dsn) * dsn
                    K, _short = solve_knee(hip_pos, ankles[sfx], pole_src if np.linalg.norm(pole_src) > 1e-6 else np.array([0, 0, 1.0]), A_len, B_len)
                    dU = K - hip_pos
                    lq_u = qnorm(qfromvecs(u_rest_leg[sfx], qrot(qinv(Q_parent), dU)))
                    lq[idx] = lq_u
                    wq = qnorm(qmul(Q_parent, lq_u))
                    wp = hip_pos
                    world_q[idx] = wq
                    world_p[idx] = wp
                    continue

                if idx == ni['LowerLeg_L'] or idx == ni['LowerLeg_R']:
                    sfx = '_L' if idx == ni['LowerLeg_L'] else '_R'
                    # UpperLeg world position and quat already computed at parent (parent is UpperLeg)
                    K_pos = P_parent  # P_parent of LowerLeg IS hip + rotated offset? Compute exact UpperLeg world pos:
                    Q_ul = Q_parent
                    # Recompute hip joint world pos from grandparent:
                    gp = parent[p]
                    hip_world_pos = (world_p[gp] + qrot(world_q[gp], rest_t[p])) if gp is not None else rest_t[p]
                    # Elbow/knee position = hip_world_pos + qrot(Q_ul, LowerLeg rest offset) -> use exact FK:
                    knee_pos = hip_world_pos + qrot(Q_ul, rest_t[idx])
                    dL = ankles[sfx] - knee_pos
                    lq_l = qnorm(qfromvecs(v_rest_leg[sfx], qrot(qinv(Q_parent), dL)))
                    lq[idx] = lq_l
                    wq = qnorm(qmul(Q_parent, lq_l))
                    wp = P_parent + qrot(Q_parent, tl)
                    world_q[idx] = wq
                    world_p[idx] = wp
                    continue

                if idx in desired_wq:
                    wq_des = desired_wq[idx]
                    wq = wq_des
                    lq[idx] = qnorm(qmul(qinv(Q_parent), wq_des))

                elif idx == ni['UpperArm_L'] or idx == ni['UpperArm_R']:
                    sfx = '_L' if idx == ni['UpperArm_L'] else '_R'
                    sm = SIDE_MAP[sfx]
                    dU = P_src[sm['lA']][k] - P_src[sm['uA']][k]
                    lq_u = qnorm(qfromvecs(u_rest_arm[sfx], qrot(qinv(Q_parent), dU)))
                    lq[idx] = lq_u
                    wq = qnorm(qmul(Q_parent, lq_u))

                elif idx == ni['LowerArm_L'] or idx == ni['LowerArm_R']:
                    sfx = '_L' if idx == ni['LowerArm_L'] else '_R'
                    sm = SIDE_MAP[sfx]
                    dF = P_src[sm['H']][k] - P_src[sm['lA']][k]
                    lq_l = qnorm(qfromvecs(v_rest_arm[sfx], qrot(qinv(Q_parent), dF)))
                    lq[idx] = lq_l
                    wq = qnorm(qmul(Q_parent, lq_l))

                elif idx == ni['Hand_L'] or idx == ni['Hand_R']:
                    sfx = '_L' if idx == ni['Hand_L'] else '_R'
                    sm = SIDE_MAP[sfx]
                    qW_des = qmat(D_src[sm['H']][k] @ D_REST_WORLD[sm['H']].T)
                    if key == 'aj_sword_salute' and sfx == '_R':
                        # Aim sword/staff tip up-forward in a knightly salute relative to Chest
                        Q_chest_w = world_q[ni['Chest']]
                        dBlade_w = qrot(Q_chest_w, np.array([-0.22, 0.88, 0.42]) / np.linalg.norm(np.array([-0.22, 0.88, 0.42])))
                        # Solve Hand local given parent Q_parent and blade local axis:
                        # blade_world = Q_parent * qW * v_blade_hand = dBlade_w
                        q_blade_cur = qrot(qmul(Q_parent, qid()), v_blade_hand)
                        # Find qW by transforming dBlade into Hand-parent local:
                        dBlade_parent = qrot(qinv(Q_parent), dBlade_w)
                        qW_sal = qfromvecs(v_blade_hand, dBlade_parent)
                        lq[idx] = qnorm(qW_sal)
                        wq = qnorm(qmul(Q_parent, lq[idx]))
                    else:
                        lq[idx] = qnorm(qmul(qinv(Q_parent), qW_des))
                        wq = qnorm(qmul(Q_parent, lq[idx]))
                else:
                    lq[idx] = qnorm(lq[idx])
                    wq = qnorm(qmul(Q_parent, lq[idx]))

                wp = P_parent + qrot(Q_parent, tl)
                world_q[idx] = wq
                world_p[idx] = wp

            # Fingers
            for bi in track_nodes:
                if bi in track_store:
                    track_store[bi][k] = qnorm(lq[bi])

            # Apply finger presets by name -> node index
            fR = grip_R_map if key == 'aj_sword_salute' else (open_R_map if wave_side == '_R' else relax_R_map)
            fL = open_L_map if wave_side == '_L' else relax_L_map
            for fmap in (fR, fL):
                for bn, qq in fmap.items():
                    track_store[ni[bn]][k] = qnorm(qq)

        if spec.get('loop') and n_fr > 4:
            blend_n = max(2, int(n_fr * 0.1))
            base_snapshot = {bi: track_store[bi][0].copy() for bi in track_store}
            base_hips = hips_arr[0].copy()
            for k in range(n_fr - blend_n, n_fr):
                u = (k - (n_fr - blend_n)) / max(1, blend_n - 1)
                w = u * u * (3 - 2 * u)
                for bi in track_store:
                    track_store[bi][k] = qlerp(track_store[bi][k], base_snapshot[bi], w)
                hips_arr[k] = hips_arr[k] * (1 - w) + base_hips * w
            for bi in track_store:
                track_store[bi][-1] = base_snapshot[bi].copy()
            hips_arr[-1] = base_hips.copy()

        # Hemisphere align all tracks
        for idx, arr in track_store.items():
            for k in range(1, n_fr):
                if np.dot(arr[k], arr[k - 1]) < 0:
                    arr[k] = -arr[k]

        clips_out.append({
            'name': key, 'label': spec['label'], 'loop': bool(spec['loop']),
            'note': spec['note'], 'source': spec['source'], 'duration': float(dur),
            'times': times, 'track_store': track_store, 'track_nodes': sorted(track_store.keys()),
            'hips_arr': hips_arr, 'hips_node': hips_node,
        })
    return j, b, clips_out


def main():
    only = [int(a) for a in sys.argv[1:] if a.isdigit()]
    gids = only or [1, 2, 3, 4, 5]
    for gid in gids:
        j, b, clips_out = retarget_girl(gid)
        dest = os.path.join(OUT_DIR, f'girl{gid}.glb')
        tmp = dest + '.aj_tmp'
        with open(tmp, 'wb') as f:
            f.write(write_appended_glb(j, b, clips_out))
        shutil.move(tmp, dest)
        print(f'[girl{gid}] appended {len(clips_out)} Ajian full-body clips -> total animations={len(j["animations"])} (expected 60), size={os.path.getsize(dest)/1024/1024:.2f}MB', flush=True)


if __name__ == '__main__':
    main()
