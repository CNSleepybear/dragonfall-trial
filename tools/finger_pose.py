#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Finger local-quaternion pose presets supporting 3-bone (or legacy 2-bone) chains.

All bone nodes have identity rest rotation in Hand bind space. spec per finger is
(spread_deg, mcp_flex_deg, extra_flex_deg): bone0 flexes by mcp_flex_deg and the extra
flexion (PIP+DIP total) is distributed evenly over bones 1..n-1 so cumulative flexion
along the chain is [mcp, mcp + extra/(n-1), ..., mcp + extra]. For n=3 a (sp,50,80) spec
gives cumulative flexion ~[50, 90, 130] deg across three joints (~40 deg each), forming
smooth rounded arcs instead of one sharp midpoint kink.
"""
import math
import numpy as np
import rig_girls as rg

F_NAMES = ('Thumb', 'Index', 'Middle', 'Ring', 'Pinky')


def _nrm(v):
    v = np.asarray(v, dtype=np.float64)
    return v / max(1e-12, float(np.linalg.norm(v)))


def _finger_bones(rig, fn, sfx):
    out = []
    k = 0
    while rig.bindex.get(f'{fn}{k}{sfx}') is not None:
        out.append(rig.bindex[f'{fn}{k}{sfx}'])
        k += 1
    return out


def _q_angle_deg(q):
    return math.degrees(2.0 * math.acos(min(1.0, abs(float(q[3])))))


def hand_rest_frame(rig, sfx):
    bi = rig.bindex
    d_list = []
    for fn in F_NAMES:
        b0 = bi[fn + '0' + sfx]
        p0 = rig.pos[b0]
        p1 = rig.bones[b0]['tail']
        d_list.append(_nrm(p1 - p0))
    d_mean = _nrm(np.mean([d_list[i] for i in range(1, 5)], axis=0))
    u_lat = rig.pos[bi['Index0' + sfx]] - rig.pos[bi['Pinky0' + sfx]]
    u_lat = u_lat - np.dot(u_lat, d_mean) * d_mean
    u_lat = _nrm(u_lat)
    cr = np.cross(d_mean, u_lat)
    n_palm = _nrm(cr if sfx == '_L' else -cr)
    return d_mean, u_lat, n_palm


def finger_chain_local_q(rig, sfx, spec):
    """spec per finger:
      - 3-tuple (sp_deg, c_mcp, c_extra): legacy cumulative-endpoint spec, local joint angles
        [c_mcp, c_extra/(n_b-1), ...].
      - 4-tuple (sp_deg, j0, j1, j2): EXPLICIT local joint flexion angles on bones 0,1,2
        (anatomical MCP, PIP, DIP degrees). Bone 0 also gets spread sp_deg around a_sp.
    """
    _, u_lat, n_palm = hand_rest_frame(rig, sfx)
    out = {}
    for fn in F_NAMES:
        if fn not in spec:
            continue
        bones = _finger_bones(rig, fn, sfx)
        if not bones:
            continue
        entry = spec[fn]
        sp_deg = entry[0]
        n_b = len(bones)
        if len(entry) >= 4:
            locals_deg = [entry[1 + min(k, len(entry) - 2)] for k in range(n_b)]
        else:
            c_mcp, c_extra = entry[1], entry[2]
            locals_deg = [c_mcp] + [c_extra / max(1, n_b - 1)] * (n_b - 1)

        b_first = bones[0]
        d0 = _nrm(rig.bones[b_first]['tail'] - rig.pos[b_first])
        a_flex = _nrm(np.cross(d0, n_palm))
        a_sp = _nrm(np.cross(d0, u_lat))
        q_sp = rg.qaxis(a_sp, sp_deg) if abs(sp_deg) > 1e-6 else rg.qid()

        for k, b in enumerate(bones):
            ang = locals_deg[k]
            q_f = rg.qaxis(a_flex, ang) if abs(ang) > 1e-6 else rg.qid()
            lq = rg.qmul(q_f, q_sp) if k == 0 else q_f
            out[f'{fn}{k}{sfx}'] = rg.qnorm(lq)
    return out


def straight_align_q(rig, sfx, targets):
    """Align every bone of finger fn along target unit direction t_des (sequential local quats)."""
    out = {}
    for fn, t_des in targets.items():
        t_des = _nrm(t_des)
        bones = _finger_bones(rig, fn, sfx)
        Q_parent = rg.qid()
        for b in bones:
            d_rest = _nrm(rig.bones[b]['tail'] - rig.bones[b]['pos'])
            # local rotation lq applied under parent world rotation Q_parent maps rest dir via Q_new = Q_parent * lq
            # compute lq = qfromvecs(d_rest, qrot(qinv(Q_parent), t_des)) -> Q_new = Q_parent * lq aligns d_rest to t_des exactly
            lq = rg.qnorm(rg.qfromvecs(d_rest, rg.qrot(rg.qinv(Q_parent), t_des)))
            if not hasattr(rig, '_inv_bindex'):
                rig._inv_bindex = {v: k for k, v in rig.bindex.items()}
            bname = rig._inv_bindex[b]
            out[bname] = lq
            Q_parent = rg.qmul(Q_parent, lq)
    return out


def peace_right_local_q(rig, sfx, half_deg=12.5):
    d_mean, u_lat, n_palm = hand_rest_frame(rig, sfx)
    th = math.radians(half_deg)
    tI = math.cos(th) * d_mean + math.sin(th) * u_lat
    tM = math.cos(th) * d_mean - math.sin(th) * u_lat
    out = straight_align_q(rig, sfx, {'Index': tI, 'Middle': tM})
    out.update(finger_chain_local_q(rig, sfx, {
        'Ring': (0.0, 62.0, 52.0, 34.0), 'Pinky': (1.5, 64.0, 54.0, 36.0),
        'Thumb': (-4.0, 12.0, 12.0, 8.0),
    }))
    return out


def preset_side_local_q(rig, sfx, preset, p=0.0):
    w = 2.0 * math.pi * p
    if preset == 'peace_R':
        return peace_right_local_q(rig, sfx, 12.5)
    elif preset == 'cat':
        spec = {
            'Index': (0.0, 38.0, 32.0, 22.0), 'Middle': (0.0, 40.0, 34.0, 23.0),
            'Ring': (0.5, 42.0, 35.0, 24.0), 'Pinky': (1.0, 44.0, 37.0, 25.0),
            'Thumb': (-2.0, 12.0, 12.0, 8.0),
        }
    elif preset == 'run':
        pulse = 2.0 * math.sin(2.0 * w)
        spec = {
            'Index': (0.0, 32.0 + pulse, 28.0 + pulse, 20.0), 'Middle': (0.0, 34.0 + pulse, 30.0 + pulse, 21.0),
            'Ring': (0.5, 36.0 + pulse, 32.0 + pulse, 22.0), 'Pinky': (1.5, 38.0 + pulse, 34.0 + pulse, 24.0),
            'Thumb': (-2.0, 12.0, 12.0, 8.0),
        }
    elif preset == 'open':
        spec = {
            'Index': (-2.0, 6.0, 10.0, 5.0), 'Middle': (0.0, 7.0, 11.0, 5.0),
            'Ring': (2.0, 9.0, 13.0, 6.0), 'Pinky': (4.0, 11.0, 15.0, 7.0), 'Thumb': (3.0, 4.0, 5.0, 4.0),
        }
    else:  # relax: natural loose hand C-curve (MCP, PIP, DIP local degrees)
        spec = {
            'Index': (0.0, 28.0, 25.0, 16.0), 'Middle': (0.0, 30.0, 27.0, 17.0),
            'Ring': (0.5, 32.0, 28.0, 18.0), 'Pinky': (1.0, 35.0, 30.0, 20.0), 'Thumb': (0.0, 7.0, 7.0, 5.0),
        }
    return finger_chain_local_q(rig, sfx, spec)


def apply_clip_fingers(rig, clip_name, p, local_q_dict):
    if clip_name == 'walk':
        local_q_dict.update(preset_side_local_q(rig, '_L', 'relax', p))
        local_q_dict.update(preset_side_local_q(rig, '_R', 'relax', p))
        return
    if clip_name == 'peace':
        local_q_dict.update(preset_side_local_q(rig, '_R', 'peace_R', p))
        local_q_dict.update(preset_side_local_q(rig, '_L', 'cat', p))
    elif clip_name == 'run':
        local_q_dict.update(preset_side_local_q(rig, '_L', 'run', p))
        local_q_dict.update(preset_side_local_q(rig, '_R', 'run', p))
    elif clip_name == 'wave':
        local_q_dict.update(preset_side_local_q(rig, '_L', 'relax', p))
        local_q_dict.update(preset_side_local_q(rig, '_R', 'open', p))
    else:
        local_q_dict.update(preset_side_local_q(rig, '_L', 'relax', p))
        local_q_dict.update(preset_side_local_q(rig, '_R', 'relax', p))


if __name__ == '__main__':
    for gid in range(1, 6):
        rig = rg.RigDef(rg.CHAR_CFG[gid])
        for sfx in ('_L', '_R'):
            d_mean, u_lat, n_palm = hand_rest_frame(rig, sfx)
            spec = {fn: (0.0, 85.0, 85.0) for fn in F_NAMES}
            spec['Thumb'] = (0.0, 45.0, 45.0)
            lq_map = finger_chain_local_q(rig, sfx, spec)
            lq = np.tile(rg.qid(), (rig.nb, 1))
            for bn, q in lq_map.items():
                lq[rig.bindex[bn]] = q
            wt, wq = rig.fk(lq)
            min_b0_proj = 1.0
            max_local_err = 0.0
            for fn in F_NAMES:
                bones = _finger_bones(rig, fn, sfx)
                n_b = len(bones)
                c_mcp = 45.0 if fn == 'Thumb' else 85.0
                c_extra = 45.0 if fn == 'Thumb' else 85.0
                exp_locals = [c_mcp] + [c_extra / max(1, n_b - 1)] * (n_b - 1)
                for k, b in enumerate(bones):
                    bname = f'{fn}{k}{sfx}'
                    lq_ang = _q_angle_deg(lq_map[bname])
                    max_local_err = max(max_local_err, abs(lq_ang - exp_locals[k]))
                    if k == 0:
                        d_rest = _nrm(rig.bones[b]['tail'] - rig.bones[b]['pos'])
                        v_dir = _nrm(rg.qrot(wq[b], d_rest))
                        min_b0_proj = min(min_b0_proj, float(np.dot(v_dir - d_rest, n_palm)))
            assert max_local_err < 0.5, f'g{gid}{sfx} local angle err {max_local_err:.3f} deg'
            vq = preset_side_local_q(rig, '_R', 'peace_R')
            lqv = np.tile(rg.qid(), (rig.nb, 1))
            for bn, q in vq.items():
                lqv[rig.bindex[bn]] = q
            wtv, wqv = rig.fk(lqv)
            bI_last = _finger_bones(rig, 'Index', '_R')[-1]
            bM_last = _finger_bones(rig, 'Middle', '_R')[-1]
            dI_v = rg.qrot(wqv[bI_last], _nrm(rig.bones[bI_last]['tail'] - rig.bones[bI_last]['pos']))
            dM_v = rg.qrot(wqv[bM_last], _nrm(rig.bones[bM_last]['tail'] - rig.bones[bM_last]['pos']))
            ang_v = math.degrees(math.acos(float(np.clip(np.dot(dI_v, dM_v), -1, 1))))
            assert min_b0_proj > 0.12 and 19.0 < ang_v < 31.0, f'g{gid}{sfx} flex/V fail: b0={min_b0_proj:.3f} V={ang_v:.2f}'
            print(f'g{gid}{sfx} OK bones/finger={len(_finger_bones(rig, "Index", sfx))} b0 palmward proj={min_b0_proj:.3f} V angle={ang_v:.2f} deg (total nb={rig.nb})')
