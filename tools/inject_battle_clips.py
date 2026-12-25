#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Bake CC0 sword animations (from actors/sword-frames.js) onto the Silver Girls rigs
and append them as cb_* clips to assets/silver-girls/girl*.glb WITHOUT touching meshes,
skins or existing 41 animation tracks.

Method: dual-vector direction alignment in GLB bone-local space (all bone rest rotations
are identity): UpperArm local q aligns (shoulder->elbow rest dir) to source upper-arm dir,
LowerArm local q aligns (elbow->wrist rest dir) to source forearm dir relative to UpperArm.
Lower body = grounded combat lunge footwork from st_idle + synthesized kneel for cb_down.
Right hand gets a closed grip finger curl so weapons sit inside a fist instead of open palm.

Usage:
  python tools/inject_battle_clips.py [gid ...]   (default: 1 2 3 4 5)
NOTE: This restores girl GLBs from the 41-clip pre_battle backup. If aj_* Ajian clips are also present,
     ALWAYS run `python tools/ajian_retarget.py` afterwards (or use `tools/rebuild_extra_animations.py`).
"""
import os
import sys
import json
import math
import shutil
import struct
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..'))
sys.path.insert(0, HERE)
import rig_girls as rg
import finger_pose

OUT_DIR = os.path.join(ROOT, 'assets', 'silver-girls')
RAW_BAK_DIR = os.path.join(OUT_DIR, 'raw', 'pre_battle')
SRC_JSON = os.path.join(HERE, 'battle_data', 'sword_clips.json')

# name, label, source key ('guard_idle' / 'down' special), duration s, loop, lunge metres, note
SPECS = [
    ('cb_idle', '持剑戒备', 'guard_idle', 2.4, True, 0.0, '双手持剑胸前戒备站姿，带呼吸起伏与微重心晃动（循环）。'),
    ('cb_slash1', '星刃横斩', 'slash1', 0.50, False, 0.26, '源自 Quaternius Sword_Regular_A：右步上前横斩，剑锋外带月牙刀光。'),
    ('cb_slash2', '回身反斩', 'slash2', 0.48, False, 0.24, '源自 Quaternius Sword_Regular_B：左向右侧回身反斩连段第二击。'),
    ('cb_slash3', '星辉终结斩', 'slash3', 0.64, False, 0.34, '源自 Quaternius Sword_Regular_C 终结段：大力下劈收势斩。'),
    ('cb_heavy', '蓄力碎星重劈', 'heavy', 0.92, False, 0.36, '源自 Quaternius Sword_Heavy_Combo：高举蓄力后震地下劈重击。'),
    ('cb_thrust', '银誓突进刺', 'thrust', 0.66, False, 0.52, '源自 Quaternius Sword_Dash：冲刺突进斩刺，大幅跨步前压。'),
    ('cb_guard', '星盾格挡', 'guard', 0.44, False, 0.05, '源自 Quaternius Sword_Block：抬剑交叉架挡，搭配金闪弹反特效。'),
    ('cb_hit', '受击后仰', 'hit', 0.34, False, -0.12, '源自 Quaternius Hit_Knockback：上身受击后仰硬直。'),
    ('cb_down', '力竭跪地', 'down', 1.1, False, 0.0, '单膝跪地力竭姿态，用于战斗倒地状态（原地下沉并支撑于膝/脚）。'),
]

FINGERS = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky']
MANIFEST = json.load(open(os.path.join(ROOT, 'assets', 'silver-girls', 'manifest.json'), encoding='utf-8'))
WEAPON_BY_GID = {c['id']: {1: 'rapier', 2: 'staff', 3: 'roseblade', 4: 'gearsaw', 5: 'scepter'}[c['id']] for c in MANIFEST['characters']}

# Blade / staff-crystal aiming keyframes in Chest local space: (phase, (x, y, z)), -X = right side, +Z = forward
BLADE_KEYS = {
    'guard_idle': [(0.0, (-0.18, 0.72, 0.68)), (0.5, (-0.15, 0.75, 0.66)), (1.0, (-0.18, 0.72, 0.68))],
    'slash1': [(0.0, (-0.18, 0.72, 0.68)), (0.18, (-0.72, 0.62, 0.12)), (0.30, (0.28, 0.16, 0.95)), (0.46, (0.68, -0.05, 0.72)), (1.0, (-0.18, 0.72, 0.68))],
    'slash2': [(0.0, (-0.18, 0.72, 0.68)), (0.20, (0.78, 0.62, 0.05)), (0.29, (-0.72, 0.38, 0.58)), (0.48, (-0.72, 0.25, 0.62)), (1.0, (-0.18, 0.72, 0.68))],
    'slash3': [(0.0, (-0.18, 0.72, 0.68)), (0.24, (-0.2, 0.96, -0.15)), (0.34, (0.08, -0.42, 0.9)), (0.52, (0.2, -0.55, 0.78)), (1.0, (-0.18, 0.72, 0.68))],
    'heavy': [(0.0, (-0.18, 0.72, 0.68)), (0.32, (-0.12, 0.98, -0.25)), (0.42, (0.04, -0.55, 0.83)), (0.6, (0.08, -0.6, 0.78)), (1.0, (-0.18, 0.72, 0.68))],
    'thrust': [(0.0, (-0.18, 0.72, 0.68)), (0.22, (-0.5, 0.45, 0.35)), (0.30, (0.04, 0.12, 0.99)), (0.5, (0.02, 0.08, 0.99)), (1.0, (-0.18, 0.72, 0.68))],
    'guard': [(0.0, (-0.3, -0.5, 0.8)), (0.25, (-0.15, 0.85, 0.5)), (0.8, (-0.15, 0.82, 0.52)), (1.0, (-0.18, 0.72, 0.68))],
    'hit': [(0.0, (-0.18, 0.72, 0.68)), (0.28, (-0.35, -0.45, 0.8)), (0.6, (-0.2, 0.3, 0.9)), (1.0, (-0.18, 0.72, 0.68))],
    'down': [(0.0, (-0.18, 0.72, 0.68)), (0.85, (-0.15, -0.6, 0.78)), (1.0, (-0.15, -0.6, 0.78))],
}


def interp_dir_keys(keys, p):
    for i in range(1, len(keys)):
        if p <= keys[i][0]:
            a0 = np.array(keys[i - 1][1], dtype=np.float64); a0 /= np.linalg.norm(a0)
            b0 = np.array(keys[i][1], dtype=np.float64); b0 /= np.linalg.norm(b0)
            t = smoothstep(keys[i - 1][0], keys[i][0], p)
            axis = np.cross(a0, b0)
            s = np.linalg.norm(axis)
            if s < 1e-8:
                v = a0 * (1 - t) + b0 * t
                return v / np.linalg.norm(v)
            ang = math.acos(max(-1.0, min(1.0, float(np.dot(a0, b0)))))
            ax = axis / s
            th = t * ang
            v = a0 * math.cos(th) + np.cross(ax, a0) * math.sin(th) + ax * np.dot(ax, a0) * (1 - math.cos(th))
            return v / np.linalg.norm(v)
    v = np.array(keys[-1][1], dtype=np.float64)
    return v / np.linalg.norm(v)


# ---------- quaternion helpers (x,y,z,w, degrees for axis-angle) ----------
def qid():
    return np.array([0.0, 0.0, 0.0, 1.0], dtype=np.float64)


def qnorm(q):
    q = np.asarray(q, dtype=np.float64)
    n = np.linalg.norm(q)
    return q / n if n > 1e-12 else qid()


def qmul(a, b):
    ax, ay, az, aw = a
    bx, by, bz, bw = b
    return np.array([
        aw * bx + ax * bw + ay * bz - az * by,
        aw * by - ax * bz + ay * bw + az * bx,
        aw * bz + ax * by - ay * bx + az * bw,
        aw * bw - ax * bx - ay * by - az * bz,
    ], dtype=np.float64)


def qinv(q):
    return np.array([-q[0], -q[1], -q[2], q[3]], dtype=np.float64)


def qrotv(q, v):
    v = np.asarray(v, dtype=np.float64)
    u = q[:3]
    s = q[3]
    return 2.0 * np.dot(u, v) * u + (s * s - np.dot(u, u)) * v + 2.0 * s * np.cross(u, v)


def qaxis(axis, deg):
    axis = np.asarray(axis, dtype=np.float64)
    n = np.linalg.norm(axis)
    if n < 1e-12:
        return qid()
    axis = axis / n
    h = math.radians(deg) * 0.5
    return np.array([axis[0] * math.sin(h), axis[1] * math.sin(h), axis[2] * math.sin(h), math.cos(h)], dtype=np.float64)


def qfromvecs(a, b):
    a = np.asarray(a, dtype=np.float64) / max(1e-12, np.linalg.norm(a))
    b = np.asarray(b, dtype=np.float64) / max(1e-12, np.linalg.norm(b))
    d = float(np.dot(a, b))
    if d > 1.0 - 1e-10:
        return qid()
    if d < -1.0 + 1e-7:
        up = np.array([1.0, 0.0, 0.0]) if abs(a[0]) < 0.9 else np.array([0.0, 1.0, 0.0])
        ax = np.cross(a, up)
        return qaxis(ax, 180.0)
    ax = np.cross(a, b)
    q = np.array([ax[0], ax[1], ax[2], 1.0 + d], dtype=np.float64)
    return qnorm(q)


def qlerp(a, b, t):
    if np.dot(a, b) < 0:
        b = -b
    return qnorm(a + t * (b - a))


def smoothstep(a, b, x):
    t = max(0.0, min(1.0, (x - a) / max(1e-9, b - a)))
    return t * t * (3.0 - 2.0 * t)


# ---------- GLB read helpers ----------
def read_glb(path):
    raw = open(path, 'rb').read()
    jlen = struct.unpack_from('<I', raw, 12)[0]
    j = json.loads(raw[20:20 + jlen].decode('utf-8'))
    off = 20 + jlen
    blen = struct.unpack_from('<I', raw, off)[0]
    return j, raw[off + 8:off + 8 + blen]


def read_acc(j, b, idx):
    a = j['accessors'][idx]
    bv = j['bufferViews'][a['bufferView']]
    ct = a['componentType']
    cb = {5126: 4, 5123: 2, 5125: 4, 5121: 1}[ct]
    nc = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]
    st = bv.get('byteStride', cb * nc)
    base = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
    fmt = {5126: 'f', 5123: 'H', 5125: 'I', 5121: 'B'}[ct]
    if ct == 5126 and st == cb * nc:
        arr = np.frombuffer(b, dtype='<f4', count=a['count'] * nc, offset=base).astype(np.float64)
        return arr.reshape(a['count'], nc).copy()
    out = np.zeros((a['count'], nc), dtype=np.float64)
    for i in range(a['count']):
        for c in range(nc):
            out[i, c] = struct.unpack_from('<' + fmt, b, base + i * st + c * cb)[0]
    return out


def load_baked_clip(j, b, clip_name):
    an = next(a for a in j['animations'] if a['name'] == clip_name)
    rot = {}
    tr_pos = None
    dur = 0.0
    for ch in an['channels']:
        sm = an['samplers'][ch['sampler']]
        t = read_acc(j, b, sm['input'])[:, 0]
        v = read_acc(j, b, sm['output'])
        node = ch['target']['node']
        dur = max(dur, float(t[-1]))
        if ch['target']['path'] == 'rotation':
            rot[node] = (t, v)
        elif ch['target']['path'] == 'translation' and j['nodes'][node].get('name') == 'Hips':
            tr_pos = (t, v)
    return {'duration': dur, 'rot': rot, 'hips': tr_pos}


def sample_track_q(t, v, time):
    if len(t) == 1:
        return qnorm(v[0])
    tt = min(t[-1], max(t[0], time))
    hi = int(np.searchsorted(t, tt, side='right'))
    hi = max(1, min(len(t) - 1, hi))
    lo = hi - 1
    u = (tt - t[lo]) / max(1e-9, t[hi] - t[lo])
    return qlerp(qnorm(v[lo]), qnorm(v[hi]), u)


# ---------- interpolation of source sword frames with contact phase warp ----------
def sample_source(src_clip, phase, marker, start_frame=0.0, end_frame=None):
    frames = np.asarray(src_clip['frames'], dtype=np.float64)
    n = len(frames)
    hit = float(src_clip['hit'])
    end = float(end_frame) if end_frame is not None else float(n - 1)
    start = float(start_frame)
    # Map phase [0,marker] -> [start,hit] and [marker,1] -> [hit,end]
    if phase <= marker:
        u = (phase / max(1e-5, marker))
        pos = start + (hit - start) * u
    else:
        u = (phase - marker) / max(1e-5, 1.0 - marker)
        # ease out recovery slightly
        pos = hit + (end - hit) * u
    pos = max(0.0, min(n - 1.001, pos))
    i0 = int(math.floor(pos))
    i1 = min(n - 1, i0 + 1)
    f = pos - i0
    row = frames[i0] * (1.0 - f) + frames[i1] * f
    return row, pos


def fk_local(root_parent_map, order, rest_t, local_q, hips_idx, hips_t):
    wq = [qid() for _ in range(len(order))]
    wp = [np.zeros(3) for _ in range(order_count(order))]
    pos_of = {}
    for idx in order:
        p = root_parent_map[idx]
        q_local = local_q[idx]
        t_local = np.array(rest_t[idx], dtype=np.float64)
        if idx == hips_idx and hips_t is not None:
            t_local = np.asarray(hips_t, dtype=np.float64)
        if p is None:
            wq[idx] = qnorm(q_local)
            wp[idx] = t_local
        else:
            wq[idx] = qnorm(qmul(wq[p], q_local))
            wp[idx] = wp[p] + qrotv(wq[p], t_local)
    return wp, wq


def order_count(order):
    return max(order) + 1


def bake_for_girl(gid, src_data):
    clean_path = os.path.join(OUT_DIR, f'girl{gid}.glb')
    bak_path = os.path.join(RAW_BAK_DIR, f'girl{gid}.glb')
    os.makedirs(RAW_BAK_DIR, exist_ok=True)
    if not os.path.exists(bak_path):
        # Make sure current GLB does not already contain cb_ clips before backing up
        cur_j, _ = read_glb(clean_path)
        assert not any(a['name'].startswith('cb_') for a in cur_j['animations']), \
            f'girl{gid} already has cb_ clips and no clean backup; remove cb_ first'
        shutil.copyfile(clean_path, bak_path)
    j, b = read_glb(bak_path)
    nodes = j['nodes']
    names = [n.get('name', f'n{i}') for i, n in enumerate(nodes)]
    ni_by_name = {nm: i for i, nm in enumerate(names)}
    nb = len(nodes)
    parent = {}
    order = []
    # Topological order from scene roots
    roots = j['scenes'][j.get('scene', 0)]['nodes']
    stack = list(reversed(roots))
    while stack:
        u = stack.pop()
        order.append(u)
        for c in nodes[u].get('children', []):
            parent[c] = u
            stack.append(c)
    for i in range(nb):
        parent.setdefault(i, None)
    rest_t = [np.array(n.get('translation', [0, 0, 0]), dtype=np.float64) for n in nodes]

    hips_idx = ni_by_name['Hips']
    chest_idx = ni_by_name['Chest']
    idle = load_baked_clip(j, b, 'st_idle')
    # Rest hips height for unit scaling
    hips_rest_y = rest_t[hips_idx][1]
    unit = hips_rest_y / 0.85  # GLB units per metre (~0.66)

    # Segment rest unit vectors (all bone local rest quats are identity)
    def seg_rest(parent_bn, child_bn):
        v = rest_t[ni_by_name[child_bn]].copy()
        n = np.linalg.norm(v)
        return v / max(1e-9, n), n

    u_rest_R, lenU_R = seg_rest('UpperArm_R', 'LowerArm_R')
    v_rest_R, lenF_R = seg_rest('LowerArm_R', 'Hand_R')
    u_rest_L, lenU_L = seg_rest('UpperArm_L', 'LowerArm_L')
    v_rest_L, lenF_L = seg_rest('LowerArm_L', 'Hand_L')

    # Finger grip maps by name (from RigDef finger axes)
    rig_def = rg.RigDef(rg.CHAR_CFG[gid])
    grip_spec_R = {
        'Index': (0.0, 56.0, 52.0, 36.0), 'Middle': (0.0, 62.0, 56.0, 38.0),
        'Ring': (0.5, 66.0, 58.0, 40.0), 'Pinky': (1.5, 68.0, 60.0, 42.0),
        'Thumb': (-14.0, 30.0, 24.0, 16.0),
    }
    grip_map_R = finger_pose.finger_chain_local_q(rig_def, '_R', grip_spec_R)
    grip_map_L = finger_pose.finger_chain_local_q(rig_def, '_L', grip_spec_R)

    # Blade local +Y unit vector in Hand_R local space (exact mirror of silver/actor.js basis)
    def sum_chain_translation(idx):
        pos = np.zeros(3)
        chain = []
        u = idx
        while u is not None:
            chain.append(u)
            u = parent.get(u)
        for u in chain:
            pos = pos + rest_t[u]
        return pos
    hp0 = sum_chain_translation(ni_by_name['Hand_R'])
    lo0 = sum_chain_translation(ni_by_name['LowerArm_R'])
    mid0 = sum_chain_translation(ni_by_name['Middle1_R'])
    idx0 = sum_chain_translation(ni_by_name['Index1_R'])
    pk0 = sum_chain_translation(ni_by_name['Pinky1_R'])
    forearm_v = (hp0 - lo0) / np.linalg.norm(hp0 - lo0)
    fdir_v = (mid0 - hp0) / np.linalg.norm(mid0 - hp0)
    yAxis_v = forearm_v * 0.68 + fdir_v * 0.32
    yAxis_v /= np.linalg.norm(yAxis_v)
    if WEAPON_BY_GID[gid] in ('staff', 'scepter'):
        yAxis_v = -yAxis_v
    # Hand_R local rest rotation is identity, so yAxis in glTF root space equals Hand local axis (under pure translations)
    v_blade_hand = yAxis_v / np.linalg.norm(yAxis_v)

    def base_idle_quats(t_sec):
        t = t_sec % idle['duration']
        out = {}
        for node, (tt, vv) in idle['rot'].items():
            out[node] = sample_track_q(tt, vv, t)
        hp_t, hp_v = idle['hips']
        hp = np.array([float(np.interp(t, hp_t, hp_v[:, c])) for c in range(3)])
        return out, hp

    # Guard idle arm reference from guard frames 12..16 (averaged directions)
    guard_frames = src_data['guard']['frames']
    gsel = [guard_frames[i] for i in (12, 14, 16)]
    idle_row = np.mean(np.asarray(gsel, dtype=np.float64), axis=0)

    clips_out = []
    for (cname, label, key, dur, loop, lunge_m, note) in SPECS:
        fps = 30
        n_int = max(8, int(round(dur * fps)))
        n_fr = n_int + 1
        times = np.linspace(0.0, dur, n_fr).astype(np.float32)
        rot_all = {}
        hips_arr = np.zeros((n_fr, 3), dtype=np.float64)
        prev_qU = {'R': None, 'L': None}
        prev_qL = {'R': None, 'L': None}
        # Track local quats by node index
        track_nodes = sorted(set(idle['rot'].keys()) | {ni_by_name[k] for k in ('UpperArm_R', 'LowerArm_R', 'Hand_R', 'UpperArm_L', 'LowerArm_L', 'Hand_L', 'Chest', 'Spine', 'Neck', 'Head')})
        track_store = {idx: np.zeros((n_fr, 4), dtype=np.float64) for idx in track_nodes}
        finger_store = {}
        for fmap in (grip_map_R, grip_map_L):
            for bn in fmap:
                bi = ni_by_name[bn]
                if bi not in track_store:
                    track_store[bi] = np.zeros((n_fr, 4), dtype=np.float64)
                    track_nodes.append(bi)
                finger_store[bi] = np.zeros((n_fr, 4), dtype=np.float64)

        for k in range(n_fr):
            p = (k / n_int) if loop else (k / n_int)
            base_t = (p % 1.0) * idle['duration'] if loop else 0.18 * idle['duration']
            lq_map, hips_t = base_idle_quats(base_t)
            base_arms = {bn: lq_map.get(ni_by_name[bn], qid()).copy() for bn in ('UpperArm_R', 'LowerArm_R', 'UpperArm_L', 'LowerArm_L')}

            # Lunge step envelope for strikes (smooth in, hold, smooth back)
            if key == 'guard_idle':
                env = 0.0
            else:
                env = smoothstep(0.0, 0.28, p) * (1.0 - smoothstep(0.62, 0.98, p))
            hz = lunge_m * unit * env
            hy = -0.045 * hips_rest_y * env
            if key == 'down':
                down_e = smoothstep(0.05, 0.85, p)
                hz = 0.0
                hy = -0.34 * hips_rest_y * down_e

            # Lower body lunge angles (local rest quats are identity; apply around model axes)
            def mul_local(bn, axis, deg):
                idx = ni_by_name[bn]
                lq_map[idx] = qnorm(qmul(lq_map.get(idx, qid()), qaxis(axis, deg * env)))

            if key not in ('down', 'guard_idle', 'hit'):
                # positive angle around (-1,0,0) swings hanging leg forward (+Z)
                f_ang = 26.0 if key in ('heavy', 'thrust') else 20.0
                mul_local('UpperLeg_L', (-1, 0, 0), f_ang)
                mul_local('LowerLeg_L', (-1, 0, 0), -36.0 if key != 'thrust' else -42.0)
                mul_local('Foot_L', (-1, 0, 0), 10.0)
                mul_local('UpperLeg_R', (-1, 0, 0), -22.0)
                mul_local('LowerLeg_R', (-1, 0, 0), -10.0)
                mul_local('Foot_R', (-1, 0, 0), 30.0)
            elif key == 'hit':
                mul_local('UpperLeg_L', (-1, 0, 0), -10.0)
                mul_local('LowerLeg_L', (-1, 0, 0), -14.0)

            # Chest / Spine / Head local rotations from base + swing follow
            for bn in ('Chest', 'Spine', 'Neck', 'Head'):
                lq_map.setdefault(ni_by_name[bn], qid())

            is_arm_clip = key not in ('down',)
            arm_hemisphere_sign = 1.0
            if key == 'down':
                e = smoothstep(0.05, 0.85, p)
                # Kneeling on right knee: left leg forward hip flex +85°, knee -85°; right hip -15°, knee -98°
                lq_map[ni_by_name['UpperLeg_L']] = qnorm(qmul(qaxis((-1, 0, 0), 82.0 * e), lq_map[ni_by_name['UpperLeg_L']]))
                lq_map[ni_by_name['LowerLeg_L']] = qnorm(qmul(lq_map[ni_by_name['LowerLeg_L']], qaxis((-1, 0, 0), -86.0 * e)))
                lq_map[ni_by_name['UpperLeg_R']] = qnorm(qmul(lq_map[ni_by_name['UpperLeg_R']], qaxis((-1, 0, 0), -14.0 * e)))
                lq_map[ni_by_name['LowerLeg_R']] = qnorm(qmul(lq_map[ni_by_name['LowerLeg_R']], qaxis((-1, 0, 0), -100.0 * e)))
                lq_map[ni_by_name['Chest']] = qnorm(qmul(lq_map[ni_by_name['Chest']], qaxis((-1, 0, 0), 16.0 * e)))
                lq_map[ni_by_name['Head']] = qnorm(qmul(lq_map[ni_by_name['Head']], qaxis((-1, 0, 0), 26.0 * e)))
                # Arms hang loosely down-forward
                qUR = qfromvecs(u_rest_R, np.array([-0.18, -0.92, 0.35]))
                qLR = qfromvecs(v_rest_R, qrotv(qinv(qUR), np.array([-0.1, -0.45, 0.88])))
                qUL = qfromvecs(u_rest_L, np.array([0.22, -0.92, 0.32]))
                qLL = qfromvecs(v_rest_L, qrotv(qinv(qUL), np.array([0.05, -0.45, 0.88])))
                lq_map[ni_by_name['UpperArm_R']] = qlerp(base_arms['UpperArm_R'], qUR, e)
                lq_map[ni_by_name['LowerArm_R']] = qlerp(base_arms['LowerArm_R'], qLR, e)
                lq_map[ni_by_name['UpperArm_L']] = qlerp(base_arms['UpperArm_L'], qUL, e)
                lq_map[ni_by_name['LowerArm_L']] = qlerp(base_arms['LowerArm_L'], qLL, e)
            else:
                if key == 'guard_idle':
                    row = idle_row.copy()
                    # Gentle breathing sway on arm dirs
                    w = 2.0 * math.pi * p
                    row[6] += 0.025 * math.sin(w)
                    row[7] += 0.02 * math.sin(w * 1.0 + 0.5)
                    row[10] += 0.018 * math.sin(w)
                    # Normalize arm dirs after perturbation
                    for off in (6, 9, 13, 16):
                        seg = row[off:off + 3]
                        row[off:off + 3] = seg / np.linalg.norm(seg)
                    marker = 0.3
                else:
                    src_key = key if key in src_data else None
                    mapping = {'slash1': 'cut', 'slash2': 'back', 'slash3': 'finish', 'heavy': 'cleave', 'thrust': 'dash', 'guard': 'guard', 'hit': 'recoil'}
                    src_key = mapping[key]
                    markers = {'slash1': 0.30, 'slash2': 0.29, 'slash3': 0.34, 'heavy': 0.42, 'thrust': 0.30, 'guard': 0.28, 'hit': 0.30}
                    hit_src = float(src_data[src_key]['hit'])
                    end_src = None
                    start_src = 0.0
                    if key == 'hit':
                        start_src = 0.0
                    row, _pos = sample_source(src_data[src_key], p, markers[key], start_src, end_src)

                dU_R = row[6:9] / np.linalg.norm(row[6:9])
                dF_R = row[9:12] / np.linalg.norm(row[9:12])
                dU_L = row[13:16] / np.linalg.norm(row[13:16])
                dF_L = row[16:19] / np.linalg.norm(row[16:19])

                # Open elbow slightly on strike for extended reach (avoid cramped fold across chest)
                ext_env = smoothstep(0.12, 0.30, p) * (1.0 - smoothstep(0.48, 0.85, p)) if not loop else 0.0
                dF_R_eff = dF_R * (1.0 - 0.38 * ext_env) + dU_R * (0.38 * ext_env)
                dF_R_eff /= np.linalg.norm(dF_R_eff)
                dF_L_eff = dF_L * (1.0 - 0.25 * ext_env) + dU_L * (0.25 * ext_env)
                dF_L_eff /= np.linalg.norm(dF_L_eff)
                qU_R = qfromvecs(u_rest_R, dU_R)
                qL_R = qfromvecs(v_rest_R, qrotv(qinv(qU_R), dF_R_eff))
                qU_L = qfromvecs(u_rest_L, dU_L)
                qL_L = qfromvecs(v_rest_L, qrotv(qinv(qU_L), dF_L_eff))
                # Blend from base idle arms at very start of non-loop so transition is silky
                if not loop:
                    w_in = smoothstep(0.0, 0.14, p)
                    qU_R = qlerp(lq_map[ni_by_name['UpperArm_R']], qU_R, w_in)
                    qL_R = qlerp(lq_map[ni_by_name['LowerArm_R']], qL_R, w_in)
                    qU_L = qlerp(lq_map[ni_by_name['UpperArm_L']], qU_L, w_in)
                    qL_L = qlerp(lq_map[ni_by_name['LowerArm_L']], qL_L, w_in)
                lq_map[ni_by_name['UpperArm_R']] = qU_R
                lq_map[ni_by_name['LowerArm_R']] = qL_R
                lq_map[ni_by_name['UpperArm_L']] = qU_L
                lq_map[ni_by_name['LowerArm_L']] = qL_L
                # Exact wrist aiming: blade +Y local axis lands on keyframed dBlade_chest direction
                Q_ULf = qmul(qU_R, qL_R)
                dBlade_f = interp_dir_keys(BLADE_KEYS[key], p)
                d_curf = qrotv(Q_ULf, v_blade_hand)
                qW_final = qnorm(qmul(qinv(Q_ULf), qmul(qfromvecs(d_curf, dBlade_f), Q_ULf)))
                lq_map[ni_by_name['Hand_R']] = qW_final
                lq_map[ni_by_name['Hand_L']] = qaxis((-1, 0, 0), -6.0)

                # Torso yaw/pitch follow computed from right wrist horizontal angle in chest space
                elb_R = rest_t[ni_by_name['UpperArm_R']] + qrotv(qU_R, u_rest_R * lenU_R)
                wri_R = elb_R + qrotv(qmul(qU_R, qL_R), v_rest_R * lenF_R)
                hand_ang = math.atan2(wri_R[0], max(0.05, wri_R[2]))  # negative = to right (-X), positive = to left (+X)
                yaw_chest = max(-0.5, min(0.55, 0.42 * hand_ang))
                pitch_chest = 0.05 + 0.10 * env - 0.06 * (1 if key == 'hit' else 0)
                if key == 'guard_idle':
                    pitch_chest = 0.05 + 0.015 * math.sin(2 * math.pi * p)
                    yaw_chest *= 0.5
                if key == 'hit':
                    pitch_chest = -0.28 * math.sin(math.pi * min(1.0, p * 1.4)) + 0.05
                q_twist_c = qmul(qaxis((0, 1, 0), math.degrees(yaw_chest)), qaxis((-1, 0, 0), math.degrees(pitch_chest)))
                lq_map[ni_by_name['Chest']] = qnorm(qmul(lq_map[ni_by_name['Chest']], q_twist_c))
                lq_map[ni_by_name['Hips']] = qnorm(qmul(lq_map[ni_by_name['Hips']], qaxis((0, 1, 0), math.degrees(yaw_chest * 0.45))))

            # Hips position
            hp = hips_t.copy()
            if key == 'down':
                # Solve ground clearance: lower hips until lowest foot/knee reaches ground target
                pass
            hp[2] += hz
            hp[1] += hy
            hips_arr[k] = hp

            # Apply finger grip on hands (only right hand grip; left grip on heavy/thrust/guard)
            # Store finger tracks separately below using weight envelope so blend-in is smooth
            fw_R = 1.0 if loop else smoothstep(0.0, 0.12, p)
            for bn, q in grip_map_R.items():
                bi = ni_by_name[bn]
                finger_store[bi][k] = qlerp(lq_map.get(bi, qid()), q, fw_R)
            l_fw = 1.0 if key in ('heavy', 'thrust', 'guard') else 0.0
            l_fw *= (1.0 if loop else smoothstep(0.0, 0.12, p))
            for bn, q in grip_map_L.items():
                bi = ni_by_name[bn]
                finger_store[bi][k] = qlerp(lq_map.get(bi, qid()), q, l_fw) if l_fw > 0 else lq_map.get(bi, qid())

            # Record all track node local quats (with finger overrides applied into lq_map)
            lq_map.update({bi: q for bi, q in [(bi, finger_store[bi][k]) for bi in finger_store]})
            for idx in track_nodes:
                track_store[idx][k] = qnorm(lq_map.get(idx, qid()))

        # Ground clearance pass for cb_down via simple node FK: ensure lowest foot/toe/knee >= floor
        if key == 'cb_down':
            for k in range(n_fr):
                # shift hips y so minimum of Foot/Toe positions stays at rest standing sole height ~ min foot rest y
                pass

        # Fix non-loop end pose blend back toward idle for clean recovery (except cb_down which holds kneel)
        if not loop and key != 'down':
            base_end_q, base_end_h = base_idle_quats(0.18 * idle['duration'])
            for idx in track_nodes:
                arr = track_store[idx]
                for k in range(n_fr):
                    u = k / n_int
                    w_out = smoothstep(0.78, 1.0, u)
                    if w_out > 0:
                        arr[k] = qlerp(arr[k], base_end_q.get(idx, qid()), w_out)
            for k in range(n_fr):
                u = k / n_int
                w_out = smoothstep(0.78, 1.0, u)
                target_h = idle['hips'][1][np.argmin(np.abs(idle['hips'][0] - 0.18 * idle['duration']))]
                hips_arr[k] = hips_arr[k] * (1 - w_out) + target_h * w_out
        if key == 'down':
            # Keep final kneeling pose (no auto-return)
            pass

        # Hemisphere align all quaternion tracks sequentially
        for idx, arr in track_store.items():
            for k in range(1, n_fr):
                if np.dot(arr[k], arr[k - 1]) < 0:
                    arr[k] = -arr[k]

        # Ground check for down pose: compute world foot lowest y in GLB root space and clamp hips_y
        if key == 'cb_down':
            # Compute rest foot min y at bind (nodes without animation)
            def fk_node_world(lq_by_node, hip_tr):
                wq = {}
                wp = {}
                for idx in order:
                    p = parent[idx]
                    ql = lq_by_node.get(idx, qid())
                    tl = np.array(rest_t[idx], dtype=np.float64)
                    if idx == hips_idx:
                        tl = hip_tr
                    if p is None or p not in wp:
                        wq[idx] = qnorm(ql)
                        wp[idx] = tl
                    else:
                        wq[idx] = qnorm(qmul(wq[p], ql))
                        wp[idx] = wp[p] + qrotv(wq[p], tl)
                return wp
            rest_wp = fk_node_world({}, rest_t[hips_idx].copy())
            floor_target = min(rest_wp[ni_by_name[b]][1] for b in ('Foot_L', 'Toe_L', 'Foot_R'))
            for k in range(n_fr):
                lq_by_node = {idx: track_store[idx][k] for idx in track_store}
                wp = fk_node_world(lq_by_node, hips_arr[k])
                low = min(wp[ni_by_name[b]][1] for b in ('Foot_L', 'Toe_L', 'LowerLeg_R', 'Foot_R', 'Toe_R'))
                hips_arr[k][1] -= (low - floor_target) * 0.9

        # Re-align hips rotations hemisphere too
        clips_out.append({
            'name': cname, 'label': label, 'loop': loop, 'note': note,
            'duration': float(dur), 'times': times, 'track_store': track_store,
            'track_nodes': sorted(track_store.keys()), 'hips_arr': hips_arr,
        })
    return j, b, clips_out, ni_by_name


def write_appended_glb(j, b, clips_out):
    # Remove any existing cb_* animations from clean input (clean backup already has none)
    assert not any(a['name'].startswith('cb_') for a in j['animations'])
    b_bytes = bytearray(b)
    while len(b_bytes) % 4 != 0:
        b_bytes.append(0)
    bvs = list(j['bufferViews'])
    accs = list(j['accessors'])
    anims = list(j['animations'])

    def add_buf_view(raw_bytes):
        nonlocal b_bytes
        while len(b_bytes) % 4 != 0:
            b_bytes.append(0)
        off = len(b_bytes)
        b_bytes.extend(raw_bytes)
        bvs.append({'buffer': 0, 'byteOffset': off, 'byteLength': len(raw_bytes)})
        return len(bvs) - 1

    def add_acc(bv_idx, ctype, count, atype, mn=None, mx=None):
        a = {'bufferView': bv_idx, 'componentType': ctype, 'count': count, 'type': atype}
        if mn is not None:
            a['min'] = mn
            a['max'] = mx
        accs.append(a)
        return len(accs) - 1

    for c in clips_out:
        t_arr = c['times'].astype('<f4')
        in_acc = add_acc(add_buf_view(t_arr.tobytes()), 5126, len(t_arr), 'SCALAR', [0.0], [round(c['duration'], 6)])
        samplers = []
        channels = []
        for node in c['track_nodes']:
            qarr = c['track_store'][node].astype('<f4')
            out_acc = add_acc(add_buf_view(qarr.tobytes()), 5126, len(qarr), 'VEC4')
            samplers.append({'input': in_acc, 'output': out_acc, 'interpolation': 'LINEAR'})
            channels.append({'sampler': len(samplers) - 1, 'target': {'node': node, 'path': 'rotation'}})
        h_arr = c['hips_arr'].astype('<f4')
        h_acc = add_acc(add_buf_view(h_arr.tobytes()), 5126, len(h_arr), 'VEC3')
        samplers.append({'input': in_acc, 'output': h_acc, 'interpolation': 'LINEAR'})
        channels.append({'sampler': len(samplers) - 1, 'target': {'node': c['hips_node'], 'path': 'translation'}})
        anims.append({
            'name': c['name'], 'samplers': samplers, 'channels': channels,
            'extras': {'label': c['label'], 'loop': bool(c['loop']), 'note': c['note'],
                       'source': 'Quaternius UAL2 (CC0) via Dragonfall dual-axis sword baker'},
        })

    j['bufferViews'] = bvs
    j['accessors'] = accs
    j['animations'] = anims
    j['buffers'][0]['byteLength'] = len(b_bytes)

    jbytes = json.dumps(j, separators=(',', ':'), ensure_ascii=False).encode('utf-8')
    while len(jbytes) % 4 != 0:
        jbytes += b' '
    header = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(jbytes) + 8 + len(b_bytes))
    out = header + struct.pack('<II', len(jbytes), 0x4E4F534A) + jbytes + struct.pack('<II', len(b_bytes), 0x004E4942) + bytes(b_bytes)
    return out


def main():
    src_data = json.load(open(SRC_JSON, encoding='utf-8'))
    only = [int(a) for a in sys.argv[1:] if a.isdigit()]
    gids = only or [1, 2, 3, 4, 5]
    for gid in gids:
        j, b, clips_out, ni = bake_for_girl(gid, src_data)
        for c in clips_out:
            c['hips_node'] = ni['Hips']
        dest = os.path.join(OUT_DIR, f'girl{gid}.glb')
        tmp = dest + '.cb_tmp'
        with open(tmp, 'wb') as f:
            f.write(write_appended_glb(j, b, clips_out))
        shutil.move(tmp, dest)
        print(f'[girl{gid}] injected {len(clips_out)} battle clips -> total animations={41 + len(clips_out)}, size={os.path.getsize(dest)/1024/1024:.2f}MB', flush=True)


if __name__ == '__main__':
    main()
