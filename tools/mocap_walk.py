#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Open-source CC0 mocap walk retargeting for the 5 Hunyuan girls.

Source: Mesh2Motion Universal/CC0 human animation library (LICENSE-CC0.MD: CC0 1.0 Universal),
specifically static/assets/human/animations/walk-*.glb (T-pose source skeleton, in-place cycle).
Decoded via Three.js GLTFLoader + MeshoptDecoder and stored as compact npz in tools/mocap_data/.

Retarget method:
- Two-axis orthonormal basis alignment (never single-vector shortest arc, which flipped legs 180 deg):
  target rest basis B_t (y = bone axis, x = projected world ref [lateral +X for body/legs, forward +Z for arms])
  maps to source animated world basis F_s(t) = Qs(t) * Ms_local. Constant local alignment is
  q_al = quat(Ms_local @ B_t.T) and target world quat q_tw(t) = q_s_world(t) * q_al. This preserves lateral
  (+X) and front (+Z) axes with zero rest-pose roll flip while matching source bone direction and twist.
- Pelvis translation scaled by target/source leg-bone chain length ratio (in-place, mean-centered sway/bounce).
- Smooth scalar ground-support pass on final FK sole points keeps soles planted without foot penetration.
"""
import os
import math
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
NPZ_PATH = os.path.join(HERE, 'mocap_data', 'walk_sources.npz')

# Tunable default selection & style (can be overridden by scripts before packing)
# Source files: https://github.com/Mesh2Motion/mesh2motion-app/tree/main/static/assets/human/animations
# License: CC0 1.0 Universal (see mocap_data/LICENSE-CC0.MD)
SOURCE_NAME = 'walk-female'
STYLE = {
    'arm_out_deg': 8.0,       # gentle lateral arm clearance so sleeves don't sink into wide skirts
    'hip_sway_scale': 1.0,    # lateral hip sway scale
    'bounce_scale': 1.0,      # vertical bounce scale
    'swing_scale': 1.15,      # arm swing amplitude scale around swing mean
}

_CACHE = None

# target bone name -> (source node name, source child node name for rest direction)
BONE_MAP = {
    'Hips': ('pelvis', 'spine_01'),
    'Spine': ('spine_01', 'spine_02'),
    'Chest': ('spine_03', 'neck_01'),
    'Neck': ('neck_01', 'head'),
    'Head': ('head', 'head_leaf'),
    'UpperArm_L': ('upperarm_l', 'lowerarm_l'),
    'LowerArm_L': ('lowerarm_l', 'hand_l'),
    'Hand_L': ('hand_l', 'middle_03_l'),
    'UpperArm_R': ('upperarm_r', 'lowerarm_r'),
    'LowerArm_R': ('lowerarm_r', 'hand_r'),
    'Hand_R': ('hand_r', 'middle_03_r'),
    'UpperLeg_L': ('thigh_l', 'calf_l'),
    'LowerLeg_L': ('calf_l', 'foot_l'),
    'Foot_L': ('foot_l', 'ball_l'),
    'UpperLeg_R': ('thigh_r', 'calf_r'),
    'LowerLeg_R': ('calf_r', 'foot_r'),
    'Foot_R': ('foot_r', 'ball_r'),
}


def _qnorm(q):
    q = np.asarray(q, dtype=np.float64)
    n = np.linalg.norm(q)
    return q / n if n > 1e-12 else np.array([0.0, 0.0, 0.0, 1.0])


def _qmul(a, b):
    ax, ay, az, aw = a
    bx, by, bz, bw = b
    return np.array([
        aw * bx + ax * bw + ay * bz - az * by,
        aw * by - ax * bz + ay * bw + az * bx,
        aw * bz + ax * by - ay * bx + az * bw,
        aw * bw - ax * bx - ay * by - az * bz,
    ], dtype=np.float64)


def _qinv(q):
    return np.array([-q[0], -q[1], -q[2], q[3]], dtype=np.float64)


def _qrot(q, v):
    v = np.asarray(v, dtype=np.float64)
    qv = q[:3]; w = q[3]
    t = 2.0 * np.cross(qv, v)
    return v + w * t + np.cross(qv, t)


def _qid():
    return np.array([0.0, 0.0, 0.0, 1.0], dtype=np.float64)


def _qmat(q):
    x, y, z, w = _qnorm(q)
    return np.array([
        [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
        [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
        [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
    ], dtype=np.float64)


def _mat_to_q(M):
    m00, m01, m02 = M[0, 0], M[0, 1], M[0, 2]
    m10, m11, m12 = M[1, 0], M[1, 1], M[1, 2]
    m20, m21, m22 = M[2, 0], M[2, 1], M[2, 2]
    tr = m00 + m11 + m22
    if tr > 0.0:
        S = math.sqrt(tr + 1.0) * 2.0
        q = [(m21 - m12) / S, (m02 - m20) / S, (m10 - m01) / S, 0.25 * S]
    elif (m00 > m11) and (m00 > m22):
        S = math.sqrt(1.0 + m00 - m11 - m22) * 2.0
        q = [0.25 * S, (m01 + m10) / S, (m02 + m20) / S, (m21 - m12) / S]
    elif m11 > m22:
        S = math.sqrt(1.0 + m11 - m00 - m22) * 2.0
        q = [(m01 + m10) / S, 0.25 * S, (m12 + m21) / S, (m02 - m20) / S]
    else:
        S = math.sqrt(1.0 + m22 - m00 - m11) * 2.0
        q = [(m02 + m20) / S, (m12 + m21) / S, 0.25 * S, (m10 - m01) / S]
    return _qnorm(np.array(q, dtype=np.float64))


def _basis_from(y_dir, ref_dir):
    """Right-handed orthonormal basis [x, y, z] with y = bone dir and x = projected ref_dir."""
    y = np.asarray(y_dir, dtype=np.float64)
    y = y / (np.linalg.norm(y) + 1e-12)
    r = np.asarray(ref_dir, dtype=np.float64)
    r = r - np.dot(r, y) * y
    if np.linalg.norm(r) < 1e-6:
        alt = np.array([0.0, 0.0, 1.0]) if abs(y[2]) < 0.9 else np.array([1.0, 0.0, 0.0])
        r = alt - np.dot(alt, y) * y
    x = r / np.linalg.norm(r)
    z = np.cross(x, y)
    return np.column_stack([x, y, z])


def _qfromvecs(a, b):
    a = np.asarray(a, dtype=np.float64); b = np.asarray(b, dtype=np.float64)
    a = a / (np.linalg.norm(a) + 1e-12); b = b / (np.linalg.norm(b) + 1e-12)
    d = float(np.dot(a, b))
    if d > 1.0 - 1e-9:
        return _qid()
    if d < -1.0 + 1e-7:
        up = np.array([1.0, 0.0, 0.0]) if abs(a[0]) < 0.9 else np.array([0.0, 1.0, 0.0])
        ax = np.cross(a, up)
        ax /= np.linalg.norm(ax)
        return np.array([ax[0], ax[1], ax[2], 0.0])
    ax = np.cross(a, b)
    q = np.array([ax[0], ax[1], ax[2], 1.0 + d], dtype=np.float64)
    return _qnorm(q)


def _qaxis(axis, rad):
    a = np.asarray(axis, dtype=np.float64)
    n = np.linalg.norm(a)
    if n < 1e-12:
        return _qid()
    a = a / n
    s = math.sin(rad * 0.5)
    return np.array([a[0] * s, a[1] * s, a[2] * s, math.cos(rad * 0.5)], dtype=np.float64)


def _slerp(a, b, t):
    a = _qnorm(a); b = _qnorm(b)
    d = float(np.dot(a, b))
    if d < 0.0:
        b = -b; d = -d
    if d > 0.9995:
        return _qnorm(a + t * (b - a))
    th = math.acos(min(1.0, d))
    s = math.sin(th)
    return _qnorm((math.sin((1 - t) * th) / s) * a + (math.sin(t * th) / s) * b)


def _load():
    global _CACHE
    if _CACHE is None:
        z = np.load(NPZ_PATH)
        _CACHE = {}
        names = set()
        for k in z.files:
            if '__' in k:
                names.add(k.split('__')[0])
        for nm in names:
            joints = [str(x) for x in z[f'{nm}__joints']]
            _CACHE[nm] = {
                'joints': joints,
                'jidx': {n: i for i, n in enumerate(joints)},
                'pos': z[f'{nm}__pos'].astype(np.float64),
                'quat': z[f'{nm}__quat'].astype(np.float64),
                'rest_pos': z[f'{nm}__rest_pos'].astype(np.float64),
                'rest_quat': z[f'{nm}__rest_quat'].astype(np.float64),
                'dur': float(z[f'{nm}__dur']),
            }
    return _CACHE


def sample_mocap_walk(rig, solver, name, duration, fps=24, source_name=None, style=None):
    src_name = source_name or SOURCE_NAME
    st = dict(STYLE)
    if style:
        st.update(style)
    src = _load()[src_name]
    dur = src['dur']
    N = src['pos'].shape[0]  # periodic samples per cycle
    pos = src['pos']; quat = src['quat']; rest_pos = src['rest_pos']; rest_quat = src['rest_quat']
    jidx = src['jidx']
    bi = rig.bindex

    # Target output periodic frames: 30 fps for smooth mocap motion
    n_per = max(24, int(round(dur * 30.0)))
    n_fr = n_per + 1

    # Precompute per-bone constant local alignment q_al and axis data
    al_map = {}
    swing_scale = float(st.get('swing_scale', 1.0))
    qmean_src = {}
    for tname, (sj, sc) in BONE_MAP.items():
        if tname not in bi:
            continue
        ti = bi[tname]
        t_pos = rig.pos[ti]
        t_tail = rig.bones[ti]['tail']
        d_t0 = t_tail - t_pos
        nrm_t = np.linalg.norm(d_t0)
        d_t0 = d_t0 / (nrm_t if nrm_t > 1e-9 else 1.0)
        si = jidx[sj]; ci = jidx[sc]
        d_s0 = rest_pos[ci] - rest_pos[si]
        d_s0 /= (np.linalg.norm(d_s0) + 1e-12)
        qs0 = _qnorm(rest_quat[si])
        # Two-axis frame alignment: y = bone axis, x = projected anatomical world reference.
        # Keeps target lateral X and front Z aligned with source at rest (no 180-deg shortest-arc flip).
        ref = np.array([0.0, 0.0, 1.0]) if tname.startswith(('UpperArm', 'LowerArm', 'Hand')) else np.array([1.0, 0.0, 0.0])
        B_t = _basis_from(d_t0, ref)
        B_sw_rest = _basis_from(d_s0, ref)
        Ms_local = _qmat(qs0).T @ B_sw_rest
        q_al = _mat_to_q(Ms_local @ B_t.T)
        al_map[tname] = (ti, si, q_al)
        if swing_scale != 1.0 and tname.startswith(('UpperArm', 'LowerArm')):
            qs_list = quat[:, si]
            ref_q = _qnorm(qs_list[0])
            m = np.zeros(4, dtype=np.float64)
            for qi in qs_list:
                qq = _qnorm(qi)
                if np.dot(qq, ref_q) < 0.0:
                    qq = -qq
                m += qq
            qmean_src[si] = _qnorm(m)

    # Source leg chain length for stride/bounce scaling
    L_leg_src = (np.linalg.norm(rest_pos[jidx['calf_l']] - rest_pos[jidx['thigh_l']]) +
                 np.linalg.norm(rest_pos[jidx['foot_l']] - rest_pos[jidx['calf_l']]))
    hip_l = rig.pos[bi['UpperLeg_L']]; knee_l = rig.pos[bi['LowerLeg_L']]; ank_l = rig.pos[bi['Foot_L']]
    L_leg_tgt = np.linalg.norm(knee_l - hip_l) + np.linalg.norm(ank_l - knee_l)
    s_scale = L_leg_tgt / max(1e-6, L_leg_src)

    hips_rest = rig.pos[bi['Hips']].copy()
    pel_rest_y = rest_pos[jidx['pelvis']][1]
    mean_pel_x = float(pos[:, jidx['pelvis'], 0].mean())
    mean_pel_z = float(pos[:, jidx['pelvis'], 2].mean())

    def sample_quat(t, idx):
        # periodic linear interpolation of source world quat at time t
        u = ((t % dur) / dur) * N
        i0 = int(math.floor(u)) % N
        i1 = (i0 + 1) % N
        f = u - math.floor(u)
        q0 = quat[i0, idx]; q1 = quat[i1, idx]
        if np.dot(q0, q1) < 0.0:
            q1 = -q1
        q = q0 + f * (q1 - q0)
        return _qnorm(q)

    def sample_vec(t, idx):
        u = ((t % dur) / dur) * N
        i0 = int(math.floor(u)) % N
        i1 = (i0 + 1) % N
        f = u - math.floor(u)
        return pos[i0, idx] * (1 - f) + pos[i1, idx] * f

    # Compute periodic local quats (n_per frames), then apply style arm rotation, then helpers, then closing frame
    lq_per = np.zeros((n_per, rig.nb, 4), dtype=np.float64)
    hips_arr = np.zeros((n_per, 3), dtype=np.float64)
    arm_out_rad = math.radians(st['arm_out_deg'])

    for k in range(n_per):
        t = dur * k / n_per
        wq_map = {}
        for tname, (ti, si, q_al) in al_map.items():
            qs = sample_quat(t, si)
            if si in qmean_src:
                qm = qmean_src[si]
                delta = _qmul(_qinv(qm), qs)
                qs = _qnorm(_qmul(qm, _slerp(_qid(), delta, swing_scale)))
            q_tw = _qnorm(_qmul(qs, q_al))
            wq_map[tname] = q_tw
        # Arm outward clearance: rigid whole-arm rotation around world Z axis left-multiplied on all arm world quats
        if abs(arm_out_rad) > 1e-6:
            for sfx, side in (('_L', 1), ('_R', -1)):
                qo = _qaxis((0, 0, 1), side * arm_out_rad)
                for prefix in ('UpperArm', 'LowerArm', 'Hand'):
                    bn = prefix + sfx
                    if bn in wq_map:
                        wq_map[bn] = _qnorm(_qmul(qo, wq_map[bn]))
        # Local quats via parent chain (rig.bones ordered parent-before-child)
        lq = np.tile(_qid(), (rig.nb, 1))
        wq_all = np.tile(_qid(), (rig.nb, 1))
        name2q = {bn: q for bn, q in wq_map.items()}
        for i in range(rig.nb):
            p = rig.parents[i]
            bn = rig.bones[i]['name']
            pw = wq_all[p] if p >= 0 else _qid()
            if bn in name2q:
                qw = _qnorm(name2q[bn])
                lq[i] = _qnorm(_qmul(_qinv(pw), qw))
                wq_all[i] = qw
            else:
                lq[i] = _qid()
                wq_all[i] = pw
        lq_per[k] = lq

        # Pelvis translation: in-place mean-centered x & z, bounce & base leg-bend from source y
        px = float(sample_vec(t, jidx['pelvis'])[0] - mean_pel_x) * s_scale * st['hip_sway_scale']
        py_raw = float(sample_vec(t, jidx['pelvis'])[1])
        # separate base offset vs bounce around source mean y
        py_mean_off = (src['pos'][:, jidx['pelvis'], 1].mean() - pel_rest_y) * s_scale * 0.7
        py_bounce = (py_raw - float(src['pos'][:, jidx['pelvis'], 1].mean())) * s_scale * st['bounce_scale']
        pz = float(sample_vec(t, jidx['pelvis'])[2] - mean_pel_z) * s_scale
        hips_arr[k] = hips_rest + np.array([px, py_mean_off + py_bounce, pz])

    # Gentle periodic quaternion smoothing (2 passes, alpha=0.25) on ring (exact loop preserved)
    for _ in range(2):
        old = lq_per.copy()
        for i in range(rig.nb):
            if rig.bones[i]['name'] not in BONE_MAP:
                continue
            for k in range(n_per):
                a = old[(k - 1) % n_per, i]; c = old[k, i]; b = old[(k + 1) % n_per, i]
                m1 = _slerp(a, b, 0.5)
                lq_per[k, i] = _slerp(c, m1, 0.25)

    # Ground-support lift computed from exact FK sole points on periodic frames
    fl = rig.cfg['leg']
    sole_pts = []
    for sfx, sgn in (('_L', 1), ('_R', -1)):
        an_r = np.array([sgn * fl['ankle'][0], fl['ankle'][1], fl['ankle'][2]], dtype=np.float64)
        fb = bi['Foot' + sfx]
        sole_pts.append((fb, an_r + np.array([0.0, -an_r[1], 0.072]), an_r + np.array([0.0, -an_r[1], -0.028]), an_r + np.array([0.0, -an_r[1], 0.03])))
    lifts = np.zeros(n_per, dtype=np.float64)
    knee_z = np.zeros(n_per, dtype=np.float64)
    for k in range(n_per):
        wt_k, wq_k = rig.fk(lq_per[k], hips_pos=hips_arr[k])
        sy = 999.0
        for fb, p1, p2, p3 in sole_pts:
            for pw in (p1, p2, p3):
                qd = wt_k[fb] + _qrot(wq_k[fb], pw - rig.pos[fb])
                if qd[1] < sy:
                    sy = float(qd[1])
        if sy < 0.004:
            lifts[k] = min(0.05, 0.004 - sy)
        # average forward knee displacement for Skirt_F follow
        hl = wt_k[bi['UpperLeg_L']]; hr = wt_k[bi['UpperLeg_R']]
        kl = wt_k[bi['LowerLeg_L']]; kr = wt_k[bi['LowerLeg_R']]
        knee_z[k] = max(0.0, float(kl[2] - hl[2]), float(kr[2] - hr[2]))
    for _ in range(3):
        lifts = 0.25 * np.roll(lifts, 1) + 0.5 * lifts + 0.25 * np.roll(lifts, -1)
    hips_arr[:, 1] += lifts

    # Assemble full n_fr arrays with exact loop closure
    lq_full = np.zeros((n_fr, rig.nb, 4), dtype=np.float64)
    lq_full[:n_per] = lq_per
    lq_full[n_per] = lq_full[0]
    # Hemisphere sign continuity along sequence (closing frame is exact copy of frame 0)
    for i in range(rig.nb):
        for k in range(1, n_fr):
            if np.dot(lq_full[k, i], lq_full[k - 1, i]) < 0.0:
                lq_full[k, i] = -lq_full[k, i]

    hips_full = np.zeros((n_fr, 3), dtype=np.float64)
    hips_full[:n_per] = hips_arr
    hips_full[n_per] = hips_full[0]

    # Add procedural Skirt & Hair local sway (local_q convention) on top of inherited parent motion.
    # Smooth skirt lift driven by forward knee displacement reduces leg-through-skirt poke-through.
    import rig_girls as rg  # local import avoids circular import at module load
    sk_fl = rig.cfg.get('skirt_flare', 1.0)
    # Compute knee forward lift array for skirt front follow (use pre-helper lq rotations before hair/skirt override)
    skirt_lift = np.zeros(n_per, dtype=np.float64)
    for k in range(n_per):
        wt_k, _ = rig.fk(lq_full[k], hips_pos=hips_full[k])
        fwd_l = max(0.0, float(wt_k[bi['LowerLeg_L']][2] - wt_k[bi['UpperLeg_L']][2]))
        fwd_r = max(0.0, float(wt_k[bi['LowerLeg_R']][2] - wt_k[bi['UpperLeg_R']][2]))
        skirt_lift[k] = min(14.0, max(fwd_l, fwd_r) * 150.0) * sk_fl
    for _ in range(2):
        skirt_lift = 0.25 * np.roll(skirt_lift, 1) + 0.5 * skirt_lift + 0.25 * np.roll(skirt_lift, -1)
    times = np.array([dur * k / n_per for k in range(n_fr)], dtype=np.float32)
    for k in range(n_fr):
        p = (k % n_per) / n_per
        w = 2.0 * math.pi * p
        lift_f = float(skirt_lift[k % n_per])
        lq_full[k][bi['Skirt_F']] = rg.qmul(rg.qx(-(2.0 * sk_fl + lift_f)), rg.qz(1.2 * math.sin(w)))
        lq_full[k][bi['Skirt_B']] = rg.qx(3.0 * sk_fl)
        lq_full[k][bi['Skirt_L']] = rg.qz(4.0 * sk_fl * (1.0 + 0.4 * math.sin(w)))
        lq_full[k][bi['Skirt_R']] = rg.qz(-4.0 * sk_fl * (1.0 + 0.4 * math.sin(w)))
        hs = rg.hair_local_sway(rig, t0x=2.5 * math.sin(w - 0.4), t1x=2.8 * math.sin(w - 0.8),
                                t2x=3.2 * math.sin(w - 1.2), t1z=1.8 * math.sin(w))
        for bn, qq in hs.items():
            if bn in bi:
                lq_full[k, bi[bn]] = qq

    rot_tracks = {}
    ident = np.array([0.0, 0.0, 0.0, 1.0])
    for i in range(rig.nb):
        arr = lq_full[:, i, :]
        if np.max(np.abs(arr - ident[None, :])) > 1e-4:
            rot_tracks[i] = arr.astype(np.float32)

    return {
        'name': name, 'duration': float(dur), 'times': times,
        'rot': rot_tracks, 'hips_pos': hips_full.astype(np.float32),
    }
