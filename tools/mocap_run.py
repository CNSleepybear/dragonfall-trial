#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CC0 'run' mocap retargeting using the same two-axis orthonormal basis alignment
proven in mocap_walk.py (no single-vector shortest-arc leg flips). Loads run_sources.npz
(run-anime / run-female / jog, CC0 license in mocap_data/LICENSE-CC0.MD).
Independent from mocap_walk so walk output stays bit-identical.
"""
import os
import math
import numpy as np

import mocap_walk as mw
import finger_pose

RUN_NPZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'mocap_data', 'run_sources.npz')
SOURCE_NAME = 'run-anime'
STYLE_RUN = {
    'arm_out_deg': 4.0,       # small arm clearance; mocap pump arms close to torso without chest clipping
    'hip_sway_scale': 0.85,
    'bounce_scale': 1.05,
    'swing_scale': 1.05,
    'crouch_offset_scale': 0.30,  # base hip crouch from source mean drop; bounce handled by bounce_scale
}

_RUN_CACHE = None


def _load_run():
    global _RUN_CACHE
    if _RUN_CACHE is None:
        z = np.load(RUN_NPZ)
        _RUN_CACHE = {}
        names = set(k.split('__')[0] for k in z.files if '__' in k)
        for nm in names:
            joints = [str(x) for x in z[f'{nm}__joints']]
            _RUN_CACHE[nm] = {
                'joints': joints, 'jidx': {n: i for i, n in enumerate(joints)},
                'pos': z[f'{nm}__pos'].astype(np.float64),
                'quat': z[f'{nm}__quat'].astype(np.float64),
                'rest_pos': z[f'{nm}__rest_pos'].astype(np.float64),
                'rest_quat': z[f'{nm}__rest_quat'].astype(np.float64),
                'dur': float(z[f'{nm}__dur']),
            }
    return _RUN_CACHE


def sample_mocap_run(rig, solver, name, duration, fps=24, source_name=None, style=None):
    src_name = source_name or SOURCE_NAME
    st = dict(STYLE_RUN)
    if style:
        st.update(style)
    src = _load_run()[src_name]
    dur = src['dur']
    N = src['pos'].shape[0]
    pos, quat, rest_pos, rest_quat = src['pos'], src['quat'], src['rest_pos'], src['rest_quat']
    jidx = src['jidx']
    bi = rig.bindex

    n_per = max(30, int(round(dur * 36.0)))
    n_fr = n_per + 1

    # Two-axis basis alignment identical in construction to mocap_walk (q_al = Ms_local @ B_t.T)
    al_map = {}
    swing_scale = float(st.get('swing_scale', 1.0))
    qmean_src = {}
    for tname, (sj, sc) in mw.BONE_MAP.items():
        if tname not in bi or sj not in jidx or sc not in jidx:
            continue
        ti = bi[tname]
        d_t0 = rig.bones[ti]['tail'] - rig.pos[ti]
        d_t0 = d_t0 / max(1e-9, float(np.linalg.norm(d_t0)))
        si, ci = jidx[sj], jidx[sc]
        d_s0 = rest_pos[ci] - rest_pos[si]
        d_s0 = d_s0 / max(1e-12, float(np.linalg.norm(d_s0)))
        qs0 = mw._qnorm(rest_quat[si])
        ref = np.array([0.0, 0.0, 1.0]) if tname.startswith(('UpperArm', 'LowerArm', 'Hand')) else np.array([1.0, 0.0, 0.0])
        B_t = mw._basis_from(d_t0, ref)
        B_sw_rest = mw._basis_from(d_s0, ref)
        Ms_local = mw._qmat(qs0).T @ B_sw_rest
        q_al = mw._mat_to_q(Ms_local @ B_t.T)
        al_map[tname] = (ti, si, q_al)
        if swing_scale != 1.0 and tname.startswith(('UpperArm', 'LowerArm')):
            qs_list = quat[:, si]
            ref_q = mw._qnorm(qs_list[0])
            m = np.zeros(4)
            for qi in qs_list:
                qq = mw._qnorm(qi)
                if np.dot(qq, ref_q) < 0:
                    qq = -qq
                m += qq
            qmean_src[si] = mw._qnorm(m)

    L_leg_src = (np.linalg.norm(rest_pos[jidx['calf_l']] - rest_pos[jidx['thigh_l']]) +
                 np.linalg.norm(rest_pos[jidx['foot_l']] - rest_pos[jidx['calf_l']]))
    hip_l = rig.pos[bi['UpperLeg_L']]; knee_l = rig.pos[bi['LowerLeg_L']]; ank_l = rig.pos[bi['Foot_L']]
    L_leg_tgt = np.linalg.norm(knee_l - hip_l) + np.linalg.norm(ank_l - knee_l)
    s_scale = L_leg_tgt / max(1e-6, L_leg_src)

    hips_rest = rig.pos[bi['Hips']].copy()
    pel_rest_y = rest_pos[jidx['pelvis']][1]
    mean_pel_y = float(pos[:, jidx['pelvis'], 1].mean())
    mean_pel_x = float(pos[:, jidx['pelvis'], 0].mean())
    mean_pel_z = float(pos[:, jidx['pelvis'], 2].mean())

    def sample_quat(t, idx):
        u = ((t % dur) / dur) * N
        i0 = int(math.floor(u)) % N; i1 = (i0 + 1) % N
        f = u - math.floor(u)
        q0, q1 = quat[i0, idx], quat[i1, idx]
        if np.dot(q0, q1) < 0:
            q1 = -q1
        return mw._qnorm(q0 + f * (q1 - q0))

    def sample_vec(t, idx):
        u = ((t % dur) / dur) * N
        i0 = int(math.floor(u)) % N; i1 = (i0 + 1) % N
        f = u - math.floor(u)
        return pos[i0, idx] * (1 - f) + pos[i1, idx] * f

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
                delta = mw._qmul(mw._qinv(qm), qs)
                qs = mw._qnorm(mw._qmul(qm, mw._slerp(mw._qid(), delta, swing_scale)))
            wq_map[tname] = mw._qnorm(mw._qmul(qs, q_al))
        if abs(arm_out_rad) > 1e-6:
            for sfx, side in (('_L', 1), ('_R', -1)):
                qo = mw._qaxis((0, 0, 1), side * arm_out_rad)
                for prefix in ('UpperArm', 'LowerArm', 'Hand'):
                    bn = prefix + sfx
                    if bn in wq_map:
                        wq_map[bn] = mw._qnorm(mw._qmul(qo, wq_map[bn]))
        lq = np.tile(mw._qid(), (rig.nb, 1))
        wq_all = np.tile(mw._qid(), (rig.nb, 1))
        for i in range(rig.nb):
            p = rig.parents[i]
            bn = rig.bones[i]['name']
            pw = wq_all[p] if p >= 0 else mw._qid()
            if bn in wq_map:
                qw = wq_map[bn]
                lq[i] = mw._qnorm(mw._qmul(mw._qinv(pw), qw))
                wq_all[i] = qw
            else:
                wq_all[i] = pw
        # Energetic loose running fist finger local quats (cupped hands, natural swing)
        fp = finger_pose.preset_side_local_q(rig, '_L', 'run', k / n_per)
        fp.update(finger_pose.preset_side_local_q(rig, '_R', 'run', k / n_per))
        for bn, qq in fp.items():
            if bn in bi:
                lq[bi[bn]] = mw._qnorm(qq)
        lq_per[k] = lq

        px = float(sample_vec(t, jidx['pelvis'])[0] - mean_pel_x) * s_scale * st['hip_sway_scale']
        py_raw = float(sample_vec(t, jidx['pelvis'])[1])
        py_off = (mean_pel_y - pel_rest_y) * s_scale * st['crouch_offset_scale'] + (py_raw - mean_pel_y) * s_scale * st['bounce_scale']
        pz = float(sample_vec(t, jidx['pelvis'])[2] - mean_pel_z) * s_scale
        hips_arr[k] = hips_rest + np.array([px, py_off, pz])

    # Light periodic smoothing on BONE_MAP chains only (fingers kept smooth analytic)
    for _ in range(2):
        old = lq_per.copy()
        for i in range(rig.nb):
            if rig.bones[i]['name'] not in mw.BONE_MAP:
                continue
            for k in range(n_per):
                a, c, b = old[(k - 1) % n_per, i], old[k, i], old[(k + 1) % n_per, i]
                lq_per[k, i] = mw._slerp(c, mw._slerp(a, b, 0.5), 0.25)

    # Ground support pass: prevent sole penetration on support phase; gentle settle so stance foot touches ground
    fl = rig.cfg['leg']
    sole_pts = []
    for sfx, sgn in (('_L', 1), ('_R', -1)):
        an_r = np.array([sgn * fl['ankle'][0], fl['ankle'][1], fl['ankle'][2]], dtype=np.float64)
        fb = bi['Foot' + sfx]
        sole_pts.append((fb, [an_r + np.array([0.0, -an_r[1], 0.072]), an_r + np.array([0.0, -an_r[1], -0.028]), an_r + np.array([0.0, -an_r[1], 0.03])]))
    sole_min = np.zeros(n_per)
    knee_z = np.zeros(n_per)
    for k in range(n_per):
        wt_k, wq_k = rig.fk(lq_per[k], hips_pos=hips_arr[k])
        sy = 999.0
        for fb, pts in sole_pts:
            for pw in pts:
                qd = wt_k[fb] + mw._qrot(wq_k[fb], pw - rig.pos[fb])
                if qd[1] < sy:
                    sy = float(qd[1])
        sole_min[k] = sy
        hl, hr = wt_k[bi['UpperLeg_L']], wt_k[bi['UpperLeg_R']]
        kl, kr = wt_k[bi['LowerLeg_L']], wt_k[bi['LowerLeg_R']]
        knee_z[k] = max(0.0, float(kl[2] - hl[2]), float(kr[2] - hr[2]))
    # Support-foot grounding: pull lower foot sole to ~5mm for energetic grounded run, with exact floor safety
    corr = np.clip(0.005 - sole_min, -0.12, 0.10)
    hips_arr[:, 1] += corr
    # Exact safety: recompute min sole after smoothing and guarantee >= 0.001 (no ground penetration)
    for k in range(n_per):
        wt_k, wq_k = rig.fk(lq_per[k], hips_pos=hips_arr[k])
        sy = min(float((wt_k[fb] + mw._qrot(wq_k[fb], pw - rig.pos[fb]))[1]) for fb, pts in sole_pts for pw in pts)
        if sy < 0.001:
            hips_arr[k, 1] += (0.001 - sy)

    lq_full = np.zeros((n_fr, rig.nb, 4), dtype=np.float64)
    lq_full[:n_per] = lq_per
    lq_full[n_per] = lq_full[0]
    for i in range(rig.nb):
        for k in range(1, n_fr):
            if np.dot(lq_full[k, i], lq_full[k - 1, i]) < 0:
                lq_full[k, i] = -lq_full[k, i]

    hips_full = np.zeros((n_fr, 3), dtype=np.float64)
    hips_full[:n_per] = hips_arr
    hips_full[n_per] = hips_full[0]

    # Skirt & hair follow tuned for run energy
    import rig_girls as rg
    sk_fl = rig.cfg.get('skirt_flare', 1.0)
    times = np.array([dur * k / n_per for k in range(n_fr)], dtype=np.float32)
    for k in range(n_fr):
        p = (k % n_per) / n_per
        w = 2.0 * math.pi * p
        lift_f = max(0.0, float(knee_z[k % n_per]))
        lq_full[k][bi['Skirt_F']] = rg.qmul(rg.qx(-(4.0 * sk_fl + min(22.0, lift_f * 150.0) * sk_fl)), rg.qz(2.0 * math.sin(w)))
        lq_full[k][bi['Skirt_B']] = rg.qx(4.5 * sk_fl)
        lq_full[k][bi['Skirt_L']] = rg.qz(4.5 * sk_fl * (1.0 + 0.3 * math.sin(w)))
        lq_full[k][bi['Skirt_R']] = rg.qz(-4.5 * sk_fl * (1.0 - 0.3 * math.sin(w)))
        hs = rg.hair_local_sway(rig, t0x=14.0 + 8.0 * math.sin(2 * w), t1x=12.0 + 10.0 * math.sin(2 * w - 0.5),
                                t2x=14.0 + 12.0 * math.cos(2 * w - 0.7), t1z=3.5 * math.sin(w), t2z=4.0 * math.cos(w))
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
        '_lq_full': lq_full, 'source': src_name,
    }


def analyze_run(rig, res):
    lq = res['_lq_full']
    n_fr = lq.shape[0]
    max_step = {}
    for bn in ('UpperLeg_L', 'LowerLeg_L', 'UpperLeg_R', 'LowerLeg_R', 'UpperArm_L', 'UpperArm_R'):
        i = rig.bindex[bn]
        steps = []
        for k in range(1, n_fr):
            d = abs(float(np.dot(lq[k, i], lq[k - 1, i])))
            steps.append(math.degrees(2.0 * math.acos(min(1.0, d))))
        max_step[bn] = round(max(steps), 1)
    # local twist around bone rest direction (y axis of bone local frame) after removing swing? Measure roll component around local bone axis:
    # bone rest local vector axis is (tail-pos)/|.| in node local frame -> express lq rotation axis component along bone rest dir
    twist_range = {}
    for bn in ('UpperLeg_L', 'LowerLeg_L', 'UpperLeg_R', 'LowerLeg_R'):
        i = rig.bindex[bn]
        ax = mw._qrot  # placeholder replaced below
        v = rig.bones[i]['tail'] - rig.pos[i]
        v = v / np.linalg.norm(v)
        angs = []
        for k in range(n_fr):
            q = mw._qnorm(lq[k, i])
            # twist quaternion about v: projection of vector part on v
            vp = np.array([q[0], q[1], q[2]])
            tw = np.dot(vp, v)
            qt = np.array([tw * v[0], tw * v[1], tw * v[2], q[3]])
            qt /= np.linalg.norm(qt)
            angs.append(math.degrees(2.0 * math.atan2(qt[:3] @ v, qt[3])))
        # wrap range around circular mean
        mean_a = math.degrees(math.atan2(np.mean(np.sin(np.radians(angs))), np.mean(np.cos(np.radians(angs)))))
        devs = [((a - mean_a + 180) % 360) - 180 for a in angs]
        twist_range[bn] = (round(min(devs), 1), round(max(devs), 1))
    # sole heights from FK
    wt_all = []
    sole_lo, sole_hi = [], []
    fl = rig.cfg['leg']
    for k in range(n_fr):
        wt_k, wq_k = rig.fk(lq[k], hips_pos=res['hips_pos'][k])
        ys = []
        for sfx, sgn in (('_L', 1), ('_R', -1)):
            an_r = np.array([sgn * fl['ankle'][0], fl['ankle'][1], fl['ankle'][2]])
            fb = rig.bindex['Foot' + sfx]
            for off in (np.array([0, -an_r[1], 0.072]), np.array([0, -an_r[1], -0.028])):
                ys.append((wt_k[fb] + mw._qrot(wq_k[fb], an_r + off - rig.pos[fb]))[1])
        sole_lo.append(min(ys)); sole_hi.append(max(ys))
    return {
        'source': res.get('source'), 'dur': round(res['duration'], 4), 'n_per': n_fr - 1,
        'max_frame_step_deg': max_step, 'twist_range_deg': twist_range,
        'sole_min_y': round(float(min(sole_lo)), 4), 'sole_max_minY': round(float(max(sole_lo)), 4),
        'hips_y_range': [round(float(res['hips_pos'][:, 1].min()), 4), round(float(res['hips_pos'][:, 1].max()), 4)],
        'loop_err': float(np.max(np.abs(lq[0] - lq[-1]))),
    }


if __name__ == '__main__':
    import sys
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import rig_girls as rg
    for gid in (1, 2, 4):
        rig = rg.RigDef(rg.CHAR_CFG[gid])
        solver = rg.PoseSolver(rig)
        for src in ('run-anime', 'run-female', 'jog'):
            res = sample_mocap_run(rig, solver, 'run', 0.78, source_name=src)
            m = analyze_run(rig, res)
            print(f'g{gid} {src}:', m)
