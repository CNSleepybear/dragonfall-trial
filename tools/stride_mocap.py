#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Stride (MIT, https://patch.gg/jakey/stride) standard motion retargeting for Silver Girls.

Source motion samples exported by tools/export_stride_sources.mjs (29 clips: official gaits (4),
standardActions (20), postureTakes (4), and Stride source Jump take (1)).
Retarget method reuses mocap_walk's proven two-axis orthonormal basis alignment (no 180-deg flips),
with per-clip stage adaptation:
  - Loop gaits/postures: planar drift removed (in-place cycles), Hips Y relative to source rest Hips,
    exact loop closure on final frame, circular sole-grounding lift.
  - Non-loop standard actions: Hips Y relative to source rest Hips minus smooth platform-height ramp
    (so climbs/step-ups/drops finish standing on the flat stage floor rather than floating or sinking);
    planar net drift removed (turn/vault/climb etc.) or lightly kept & centered around ring for
    sidestep/backstep. Non-loop clips play once and hold (`loop: false` extras -> ClipPlayer).
  - Finger chains driven with our 3-bone presets (relax / run loose curl / cat light grip on vault & climb).
"""
import os
import json
import math
import numpy as np

import mocap_walk as mw
import finger_pose as fp

HERE = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(HERE, 'stride_data')
NPZ_PATH = os.path.join(DATA_DIR, 'stride_sources.npz')
MANIFEST_PATH = os.path.join(DATA_DIR, 'stride_manifest.json')

# Target bone -> (source bone name, source child for bone axis, optional parent override for childless source bones)
BONE_MAP = {
    'Hips': ('Hips', 'Spine', None),
    'Spine': ('Spine1', 'Spine2', None),
    'Chest': ('Spine2', 'Neck', None),
    'Neck': ('Neck', 'Head', None),
    'Head': ('Head', None, 'Neck'),
    'UpperArm_L': ('LeftArm', 'LeftForeArm', None),
    'LowerArm_L': ('LeftForeArm', 'LeftHand', None),
    'Hand_L': ('LeftHand', None, 'LeftForeArm'),
    'UpperArm_R': ('RightArm', 'RightForeArm', None),
    'LowerArm_R': ('RightForeArm', 'RightHand', None),
    'Hand_R': ('RightHand', None, 'RightForeArm'),
    'UpperLeg_L': ('LeftUpLeg', 'LeftLeg', None),
    'LowerLeg_L': ('LeftLeg', 'LeftFoot', None),
    'Foot_L': ('LeftFoot', 'LeftToeBase', None),
    'UpperLeg_R': ('RightUpLeg', 'RightLeg', None),
    'LowerLeg_R': ('RightLeg', 'RightFoot', None),
    'Foot_R': ('RightFoot', 'RightToeBase', None),
}

_CACHE_SRC = None
_CACHE_BAKED = {}


def _smoothstep(x):
    x = np.clip(x, 0.0, 1.0)
    return x * x * (3.0 - 2.0 * x)


def import_from_json(json_path, npz_path=NPZ_PATH, manifest_path=MANIFEST_PATH):
    raw = json.load(open(json_path, encoding='utf-8'))
    arrays = {
        'joints': np.array(raw['joints']),
        'rest_pos': np.asarray(raw['rest_pos'], dtype=np.float32),
        'rest_quat': np.asarray(raw['rest_quat'], dtype=np.float32),
    }
    for c in raw['clips']:
        nm = c['name']
        arrays[f'{nm}__pos'] = np.asarray(c['pos'], dtype=np.float32)
        arrays[f'{nm}__quat'] = np.asarray(c['quat'], dtype=np.float32)
        arrays[f'{nm}__times'] = np.asarray(c['times'], dtype=np.float32)
    os.makedirs(os.path.dirname(npz_path), exist_ok=True)
    np.savez_compressed(npz_path, **arrays)
    json.dump(raw['manifest'], open(manifest_path, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
    print(f'wrote {npz_path} ({os.path.getsize(npz_path)/1024:.0f} KB) and {manifest_path} ({len(raw["manifest"])} clips)')


def _load_source():
    global _CACHE_SRC
    if _CACHE_SRC is None:
        z = np.load(NPZ_PATH)
        manifest = json.load(open(MANIFEST_PATH, encoding='utf-8'))
        joints = [str(x) for x in z['joints']]
        jidx = {n: i for i, n in enumerate(joints)}
        clips = {}
        for m in manifest:
            nm = m['name']
            clips[nm] = {
                'pos': z[f'{nm}__pos'].astype(np.float64),
                'quat': z[f'{nm}__quat'].astype(np.float64),
                'times': z[f'{nm}__times'].astype(np.float64),
                'meta': m,
            }
        _CACHE_SRC = {
            'joints': joints, 'jidx': jidx,
            'rest_pos': z['rest_pos'].astype(np.float64),
            'rest_quat': z['rest_quat'].astype(np.float64),
            'manifest': manifest, 'clips': clips,
        }
    return _CACHE_SRC


def get_stride_manifest():
    return list(_load_source()['manifest'])


def _finger_preset_for(name, meta):
    if name in ('st_run', 'st_sprint'):
        return 'run'
    if name in ('st_jump',):
        return 'run'
    if meta['kind'] in ('vault', 'climb'):
        return 'cat'
    return 'relax'


def retarget_clip(rig, name):
    src_all = _load_source()
    cl = src_all['clips'][name]
    meta = cl['meta']
    loop = bool(meta['loop'])
    dur = float(meta['duration'])
    pos = cl['pos']; quat = cl['quat']
    n_src = pos.shape[0]
    rest_pos = src_all['rest_pos']; rest_quat = src_all['rest_quat']
    jidx = src_all['jidx']
    bi = rig.bindex

    # Target bone index -> source alignment entry
    al_map = {}
    for tname, (sj, sc, sp_override) in BONE_MAP.items():
        if tname not in bi or sj not in jidx:
            continue
        ti = bi[tname]
        d_t0 = rig.bones[ti]['tail'] - rig.pos[ti]
        d_t0 = d_t0 / (np.linalg.norm(d_t0) + 1e-12)
        si = jidx[sj]
        qs0 = mw._qnorm(rest_quat[si])
        if sc is not None:
            d_s0 = rest_pos[jidx[sc]] - rest_pos[si]
        else:
            par_nm = sp_override
            d_s0 = rest_pos[si] - rest_pos[jidx[par_nm]]
        d_s0 = d_s0 / (np.linalg.norm(d_s0) + 1e-12)
        ref = np.array([0.0, 0.0, 1.0]) if tname.startswith(('UpperArm', 'LowerArm', 'Hand')) else np.array([1.0, 0.0, 0.0])
        B_t = mw._basis_from(d_t0, ref)
        B_sw_rest = mw._basis_from(d_s0, ref)
        Ms_local = mw._qmat(qs0).T @ B_sw_rest
        q_al = mw._mat_to_q(Ms_local @ B_t.T)
        al_map[tname] = (ti, si, q_al)

    # Leg length ratio
    L_leg_src = (np.linalg.norm(rest_pos[jidx['LeftLeg']] - rest_pos[jidx['LeftUpLeg']]) +
                 np.linalg.norm(rest_pos[jidx['LeftFoot']] - rest_pos[jidx['LeftLeg']]))
    hip_l = rig.pos[bi['UpperLeg_L']]; knee_l = rig.pos[bi['LowerLeg_L']]; ank_l = rig.pos[bi['Foot_L']]
    L_leg_tgt = np.linalg.norm(knee_l - hip_l) + np.linalg.norm(ank_l - knee_l)
    s_scale = L_leg_tgt / max(1e-6, L_leg_src)

    hips_rest = rig.pos[bi['Hips']].copy()
    hip_s_idx = jidx['Hips']
    rest_hy = float(rest_pos[hip_s_idx][1])
    plat_dy = float(meta.get('platform_dy', 0.0))

    is_turn = meta['kind'] == 'turn'
    is_side_back = name.startswith('st_sidestep') or name.startswith('st_backstep')
    arm_out_deg = 8.0 if name in ('st_run', 'st_sprint') else (10.0 if meta['kind'] in ('crouchDown', 'crouchIdle', 'crouchWalk', 'standUp') else (6.0 if meta['kind'] in ('vault', 'climb') else 6.5))
    arm_out_rad = float(np.radians(arm_out_deg))

    finger_pres = _finger_preset_for(name, meta)

    # For loops compute on n_per periodic frames then close exactly with copy of frame 0
    n_per = n_src - 1 if loop else n_src
    lq_per = np.zeros((n_per, rig.nb, 4), dtype=np.float64)
    hips_per = np.zeros((n_per, 3), dtype=np.float64)

    hx_all = pos[:, hip_s_idx, 0]; hy_all = pos[:, hip_s_idx, 1]; hz_all = pos[:, hip_s_idx, 2]
    mean_hx = float(hx_all[:n_per].mean()); mean_hz = float(hz_all[:n_per].mean())
    # exact drift between start and end sample
    if loop:
        drift_x = float(hx_all[-1] - hx_all[0])
        drift_z = float(hz_all[-1] - hz_all[0])
    else:
        drift_x = float(hx_all[-1] - hx_all[0])
        drift_z = float(hz_all[-1] - hz_all[0])

    for k in range(n_per):
        u = (k / n_per) if loop else (k / max(1, n_src - 1))
        wq_map = {}
        for tname, (ti, si, q_al) in al_map.items():
            qs = mw._qnorm(quat[k, si])
            q_tw = mw._qnorm(mw._qmul(qs, q_al))
            wq_map[tname] = q_tw
        for sfx, side in (('_L', 1), ('_R', -1)):
            qo = mw._qaxis((0, 0, 1), side * arm_out_rad)
            for prefix in ('UpperArm', 'LowerArm', 'Hand'):
                bn = prefix + sfx
                if bn in wq_map:
                    wq_map[bn] = mw._qnorm(mw._qmul(qo, wq_map[bn]))

        # Solve local quats from world chain: non-mapped bones keep local identity under parent world
        lq = np.tile(mw._qid(), (rig.nb, 1))
        wq_all = np.tile(mw._qid(), (rig.nb, 1))
        for i in range(rig.nb):
            p = rig.parents[i]
            pw = wq_all[p] if p >= 0 else mw._qid()
            bn = rig.bones[i]['name']
            if bn in wq_map:
                qw = wq_map[bn]
                lq[i] = mw._qnorm(mw._qmul(mw._qinv(pw), qw))
                wq_all[i] = qw
            else:
                lq[i] = mw._qid()
                wq_all[i] = pw

        # Finger presets (3-bone chains)
        p_f = u % 1.0
        for sfx in ('_L', '_R'):
            fq = fp.preset_side_local_q(rig, sfx, finger_pres, p_f)
            for bn, qv in fq.items():
                if bn in bi:
                    lq[bi[bn]] = mw._qnorm(qv)
        lq_per[k] = lq

        # Hips position adaptation
        hx = float(hx_all[k]); hy = float(hy_all[k]); hz = float(hz_all[k])
        if loop:
            # Exact in-place loop: detrend linear travel first, reference to start position (px=pz=0 at both u=0 and u=1).
            px = (hx - hx_all[0] - u * drift_x) * s_scale * 0.85
            pz = (hz - hz_all[0] - u * drift_z) * s_scale * 0.85
            py_off = (hy - rest_hy) * s_scale
        else:
            if is_turn:
                px = (hx - hx_all[0] - u * drift_x) * s_scale * 0.6
                pz = (hz - hz_all[0] - u * drift_z) * s_scale * 0.6
            elif is_side_back:
                # modest lateral step centered around ring center
                px = ((hx - (hx_all[0] + 0.5 * drift_x)) * 0.35) * s_scale
                pz = ((hz - (hz_all[0] + 0.5 * drift_z)) * 0.35) * s_scale
            else:
                px = (hx - hx_all[0] - u * drift_x) * s_scale * 0.8
                pz = (hz - hz_all[0] - u * drift_z) * s_scale * 0.8
            # Compensate platform elevation only in the second half so pull-up arc stays visible on flat stage
            ramp = float(_smoothstep((u - 0.5) / 0.5))
            py_off = (hy - rest_hy - ramp * plat_dy) * s_scale
        hips_per[k] = hips_rest + np.array([px, py_off, pz])

    # Gentle temporal smoothing on mapped body bones (preserve loop ring for loops)
    body_indices = [v[0] for v in al_map.values()]
    arm_indices = [ti for tn, (ti, _, _) in al_map.items() if tn.startswith(('UpperArm', 'LowerArm', 'Hand'))]
    for _ in range(2):
        old = lq_per.copy()
        for i in arm_indices:
            for k in range(n_per):
                if loop:
                    a = old[(k - 1) % n_per, i]; b = old[(k + 1) % n_per, i]
                    m1 = mw._slerp(a, b, 0.5)
                    lq_per[k, i] = mw._slerp(old[k, i], m1, 0.32)
                elif 0 < k < n_per - 1:
                    a = old[k - 1, i]; b = old[k + 1, i]
                    m1 = mw._slerp(a, b, 0.5)
                    lq_per[k, i] = mw._slerp(old[k, i], m1, 0.32)
    for _ in range(1):
        old = lq_per.copy()
        for i in body_indices:
            for k in range(n_per):
                if loop:
                    a = old[(k - 1) % n_per, i]; b = old[(k + 1) % n_per, i]
                    m1 = mw._slerp(a, b, 0.5)
                    lq_per[k, i] = mw._slerp(old[k, i], m1, 0.18)
                elif 0 < k < n_per - 1:
                    a = old[k - 1, i]; b = old[k + 1, i]
                    m1 = mw._slerp(a, b, 0.5)
                    lq_per[k, i] = mw._slerp(old[k, i], m1, 0.18)

    # SLERP max-step limiter (0.50 rad/frame at 30 fps ~ 28.6 deg) forward & backward so no joint snaps
    max_step = 0.50
    for i in body_indices:
        qs = lq_per[:, i, :].copy()
        for direction in ('fwd', 'bwd', 'fwd'):
            rng_k = range(1, n_per) if direction != 'bwd' else range(n_per - 2, -1, -1)
            for k in rng_k:
                kp = k - 1 if direction != 'bwd' else k + 1
                qp = qs[kp]; qc = qs[k].copy()
                if np.dot(qp, qc) < 0.0:
                    qc = -qc
                d = float(np.clip(np.dot(qp, qc), -1.0, 1.0))
                th = 2.0 * math.acos(d)
                if th > max_step:
                    t = max_step / th
                    # slerp from qp toward qc by t
                    sin_th = math.sin(th)
                    if sin_th > 1e-8:
                        qs[k] = (math.sin((1 - t) * th) / sin_th) * qp + (math.sin(t * th) / sin_th) * qc
                    else:
                        qs[k] = (1 - t) * qp + t * qc
                    qs[k] /= max(1e-12, np.linalg.norm(qs[k]))
        lq_per[:, i, :] = qs

    # Sole grounding lift computed on exact FK sole points (2 iterations for tight floor contact)
    fl = rig.cfg['leg']
    sole_pts = []
    for sfx, sgn in (('_L', 1), ('_R', -1)):
        an_r = np.array([sgn * fl['ankle'][0], fl['ankle'][1], fl['ankle'][2]], dtype=np.float64)
        fb = bi['Foot' + sfx]
        sole_pts.append((fb, an_r + np.array([0.0, -an_r[1], 0.072]), an_r + np.array([0.0, -an_r[1], -0.028]), an_r + np.array([0.0, -an_r[1], 0.03])))

    total_lifts = np.zeros(n_per, dtype=np.float64)
    for _it in range(2):
        lifts = np.zeros(n_per, dtype=np.float64)
        for k in range(n_per):
            wt_k, wq_k = rig.fk(lq_per[k], hips_pos=hips_per[k] + np.array([0.0, total_lifts[k], 0.0]))
            sy = 999.0
            for fb, p1, p2, p3 in sole_pts:
                for pw in (p1, p2, p3):
                    qd = wt_k[fb] + mw._qrot(wq_k[fb], pw - rig.pos[fb])
                    if qd[1] < sy:
                        sy = float(qd[1])
            floor_y = 0.004
            if sy < floor_y:
                lifts[k] = min(0.22, floor_y - sy)
        if loop:
            for _ in range(3):
                lifts = 0.25 * np.roll(lifts, 1) + 0.5 * lifts + 0.25 * np.roll(lifts, -1)
        else:
            for _ in range(2):
                sm = lifts.copy()
                sm[1:-1] = 0.25 * lifts[:-2] + 0.5 * lifts[1:-1] + 0.25 * lifts[2:]
                lifts = sm
        total_lifts += lifts
    hips_per[:, 1] += total_lifts
    if loop:
        xz_r = np.sqrt(hips_per[:, 0] ** 2 + hips_per[:, 2] ** 2).max()
        assert float(xz_r) < 0.35, f'{name} loop XZ excursion too large: {xz_r:.3f}m (check detrend)'

    n_fr = (n_per + 1) if loop else n_src
    lq_full = np.zeros((n_fr, rig.nb, 4), dtype=np.float64)
    hips_full = np.zeros((n_fr, 3), dtype=np.float64)
    lq_full[:n_per] = lq_per
    hips_full[:n_per] = hips_per
    if loop:
        lq_full[n_per] = lq_full[0]
        hips_full[n_per] = hips_full[0]
        times = np.array([dur * k / n_per for k in range(n_fr)], dtype=np.float32)
    else:
        lq_full = lq_per.copy()
        hips_full = hips_per.copy()
        times = np.array([dur * k / max(1, n_fr - 1) for k in range(n_fr)], dtype=np.float32)

    # Hair & skirt follow (reuses validated mocap_walk / mocap_run sway functions; never stiff helmet hair)
    import rig_girls as rg
    sk_fl = float(rig.cfg.get('skirt_flare', 1.0))
    bi_map = rig.bindex
    kind_m = meta['kind']
    gname = meta['name']
    # Precompute forward knee lift for skirt front follow
    knee_lift_arr = np.zeros(n_fr, dtype=np.float64)
    for k in range(n_fr):
        wt_k, _ = rig.fk(lq_full[k], hips_pos=hips_full[k].astype(np.float64))
        fwd_l = max(0.0, float(wt_k[bi_map['LowerLeg_L']][2] - wt_k[bi_map['UpperLeg_L']][2]))
        fwd_r = max(0.0, float(wt_k[bi_map['LowerLeg_R']][2] - wt_k[bi_map['UpperLeg_R']][2]))
        knee_lift_arr[k] = max(fwd_l, fwd_r)
    if loop and n_per > 1:
        for _ in range(2):
            kl = knee_lift_arr.copy()
            for k in range(n_per):
                kl[k] = 0.25 * knee_lift_arr[(k - 1) % n_per] + 0.5 * knee_lift_arr[k] + 0.25 * knee_lift_arr[(k + 1) % n_per]
            knee_lift_arr[:n_per] = kl[:n_per]
    else:
        for _ in range(2):
            kl = knee_lift_arr.copy()
            kl[1:-1] = 0.25 * knee_lift_arr[:-2] + 0.5 * knee_lift_arr[1:-1] + 0.25 * knee_lift_arr[2:]
            knee_lift_arr = kl

    is_walk_like = gname in ('st_walk', 'st_crouchWalk')
    is_run_like = gname in ('st_run', 'st_sprint')
    is_idle_like = gname in ('st_idle', 'st_crouchIdle')
    for k in range(n_fr):
        u = (k / n_per) if loop else (k / max(1, n_fr - 1))
        # for loops p is periodic so frame n_per equals frame 0 exactly
        p = (k % n_per) / n_per if loop else u
        w = 2.0 * math.pi * p
        # envelope for non-loop clips so hair/skirt settle smoothly at start and end (no snap on hold)
        env = 1.0 if loop else float(_smoothstep(u / 0.18) * _smoothstep((1.0 - u) / 0.22))
        lift_f = float(knee_lift_arr[k])

        if is_run_like:
            sc = 1.12 if gname == 'st_sprint' else 1.0
            # skirt follows knees like mocap_run
            if 'Skirt_F' in bi_map:
                lq_full[k][bi_map['Skirt_F']] = rg.qmul(rg.qx(-(4.0 * sk_fl + min(22.0, lift_f * 150.0) * sk_fl)), rg.qz(2.0 * math.sin(w)))
            if 'Skirt_B' in bi_map:
                lq_full[k][bi_map['Skirt_B']] = rg.qx(4.5 * sk_fl)
            if 'Skirt_L' in bi_map:
                lq_full[k][bi_map['Skirt_L']] = rg.qz(4.5 * sk_fl * (1.0 + 0.3 * math.sin(w)))
            if 'Skirt_R' in bi_map:
                lq_full[k][bi_map['Skirt_R']] = rg.qz(-4.5 * sk_fl * (1.0 - 0.3 * math.sin(w)))
            hs = rg.hair_local_sway(rig, t0x=(14.0 + 8.0 * math.sin(2 * w)) * sc, t1x=(12.0 + 10.0 * math.sin(2 * w - 0.5)) * sc,
                                    t2x=(14.0 + 12.0 * math.cos(2 * w - 0.7)) * sc, t1z=3.5 * sc * math.sin(w), t2z=4.0 * sc * math.cos(w))
        elif is_walk_like:
            fl = min(14.0, lift_f * 150.0) * sk_fl
            if 'Skirt_F' in bi_map:
                lq_full[k][bi_map['Skirt_F']] = rg.qmul(rg.qx(-(2.0 * sk_fl + fl)), rg.qz(1.2 * math.sin(w)))
            if 'Skirt_B' in bi_map:
                lq_full[k][bi_map['Skirt_B']] = rg.qx(3.0 * sk_fl)
            if 'Skirt_L' in bi_map:
                lq_full[k][bi_map['Skirt_L']] = rg.qz(4.0 * sk_fl * (1.0 + 0.4 * math.sin(w)))
            if 'Skirt_R' in bi_map:
                lq_full[k][bi_map['Skirt_R']] = rg.qz(-4.0 * sk_fl * (1.0 + 0.4 * math.sin(w)))
            hs = rg.hair_local_sway(rig, t0x=3.2 * math.sin(w - 0.4), t1x=3.6 * math.sin(w - 0.8),
                                    t2x=4.2 * math.sin(w - 1.2), t1z=2.2 * math.sin(w))
        elif is_idle_like and loop:
            hs = rg.hair_local_sway(rig, t0x=2.2 * math.sin(w - 0.3), t1x=2.5 * math.sin(w - 0.6),
                                    t2x=3.0 * math.sin(w - 0.9), t1z=1.2 * math.sin(w))
        else:
            # Non-loop or non-gait clips: gentle motion-coupled bounce scaled by envelope
            base_amp = 10.0 if kind_m in ('vault', 'climb', 'jump', 'drop') else (6.0 if kind_m in ('turn', 'sidestep', 'backstep') else 4.0)
            amp = base_amp * env
            hs = rg.hair_local_sway(rig, t0x=amp * math.sin(2 * w - 0.4) + 0.4 * base_amp * env,
                                    t1x=0.9 * amp * math.sin(2 * w - 0.9),
                                    t2x=1.1 * amp * math.sin(2 * w - 1.4), t1z=0.3 * amp * math.sin(w))
        for bn, qq in hs.items():
            if bn in bi_map:
                lq_full[k, bi_map[bn]] = rg.qnorm(qq)

    if loop and n_fr > 1:
        # exact loop closure on hair/skirt frame n_per as well (re-apply frame 0 after hair/skirt follow)
        lq_full[n_per] = lq_full[0]
        hips_full[n_per] = hips_full[0]

    # Hemisphere sign continuity along sequence
    for i in range(rig.nb):
        for k in range(1, n_fr):
            if np.dot(lq_full[k, i], lq_full[k - 1, i]) < 0.0:
                lq_full[k, i] = -lq_full[k, i]

    rot = {}
    for i in range(rig.nb):
        arr = lq_full[:, i, :]
        ident = np.array([0.0, 0.0, 0.0, 1.0])
        if np.max(np.abs(arr - ident[None, :])) > 1e-5:
            rot[i] = arr.astype(np.float32)

    return {
        'name': name, 'label': meta['label'], 'duration': float(dur), 'times': times,
        'rot': rot, 'hips_pos': hips_full.astype(np.float32), 'loop': bool(loop),
        '_lq_full': lq_full,
    }


def get_baked_stride_clips(gid, rig):
    key = (int(gid), int(rig.nb))
    if key not in _CACHE_BAKED:
        src = _load_source()
        out = []
        for m in src['manifest']:
            res = retarget_clip(rig, m['name'])
            res.pop('_lq_full', None)
            out.append(res)
        _CACHE_BAKED[key] = out
    return _CACHE_BAKED[key]


if __name__ == '__main__':
    import sys
    import rig_girls as rg
    if '--import-json' in sys.argv:
        jp = sys.argv[sys.argv.index('--import-json') + 1]
        import_from_json(jp)
    src = _load_source()
    print(f'Stride source manifest: {len(src["manifest"])} clips')
    for gid in range(1, 6):
        rig = rg.RigDef(rg.CHAR_CFG[gid])
        baked = get_baked_stride_clips(gid, rig)
        max_step = 0.0
        min_sole = 999.0
        max_loop_err = 0.0
        for r in baked:
            lq = np.tile(mw._qid(), (len(r['times']), rig.nb, 1))
            for bi_idx, qarr in r['rot'].items():
                lq[:, bi_idx, :] = qarr
            # max adjacent local joint step
            for i in range(rig.nb):
                q0 = lq[:-1, i]; q1 = lq[1:, i]
                dot = np.clip(np.abs(np.sum(q0 * q1, axis=1)), 0, 1)
                ang = 2 * np.degrees(np.arccos(dot))
                max_step = max(max_step, float(ang.max()) / 180 * np.pi)
            if r['loop']:
                q_a = lq[0]; q_b = lq[-1]
                dot = np.clip(np.abs(np.sum(q_a * q_b, axis=1)), 0, 1)
                max_loop_err = max(max_loop_err, float((2 * np.degrees(np.arccos(dot))).max()))
            # sole min y check via fk
            for k in range(0, len(r['times']), max(1, len(r['times']) // 10)):
                wt, wq = rig.fk(lq[k], hips_pos=r['hips_pos'][k].astype(np.float64))
                fl = rig.cfg['leg']
                for sfx, sgn in (('_L', 1), ('_R', -1)):
                    an_r = np.array([sgn * fl['ankle'][0], fl['ankle'][1], fl['ankle'][2]], dtype=np.float64)
                    fb = rig.bindex['Foot' + sfx]
                    for pw in (an_r + np.array([0.0, -an_r[1], 0.072]), an_r + np.array([0.0, -an_r[1], -0.028])):
                        qd = wt[fb] + mw._qrot(wq[fb], pw - rig.pos[fb])
                        min_sole = min(min_sole, float(qd[1]))
        print(f'girl{gid}: baked {len(baked)} stride clips, max local step={max_step:.3f} rad ({np.degrees(max_step):.1f} deg), max loop closure err={max_loop_err:.4f} deg, sampled min sole y={min_sole*1000:.1f} mm')
