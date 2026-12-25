#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Dragonfall Silver Girls — local rigging, skinning and animation baker.

Takes the static Hunyuan GLBs in assets/silver-girls/girl{1..5}.glb (A-pose) and writes
rigged GLBs with standard glTF 2.0 skins (JOINTS_0 / WEIGHTS_0 / inverseBindMatrices),
a measured humanoid + skirt + hair skeleton, and 12 baked looping animations.

No Blender required. Pure numpy + scipy.sparse + PIL.
"""
import os
import sys
import json
import math
import struct
import io
import time
import numpy as np
from PIL import Image, ImageDraw
from scipy.sparse import coo_matrix, diags
from scipy.sparse.csgraph import dijkstra as cs_dijkstra, connected_components

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) + '/../tools')
# Reuse read_glb / read_accessor from scratch pack_glb if present, else local impl below.
SCR = r'C:/Users/Administrator/AppData/Local/Temp/dragonfall-lab-scratch'
if os.path.exists(os.path.join(SCR, 'pack_glb.py')):
    sys.path.insert(0, SCR)
    from pack_glb import read_glb, read_accessor
else:
    def read_glb(path):
        raw = open(path, 'rb').read()
        jlen = struct.unpack_from('<I', raw, 12)[0]
        j = json.loads(raw[20:20 + jlen].decode('utf-8'))
        off = 20 + jlen
        blen = struct.unpack_from('<I', raw, off)[0]
        return j, raw[off + 8:off + 8 + blen]

    def read_accessor(j, b, idx):
        a = j['accessors'][idx]
        bv = j['bufferViews'][a['bufferView']]
        ct = a['componentType']
        cb = {5126: 4, 5123: 2, 5125: 4, 5121: 1}[ct]
        nc = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]
        st = bv.get('byteStride', cb * nc)
        base = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
        fmt = {5126: 'f', 5123: 'H', 5125: 'I', 5121: 'B'}[ct]
        out = np.zeros((a['count'], nc), dtype=np.float32)
        for i in range(a['count']):
            for c in range(nc):
                out[i, c] = struct.unpack_from('<' + fmt, b, base + i * st + c * cb)[0]
        return out

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
OUT_DIR = os.path.join(SCR, 'rigged-glb')
os.makedirs(OUT_DIR, exist_ok=True)


# ---------------------------------------------------------------------------
# Quaternion helpers — convention (x, y, z, w), matching Three.js & glTF.
# ---------------------------------------------------------------------------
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


def qrot(q, v):
    v = np.asarray(v, dtype=np.float64)
    qv = np.asarray(q[:3], dtype=np.float64)
    w = q[3]
    t = 2.0 * np.cross(qv, v)
    return v + w * t + np.cross(qv, t)


def qaxis(axis, deg):
    a = np.asarray(axis, dtype=np.float64)
    n = np.linalg.norm(a)
    if n < 1e-12:
        return qid()
    a = a / n
    r = math.radians(deg) * 0.5
    s = math.sin(r)
    return np.array([a[0] * s, a[1] * s, a[2] * s, math.cos(r)], dtype=np.float64)


def qx(deg): return qaxis((1, 0, 0), deg)
def qy(deg): return qaxis((0, 1, 0), deg)
def qz(deg): return qaxis((0, 0, 1), deg)


def qeuler_xyz(rx=0.0, ry=0.0, rz=0.0):
    """Same convention as Three Euler 'XYZ': R = Rx * Ry * Rz."""
    return qmul(qmul(qx(rx), qy(ry)), qz(rz))


def mat_to_quat(M):
    """Row-major 3x3 rotation matrix -> (x,y,z,w) unit quaternion."""
    m00, m01, m02 = M[0, 0], M[0, 1], M[0, 2]
    m10, m11, m12 = M[1, 0], M[1, 1], M[1, 2]
    m20, m21, m22 = M[2, 0], M[2, 1], M[2, 2]
    tr = m00 + m11 + m22
    if tr > 0.0:
        S = math.sqrt(tr + 1.0) * 2.0
        w = 0.25 * S
        x = (m21 - m12) / S
        y = (m02 - m20) / S
        z = (m10 - m01) / S
    elif (m00 > m11) and (m00 > m22):
        S = math.sqrt(1.0 + m00 - m11 - m22) * 2.0
        w = (m21 - m12) / S
        x = 0.25 * S
        y = (m01 + m10) / S
        z = (m02 + m20) / S
    elif m11 > m22:
        S = math.sqrt(1.0 + m11 - m00 - m22) * 2.0
        w = (m02 - m20) / S
        x = (m01 + m10) / S
        y = 0.25 * S
        z = (m12 + m21) / S
    else:
        S = math.sqrt(1.0 + m22 - m00 - m11) * 2.0
        w = (m10 - m01) / S
        x = (m02 + m20) / S
        y = (m12 + m21) / S
        z = 0.25 * S
    return qnorm(np.array([x, y, z, w], dtype=np.float64))


def basis_quat(dir_vec, hinge_ref, rest_dir, rest_hinge):
    """Local rotation matrix mapping rest basis -> target basis (dir, hinge) without twist drift.
    Both bases expressed in the same parent local frame."""
    b1 = nrm(dir_vec)
    h = hinge_ref - b1 * float(np.dot(hinge_ref, b1))
    if np.linalg.norm(h) < 1e-6:
        h = rest_hinge - b1 * float(np.dot(rest_hinge, b1))
    h = nrm(h)
    b2 = nrm(np.cross(h, b1))
    r1 = nrm(rest_dir)
    rh = rest_hinge - r1 * float(np.dot(rest_hinge, r1))
    rh = nrm(rh)
    r2 = nrm(np.cross(rh, r1))
    B_tar = np.column_stack([b1, b2, h])
    B_rest = np.column_stack([r1, r2, rh])
    M = B_tar @ B_rest.T
    return mat_to_quat(M)


def qfromvecs(a, b):
    a = np.asarray(a, dtype=np.float64)
    b = np.asarray(b, dtype=np.float64)
    a = a / (np.linalg.norm(a) + 1e-12)
    b = b / (np.linalg.norm(b) + 1e-12)
    d = float(np.dot(a, b))
    if d > 1.0 - 1e-9:
        return qid()
    if d < -1.0 + 1e-7:
        # 180 deg: pick orthogonal axis
        up = np.array([1.0, 0.0, 0.0]) if abs(a[0]) < 0.9 else np.array([0.0, 1.0, 0.0])
        ax = np.cross(a, up)
        ax /= np.linalg.norm(ax)
        return qaxis(ax, 180.0)
    ax = np.cross(a, b)
    q = np.array([ax[0], ax[1], ax[2], 1.0 + d], dtype=np.float64)
    return qnorm(q)


def qslerp(a, b, t):
    a = np.asarray(a, dtype=np.float64)
    b = np.asarray(b, dtype=np.float64)
    if np.dot(a, b) < 0.0:
        b = -b
    d = float(np.dot(a, b))
    if d > 0.9995:
        q = a + t * (b - a)
        return qnorm(q)
    th0 = math.acos(max(-1.0, min(1.0, d)))
    th = th0 * t
    b2 = qnorm(b - a * d)
    return qnorm(a * math.cos(th) + b2 * math.sin(th))


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0 + 1e-12), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def eval_keys(keys, p):
    """Cyclic smooth interpolation of keyframes [(p_i, value), ...] for p in [0,1)."""
    p = p % 1.0
    ks = sorted(keys, key=lambda kv: kv[0])
    ps = np.array([k[0] for k in ks], dtype=np.float64)
    vs = np.array([k[1] for k in ks], dtype=np.float64)
    # extend cyclically
    ps_ext = np.concatenate([[ps[-1] - 1.0], ps, [ps[0] + 1.0]])
    if vs.ndim == 1:
        vs_ext = np.concatenate([[vs[-1]], vs, [vs[0]]])
    else:
        vs_ext = np.vstack([vs[-1:], vs, vs[:1]])
    idx = np.searchsorted(ps_ext, p, side='right') - 1
    idx = max(0, min(len(ps_ext) - 2, idx))
    p0, p1 = ps_ext[idx], ps_ext[idx + 1]
    v0, v1 = vs_ext[idx], vs_ext[idx + 1]
    t = (p - p0) / max(1e-9, (p1 - p0))
    s = t * t * (3.0 - 2.0 * t)
    if v0.ndim == 0:
        return float(v0 + (v1 - v0) * s)
    return v0 + (v1 - v0) * s


def nrm(v):
    v = np.asarray(v, dtype=np.float64)
    n = np.linalg.norm(v)
    return v / n if n > 1e-12 else v


# ---------------------------------------------------------------------------
# Closest point on 3D polyline segments (vectorized over N vertices)
# ---------------------------------------------------------------------------
def polyline_param_dist(P, pts):
    """For each point in P (N,3), return arc-length s, min distance d, segment index seg."""
    N = len(P)
    best_d2 = np.full(N, np.inf)
    best_s = np.zeros(N)
    best_seg = np.zeros(N, dtype=np.int32)
    cum = 0.0
    for k in range(len(pts) - 1):
        a = np.asarray(pts[k], dtype=np.float64)
        b = np.asarray(pts[k + 1], dtype=np.float64)
        ab = b - a
        L2 = float(np.dot(ab, ab)) + 1e-12
        L = math.sqrt(L2)
        t = np.clip(((P - a) @ ab) / L2, 0.0, 1.0)
        proj = a[None, :] + t[:, None] * ab[None, :]
        d2 = np.sum((P - proj) ** 2, axis=1)
        m = d2 < best_d2
        best_d2[m] = d2[m]
        best_s[m] = cum + t[m] * L
        best_seg[m] = k
        cum += L
    return best_s, np.sqrt(best_d2), best_seg, cum


# ---------------------------------------------------------------------------
# Per-character measured skeleton & anatomy configuration (GLB local meters).
# Axes: +X = screen right (character's LEFT), +Y = up, +Z = front (face direction).
# ---------------------------------------------------------------------------
CHAR_CFG = {
    1: {
        'gid': 1, 'name': 'Viola',
        'hips': (0, 0.570, 0.0), 'spine': (0, 0.655, 0.0), 'chest': (0, 0.760, 0.0),
        'neck': (0, 0.895, 0.005), 'head': (0, 0.950, 0.008), 'head_top': (0, 1.10, 0.01),
        'arm': {'sh': (0.086, 0.860, 0.008), 'el': (0.150, 0.758, 0.012), 'wr': (0.224, 0.650, 0.030), 'tip': (0.258, 0.608, 0.036)},
        'leg': {'hip': (0.060, 0.545, 0.0), 'knee': (0.068, 0.305, -0.005), 'ankle': (0.075, 0.075, -0.012), 'toe': (0.075, 0.020, 0.052)},
        'arm_r': 0.060, 'hand_r': 0.048, 'leg_r': 0.046,
        'skirt': {'waist_y': 0.635, 'hem_y': 0.510, 'hip_share_min': 0.22},
        'hair_chains': [
            {'names': ('Hair_Back_0', 'Hair_Back_1'), 'side': 0, 'pts': [(0, 1.04, -0.07), (0, 0.82, -0.10), (0, 0.63, -0.11)], 'rad': 0.075},
            {'names': ('Hair_Side_L_0', 'Hair_Side_L_1'), 'side': 1, 'pts': [(0.095, 1.03, -0.02), (0.13, 0.85, -0.03), (0.165, 0.70, -0.04)], 'rad': 0.040},
            {'names': ('Hair_Side_R_0', 'Hair_Side_R_1'), 'side': -1, 'pts': [(-0.095, 1.03, -0.02), (-0.13, 0.85, -0.03), (-0.165, 0.70, -0.04)], 'rad': 0.040},
        ],
        'leg_swing': 1.0, 'skirt_flare': 1.0, 'head_y_ref': 0.95,
    },
    2: {
        'gid': 2, 'name': 'Lux',
        'hips': (0, 0.580, 0.0), 'spine': (0, 0.680, 0.0), 'chest': (0, 0.785, 0.0),
        'neck': (0, 0.920, 0.008), 'head': (0, 0.975, 0.01), 'head_top': (0, 1.13, 0.01),
        'arm': {'sh': (0.082, 0.875, 0.008), 'el': (0.130, 0.772, 0.014), 'wr': (0.192, 0.684, 0.024), 'tip': (0.244, 0.624, 0.030)},
        'leg': {'hip': (0.058, 0.540, 0.0), 'knee': (0.085, 0.235, -0.005), 'ankle': (0.086, 0.075, -0.012), 'toe': (0.086, 0.025, 0.052)},
        'arm_r': 0.068, 'hand_r': 0.046, 'leg_r': 0.049,
        'skirt': {'waist_y': 0.625, 'hem_y': 0.335, 'hip_share_min': 0.16},
        'hair_chains': [
            {'names': ('Hair_Side_L_0', 'Hair_Side_L_1'), 'side': 1, 'pts': [(0.10, 1.09, -0.015), (0.132, 0.96, -0.015), (0.135, 0.845, -0.012)], 'rad': 0.052},
            {'names': ('Hair_Side_R_0', 'Hair_Side_R_1'), 'side': -1, 'pts': [(-0.10, 1.09, -0.015), (-0.132, 0.96, -0.015), (-0.135, 0.845, -0.012)], 'rad': 0.052},
        ],
        'leg_swing': 0.88, 'skirt_flare': 1.25, 'head_y_ref': 0.975,
    },
    3: {
        'gid': 3, 'name': 'Akari',
        'hips': (0, 0.575, 0.0), 'spine': (0, 0.660, 0.0), 'chest': (0, 0.770, 0.0),
        'neck': (0, 0.925, 0.005), 'head': (0, 0.975, 0.008), 'head_top': (0, 1.13, 0.01),
        'arm': {'sh': (0.088, 0.885, 0.008), 'el': (0.155, 0.775, 0.010), 'wr': (0.234, 0.665, 0.012), 'tip': (0.296, 0.632, 0.016)},
        'leg': {'hip': (0.060, 0.535, 0.0), 'knee': (0.070, 0.225, 0.0), 'ankle': (0.070, 0.065, -0.012), 'toe': (0.070, 0.022, 0.055)},
        'arm_r': 0.052, 'hand_r': 0.044, 'leg_r': 0.045,
        'skirt': {'waist_y': 0.620, 'hem_y': 0.320, 'hip_share_min': 0.16},
        'hair_chains': [
            {'names': ('Hair_Back_0', 'Hair_Back_1'), 'side': 0, 'pts': [(0, 1.03, -0.075), (0, 0.91, -0.105), (0, 0.78, -0.11)], 'rad': 0.072},
            {'names': ('Hair_Side_L_0', 'Hair_Side_L_1'), 'side': 1, 'pts': [(0.092, 1.03, -0.025), (0.118, 0.90, -0.035), (0.122, 0.78, -0.04)], 'rad': 0.040},
            {'names': ('Hair_Side_R_0', 'Hair_Side_R_1'), 'side': -1, 'pts': [(-0.092, 1.03, -0.025), (-0.118, 0.90, -0.035), (-0.122, 0.78, -0.04)], 'rad': 0.040},
        ],
        'leg_swing': 0.86, 'skirt_flare': 1.15, 'head_y_ref': 0.975,
    },
    4: {
        'gid': 4, 'name': 'Cyan',
        'hips': (0, 0.585, 0.0), 'spine': (0, 0.680, 0.0), 'chest': (0, 0.800, 0.0),
        'neck': (0, 0.945, 0.005), 'head': (0, 0.995, 0.008), 'head_top': (0, 1.13, 0.01),
        'arm': {'sh': (0.086, 0.895, 0.006), 'el': (0.152, 0.772, 0.008), 'wr': (0.220, 0.642, 0.010), 'tip': (0.272, 0.590, 0.016)},
        'leg': {'hip': (0.058, 0.545, 0.0), 'knee': (0.064, 0.322, 0.0), 'ankle': (0.068, 0.068, -0.012), 'toe': (0.068, 0.022, 0.052)},
        'arm_r': 0.055, 'hand_r': 0.046, 'leg_r': 0.043,
        'skirt': {'waist_y': 0.640, 'hem_y': 0.555, 'hip_share_min': 0.32},
        'hair_chains': [],
        'leg_swing': 1.0, 'skirt_flare': 0.8, 'head_y_ref': 0.995,
    },
    5: {
        'gid': 5, 'name': 'Luna',
        'hips': (0, 0.600, 0.0), 'spine': (0, 0.685, 0.0), 'chest': (0, 0.790, 0.0),
        'neck': (0, 0.935, 0.0), 'head': (0, 0.985, 0.008), 'head_top': (0, 1.14, 0.01),
        'arm': {'sh': (0.090, 0.885, 0.010), 'el': (0.162, 0.766, 0.014), 'wr': (0.242, 0.646, 0.022), 'tip': (0.286, 0.620, 0.028)},
        'leg': {'hip': (0.060, 0.555, 0.0), 'knee': (0.068, 0.215, -0.005), 'ankle': (0.068, 0.075, -0.01), 'toe': (0.068, 0.022, 0.052)},
        'arm_r': 0.075, 'hand_r': 0.046, 'leg_r': 0.043,
        'skirt': {'waist_y': 0.680, 'hem_y': 0.330, 'hip_share_min': 0.15},
        'hair_chains': [
            {'names': ('Hair_Back_0', 'Hair_Back_1'), 'side': 0, 'pts': [(0, 1.05, -0.065), (0, 0.90, -0.10), (0, 0.72, -0.115)], 'rad': 0.075},
            {'names': ('Hair_Side_L_0', 'Hair_Side_L_1'), 'side': 1, 'pts': [(0.095, 1.04, -0.015), (0.13, 0.88, -0.025), (0.15, 0.72, -0.03)], 'rad': 0.042},
            {'names': ('Hair_Side_R_0', 'Hair_Side_R_1'), 'side': -1, 'pts': [(-0.095, 1.04, -0.015), (-0.13, 0.88, -0.025), (-0.15, 0.72, -0.03)], 'rad': 0.042},
        ],
        'leg_swing': 0.58, 'skirt_flare': 0.85, 'head_y_ref': 0.985,
    },
}


# ---------------------------------------------------------------------------
# Skeleton construction
# ---------------------------------------------------------------------------
class RigDef:
    def __init__(self, cfg):
        self.cfg = cfg
        self.bones = []  # list of dict {name, parent(idx), pos(np3), tail(np3)}
        self.bindex = {}

        def add(name, parent_name, pos, tail=None):
            par = self.bindex[parent_name] if parent_name else -1
            idx = len(self.bones)
            self.bones.append({'name': name, 'parent': par, 'pos': np.array(pos, dtype=np.float64),
                               'tail': np.array(tail if tail is not None else pos, dtype=np.float64)})
            self.bindex[name] = idx
            return idx

        H = cfg['hips']
        add('Root', None, (0.0, 0.0, 0.0), H)
        add('Hips', 'Root', H, cfg['spine'])
        add('Spine', 'Hips', cfg['spine'], cfg['chest'])
        add('Chest', 'Spine', cfg['chest'], cfg['neck'])
        add('Neck', 'Chest', cfg['neck'], cfg['head'])
        add('Head', 'Neck', cfg['head'], cfg['head_top'])

        for side_key, suffix in ((1, '_L'), (-1, '_R')):
            a = cfg['arm']
            sh = (side_key * a['sh'][0], a['sh'][1], a['sh'][2])
            el = (side_key * a['el'][0], a['el'][1], a['el'][2])
            wr = (side_key * a['wr'][0], a['wr'][1], a['wr'][2])
            tip = (side_key * a['tip'][0], a['tip'][1], a['tip'][2])
            add('UpperArm' + suffix, 'Chest', sh, el)
            add('LowerArm' + suffix, 'UpperArm' + suffix, el, wr)
            add('Hand' + suffix, 'LowerArm' + suffix, wr, tip)

            lg = cfg['leg']
            hp = (side_key * lg['hip'][0], lg['hip'][1], lg['leg_z'] if 'leg_z' in lg else lg['hip'][2])
            kn = (side_key * lg['knee'][0], lg['knee'][1], lg['knee'][2])
            an = (side_key * lg['ankle'][0], lg['ankle'][1], lg['ankle'][2])
            to = (side_key * lg['toe'][0], lg['toe'][1], lg['toe'][2])
            add('UpperLeg' + suffix, 'Hips', hp, kn)
            add('LowerLeg' + suffix, 'UpperLeg' + suffix, kn, an)
            add('Foot' + suffix, 'LowerLeg' + suffix, an, to)
            add('Toe' + suffix, 'Foot' + suffix, to, (to[0], to[1], to[2] + 0.04))

        sk = cfg['skirt']
        wy = sk['waist_y'] - 0.01
        add('Skirt_F', 'Hips', (0.0, wy, 0.045), (0.0, sk['hem_y'], sk['hem_r'] if 'hem_r' in sk else 0.14))
        add('Skirt_B', 'Hips', (0.0, wy, -0.045), (0.0, sk['hem_y'], -0.15))
        add('Skirt_L', 'Hips', (0.05, wy, 0.0), (0.16, sk['hem_y'], 0.0))
        add('Skirt_R', 'Hips', (-0.05, wy, 0.0), (-0.16, sk['hem_y'], 0.0))

        for hc in cfg['hair_chains']:
            p0, p1, p2 = hc['pts']
            n0, n1 = hc['names']
            # Both bones parented under Head? Better: b1 child of b0 for chain follow-through!
            par_bone = 'Head'
            add(n0, 'Head', p0, p1)
            add(n1, n0, p1, p2)

        # Finger chains (Thumb/Index/Middle/Ring/Pinky, _L/_R): 3 bones per finger when 4 control points given (else 2).
        # Appended AFTER hair chains so all legacy bone indices stay unchanged and
        # existing canonical (N,4) weights remain index-compatible.
        fj_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'finger_joints.json')
        if os.path.exists(fj_path):
            with open(fj_path, encoding='utf-8') as _ffj:
                _fj_all = json.load(_ffj)
            _fj = _fj_all.get(str(cfg.get('gid', 0)), {})
            for sfx in ('_L', '_R'):
                _fj_side = _fj.get(sfx, {})
                for fn in ('Thumb', 'Index', 'Middle', 'Ring', 'Pinky'):
                    if fn not in _fj_side:
                        continue
                    _pts = _fj_side[fn]
                    if len(_pts) >= 4:
                        # Three-bone phalanx chain: MCP (fn0) -> PIP (fn1) -> DIP (fn2)
                        _p0, _pa, _pb, _p2 = _pts[0], _pts[1], _pts[2], _pts[3]
                        add(fn + '0' + sfx, 'Hand' + sfx, _p0, _pa)
                        add(fn + '1' + sfx, fn + '0' + sfx, _pa, _pb)
                        add(fn + '2' + sfx, fn + '1' + sfx, _pb, _p2)
                    else:
                        _p0, _p1, _p2 = _pts
                        add(fn + '0' + sfx, 'Hand' + sfx, _p0, _p1)
                        add(fn + '1' + sfx, fn + '0' + sfx, _p1, _p2)

        self.nb = len(self.bones)
        self.pos = np.array([b['pos'] for b in self.bones])
        self.parents = np.array([b['parent'] for b in self.bones], dtype=np.int32)
        self.local_rest_t = np.zeros((self.nb, 3))
        for i in range(self.nb):
            p = self.parents[i]
            self.local_rest_t[i] = self.pos[i] - self.pos[p] if p >= 0 else self.pos[i]

    def idx(self, name):
        return self.bindex.get(name, -1)

    def local_quats_from_world(self, world_q):
        """world_q: dict name->quat (world orientation delta vs rest, since rest world rot = I).
        Returns local_q array (nb,4). Unspecified bones inherit parent world rotation (local I)."""
        lq = np.tile(qid(), (self.nb, 1))
        wq = np.tile(qid(), (self.nb, 1))
        for i in range(self.nb):
            p = self.parents[i]
            name = self.bones[i]['name']
            if name in world_q:
                q_w = qnorm(world_q[name])
                parent_w = wq[p] if p >= 0 else qid()
                lq[i] = qnorm(qmul(qinv(parent_w), q_w))
                wq[i] = q_w
            else:
                lq[i] = qid()
                wq[i] = wq[p] if p >= 0 else qid()
        return lq, wq

    def fk(self, lq, hips_pos=None):
        """Compute world positions and world rotations of bone origins given local quats (nb,4).
        hips_pos: optional override of Hips model-space position (Root stays at origin)."""
        t = np.zeros((self.nb, 3))
        wq = np.tile(qid(), (self.nb, 1))
        for i in range(self.nb):
            p = self.parents[i]
            if p < 0:
                t[i] = self.local_rest_t[i]
                wq[i] = lq[i]
            else:
                t[i] = t[p] + qrot(wq[p], self.local_rest_t[i])
                wq[i] = qnorm(qmul(wq[p], lq[i]))
        if hips_pos is not None:
            # shift entire tree (Root stays at 0,0,0; offset Hips subtree by delta)
            hi = self.idx('Hips')
            delta = np.asarray(hips_pos, dtype=np.float64) - t[hi]
            for i in range(self.nb):
                if i == hi or self.is_descendant(i, hi):
                    t[i] = t[i] + delta
        return t, wq

    def is_descendant(self, i, anc):
        cur = i
        while cur >= 0:
            if cur == anc:
                return True
            cur = self.parents[cur]
        return False


# ---------------------------------------------------------------------------
# Skinning weights
# ---------------------------------------------------------------------------
def sh_min_gate(a):
    return a['sh'][0] * 0.42


def allowed_support_matrix(rig, W_init):
    """Each vertex's allowed bones are anatomically adjacent on the skeleton tree, so non-adjacent
    bones (e.g. Hand with Hips/Skirt/Spine, LowerArm with Hips/Skirt) can NEVER share a vertex."""
    bi = rig.bindex
    nb = rig.nb
    top1 = np.argmax(W_init, axis=1)
    allowed = np.zeros((len(W_init), nb), dtype=np.float64)

    groups = {}
    # Spine / neck / head
    groups['Root'] = ['Root']
    groups['Hips'] = ['Hips', 'Spine']
    groups['Spine'] = ['Hips', 'Spine', 'Chest']
    groups['Chest'] = ['Spine', 'Chest']  # shoulders handled on UpperArm support (share Chest)
    groups['Neck'] = ['Chest', 'Neck', 'Head']
    groups['Head'] = ['Neck', 'Head']

    for sfx in ('_L', '_R'):
        groups['UpperArm' + sfx] = ['Chest', 'UpperArm' + sfx, 'LowerArm' + sfx]
        groups['LowerArm' + sfx] = ['UpperArm' + sfx, 'LowerArm' + sfx, 'Hand' + sfx]
        groups['Hand' + sfx] = ['LowerArm' + sfx, 'Hand' + sfx]
        groups['UpperLeg' + sfx] = ['Hips', 'UpperLeg' + sfx, 'LowerLeg' + sfx]
        groups['LowerLeg' + sfx] = ['UpperLeg' + sfx, 'LowerLeg' + sfx, 'Foot' + sfx]
        groups['Foot' + sfx] = ['LowerLeg' + sfx, 'Foot' + sfx, 'Toe' + sfx]
        groups['Toe' + sfx] = ['Foot' + sfx, 'Toe' + sfx]

    # Adjacent skirt panels only (never opposite panels, never UpperLeg directly on skirt)
    groups['Skirt_F'] = ['Hips', 'Skirt_F', 'Skirt_L', 'Skirt_R']
    groups['Skirt_B'] = ['Hips', 'Skirt_B', 'Skirt_L', 'Skirt_R']
    groups['Skirt_L'] = ['Hips', 'Skirt_L', 'Skirt_F', 'Skirt_B']
    groups['Skirt_R'] = ['Hips', 'Skirt_R', 'Skirt_F', 'Skirt_B']

    # Hair chains: head + chain neighbors
    for hc in rig.cfg['hair_chains']:
        n0, n1 = hc['names']
        groups[n0] = ['Head', n0, n1]
        groups[n1] = [n0, n1]

    for bname, cols in groups.items():
        if bname not in bi:
            continue
        bidx = bi[bname]
        rows = np.where(top1 == bidx)[0]
        if len(rows) == 0:
            continue
        for cn in cols:
            if cn in bi:
                allowed[rows, bi[cn]] = 1.0
    # Fallback: self bone always allowed
    allowed[np.arange(len(W_init)), top1] = 1.0
    return allowed


def compute_weights(rig, pos, indices, uv, j, b):
    """Smooth continuous logits -> pure Laplacian diffusion (no hard pins) -> skeleton-tree support projection."""
    N = len(pos)
    nb = rig.nb
    cfg = rig.cfg
    bi = rig.bindex
    y = pos[:, 1]
    gid = cfg.get('gid', 1)

    cols = None
    try:
        mat = j['materials'][0]
        bt = mat['pbrMetallicRoughness']['baseColorTexture']['index']
        src_i = j['textures'][bt]['source']
        bv = j['bufferViews'][j['images'][src_i]['bufferView']]
        bo = bv.get('byteOffset', 0)
        im = Image.open(io.BytesIO(b[bo:bo + bv['byteLength']])).convert('RGB')
        arr = np.asarray(im, dtype=np.float32)
        th, tw = arr.shape[:2]
        ui = np.clip(((uv[:, 0] % 1.0) * (tw - 1)).astype(int), 0, tw - 1)
        vi = np.clip(((uv[:, 1] % 1.0) * (th - 1)).astype(int), 0, th - 1)
        cols = arr[vi, ui]
    except Exception:
        cols = None

    yN = rig.pos[bi['Neck'], 1]
    yHd = rig.pos[bi['Head'], 1]
    sk = cfg['skirt']
    waistY, hemY = sk['waist_y'], sk['hem_y']

    # 1. Hair chains (smooth cm, smooth blend)
    hair_list = []
    for hc in cfg['hair_chains']:
        p0, p1, p2 = [np.array(pt, dtype=np.float64) for pt in hc['pts']]
        s, dh, _, _ = polyline_param_dist(pos, [p0, p1, p2])
        L1 = np.linalg.norm(p1 - p0)
        n0, n1 = hc['names']
        rad = hc['rad']
        cm = 1.0 - smoothstep(rad * 0.55, rad, dh)
        cm *= (1.0 - smoothstep(p0[1] + 0.015, p0[1] + 0.05, y))
        if hc['side'] != 0:
            cm *= smoothstep(0.04, 0.08, hc['side'] * pos[:, 0])
        if cols is not None:
            R, G, B = cols[:, 0], cols[:, 1], cols[:, 2]
            # Smooth skinLike suppression (continuous, no boolean)
            skinLike = smoothstep(0.02, 0.09, (R - B) / 255.0) * smoothstep(0.35, 0.65, R / 255.0) * smoothstep(0.02, 0.06, pos[:, 2])
            cm *= (1.0 - 0.85 * skinLike)
        hair_list.append((np.clip(cm, 0.0, 1.0) * 0.94, s, L1, n0, n1))

    hair_cm_total = np.zeros(N)
    W_hair_sum = np.zeros((N, nb))
    for cm, s, L1, n0, n1 in hair_list:
        w1 = smoothstep(L1 - 0.04, L1 + 0.04, s)
        Wh = np.zeros((N, nb))
        Wh[:, bi['Head']] = 0.08
        Wh[:, bi[n0]] = 0.92 * (1.0 - w1)
        Wh[:, bi[n1]] = 0.92 * w1
        W_hair_sum = W_hair_sum * (1.0 - cm[:, None]) + Wh * cm[:, None]
        hair_cm_total = np.maximum(hair_cm_total, cm)
    hsum = W_hair_sum.sum(axis=1, keepdims=True) + 1e-12
    W_hair_norm = np.where(hsum > 1e-9, W_hair_sum / np.maximum(hsum, 1e-9), W_hair_sum)

    # 2. Torso & skirt base fields (smooth)
    yH, yS, yC = rig.pos[bi['Hips'], 1], rig.pos[bi['Spine'], 1], rig.pos[bi['Chest'], 1]
    t1 = smoothstep(yH, yS, y)
    t2 = smoothstep(yS, yC, y)
    t3 = smoothstep(yC, yN - 0.01, y)
    t4 = smoothstep(yN - 0.005, yN + 0.032, y)
    wHips = 1.0 - t1
    wSpine = t1 * (1.0 - t2)
    wChest = t2 * (1.0 - t3)
    wNeck = t3 * (1.0 - t4)
    wHead = np.maximum(t4, smoothstep(yHd - 0.04, yHd + 0.01, y))
    ts = wHips + wSpine + wChest + wNeck + wHead + 1e-12
    W_torso = np.zeros((N, nb))
    W_torso[:, bi['Hips']] = wHips / ts
    W_torso[:, bi['Spine']] = wSpine / ts
    W_torso[:, bi['Chest']] = wChest / ts
    W_torso[:, bi['Neck']] = wNeck / ts
    W_torso[:, bi['Head']] = wHead / ts

    phi = np.arctan2(pos[:, 0], pos[:, 2])
    azF = np.maximum(0.0, np.cos(phi)) ** 2.0
    azB = np.maximum(0.0, -np.cos(phi)) ** 2.0
    azL = np.maximum(0.0, np.sin(phi)) ** 2.0
    azR = np.maximum(0.0, -np.sin(phi)) ** 2.0
    azSum = azF + azB + azL + azR + 1e-9
    hipShare = sk['hip_share_min'] + (0.88 - sk['hip_share_min']) * smoothstep(waistY - 0.11, waistY - 0.005, y)
    W_sk = np.zeros((N, nb))
    W_sk[:, bi['Hips']] = hipShare
    rem = 1.0 - hipShare
    W_sk[:, bi['Skirt_F']] = rem * azF / azSum
    W_sk[:, bi['Skirt_B']] = rem * azB / azSum
    W_sk[:, bi['Skirt_L']] = rem * azL / azSum
    W_sk[:, bi['Skirt_R']] = rem * azR / azSum
    lowT = 1.0 - smoothstep(waistY - 0.02, waistY + 0.04, y)
    W_body_core = W_torso * (1.0 - lowT[:, None]) + W_sk * lowT[:, None]

    # Continuous hand-skin likelihood (smooth float in [0,1], never thresholded into a boolean)
    hand_skin = np.ones(N)
    if cols is not None and gid != 4:
        R, G, B = cols[:, 0], cols[:, 1], cols[:, 2]
        if gid == 1:
            hand_skin = smoothstep(3.0, 15.0, R - B) * smoothstep(110.0, 175.0, R)
        elif gid == 2:
            gr = G / (R + 1.0)
            hand_skin = smoothstep(0.58, 0.74, gr) * (1.0 - smoothstep(0.85, 0.96, gr)) * smoothstep(105.0, 165.0, R)
        elif gid == 3:
            hand_skin = smoothstep(85.0, 170.0, R) * smoothstep(50.0, 110.0, G) * smoothstep(15.0, 45.0, R - G)
        elif gid == 5:
            hand_skin = smoothstep(100.0, 165.0, R) * smoothstep(2.0, 14.0, R - G) * smoothstep(-3.0, 8.0, R - B)

    # 3. Smooth flat-top logits (smooth gate penalties, NO hard -50 boolean switches)
    logits = np.zeros((N, 5))
    arm_chain_W = {}

    for sk_side, sfx, logit_col in ((1, '_L', 1), (-1, '_R', 2)):
        a = cfg['arm']
        S = np.array([sk_side * a['sh'][0], a['sh'][1], a['sh'][2]])
        E = np.array([sk_side * a['el'][0], a['el'][1], a['el'][2]])
        Wr = np.array([sk_side * a['wr'][0], a['wr'][1], a['wr'][2]])
        Tp = np.array([sk_side * a['tip'][0], a['tip'][1], a['tip'][2]])
        s, d, seg, _ = polyline_param_dist(pos, [S, E, Wr, Tp])
        L1 = np.linalg.norm(E - S)
        L2 = np.linalg.norm(Wr - E)
        uEl, uWr = L1, L1 + L2

        armR = cfg['arm_r']
        handR = cfg['hand_r']
        R_s = armR * (1.0 - smoothstep(uWr - 0.015, uWr + 0.012, s)) + handR * smoothstep(uWr - 0.015, uWr + 0.012, s)
        ratio = d / np.maximum(R_s, 1e-5)
        lg_dist = 20.0 * (1.0 - np.clip(ratio, 0.0, 3.0) ** 4)

        lat = sk_side * pos[:, 0]
        dirSE = nrm(E - S)
        tSh = (pos - S) @ dirSE
        # Smooth anatomical gates in [0,1]
        gLat = smoothstep(sh_min_gate(a) * 0.55, sh_min_gate(a) * 1.15, lat)
        gY = 1.0 - smoothstep(S[1] + 0.02, S[1] + 0.075, y)
        gU = smoothstep(-0.06, -0.015, tSh)
        gHair = 1.0 - smoothstep(0.22, 0.55, hair_cm_total)
        gate = gLat * gY * gU * gHair
        lg = lg_dist * gate - 26.0 * (1.0 - gate)

        # Smooth below-wrist non-skin suppression (skirt trim stays on skirt, fingers follow hand)
        ab = Tp - Wr
        tproj = np.clip(((pos - Wr) @ ab) / (float(np.dot(ab, ab)) + 1e-12), 0.0, 1.0)
        d_hand_seg = np.linalg.norm(pos - (Wr[None, :] + tproj[:, None] * ab[None, :]), axis=1)
        wBelow = smoothstep(uWr + 0.002, uWr + 0.018, s)
        if gid != 4:
            nonSkin = 1.0 - hand_skin
            farFromHandAxis = smoothstep(0.030, 0.058, d_hand_seg)
            penalty = wBelow * np.maximum(nonSkin * 0.85, farFromHandAxis)
            lg -= 24.0 * penalty
            # Slight extra guard so far-out skirt beside hand isn't grabbed above wrist either
            skirtNear = smoothstep(0.042, 0.070, d_hand_seg) * (1.0 - hand_skin)
            lg -= 14.0 * skirtNear
        else:
            latGate = smoothstep(0.122, 0.148, lat)
            lg -= wBelow * (1.0 - latGate) * 24.0

        logits[:, logit_col] = lg

        # Chain weights purely along continuous arc-length s (adjacent chain bones only)
        hE, hW = 0.024, 0.018
        wHand = smoothstep(uWr - hW, uWr + hW, s)
        wLow = smoothstep(uEl - hE, uEl + hE, s) * (1.0 - wHand)
        wUp = np.clip(1.0 - wLow - wHand, 0.0, 1.0)
        clav = (1.0 - smoothstep(0.0, 0.055, s)) * 0.42
        W_a = np.zeros((N, nb))
        W_a[:, bi['Chest']] = clav
        W_a[:, bi['UpperArm' + sfx]] = wUp * (1.0 - clav)
        W_a[:, bi['LowerArm' + sfx]] = wLow * (1.0 - clav)
        W_a[:, bi['Hand' + sfx]] = wHand * (1.0 - clav)
        arm_chain_W[sfx] = W_a

    leg_chain_W = {}
    legR = cfg['leg_r']
    for sk_side, sfx, logit_col in ((1, '_L', 3), (-1, '_R', 4)):
        lg_c = cfg['leg']
        J = np.array([sk_side * lg_c['hip'][0], lg_c['hip'][1], lg_c['hip'][2]])
        K = np.array([sk_side * lg_c['knee'][0], lg_c['knee'][1], lg_c['knee'][2]])
        A = np.array([sk_side * lg_c['ankle'][0], lg_c['ankle'][1], lg_c['ankle'][2]])
        T = np.array([sk_side * lg_c['toe'][0], lg_c['toe'][1], lg_c['toe'][2]])
        v, dL, segL, _ = polyline_param_dist(pos, [J, K, A, T])
        L1 = np.linalg.norm(K - J)
        L2 = np.linalg.norm(A - K)
        vKn, vAn = L1, L1 + L2
        hemFactor = smoothstep(hemY - 0.02, hemY + 0.03, y)
        R_leg_base = legR * 1.45 * hemFactor + 0.066 * (1.0 - hemFactor)
        R_foot = 0.052
        footT = smoothstep(vAn - 0.02, vAn + 0.01, v)
        R_s = R_leg_base * (1.0 - footT) + R_foot * footT
        ratio = dL / np.maximum(R_s, 1e-5)
        lg_dist = 20.0 * (1.0 - np.clip(ratio, 0.0, 3.0) ** 4)
        gSide = smoothstep(0.004, 0.026, sk_side * pos[:, 0])
        gY = 1.0 - smoothstep(waistY - 0.015, waistY + 0.025, y)
        gate = gSide * gY
        lg = lg_dist * gate - 26.0 * (1.0 - gate)
        logits[:, logit_col] = lg

        wToe = smoothstep(vAn - 0.018, vAn + 0.022, v)
        wLow = smoothstep(vKn - 0.026, vKn + 0.026, v) * (1.0 - wToe)
        wUp = np.clip(1.0 - wLow - wToe, 0.0, 1.0)
        hipB = (1.0 - smoothstep(0.0, 0.045, v)) * 0.42
        W_l = np.zeros((N, nb))
        W_l[:, bi['Hips']] = hipB
        W_l[:, bi['UpperLeg' + sfx]] = wUp * (1.0 - hipB)
        W_l[:, bi['LowerLeg' + sfx]] = wLow * (1.0 - hipB)
        W_l[:, bi['Foot' + sfx]] = wToe * (1.0 - hipB)
        leg_chain_W[sfx] = W_l

    mx = logits.max(axis=1, keepdims=True)
    ex = np.exp(logits - mx)
    probs = ex / ex.sum(axis=1, keepdims=True)
    W_base = (probs[:, 0:1] * W_body_core + probs[:, 1:2] * arm_chain_W['_L'] + probs[:, 2:3] * arm_chain_W['_R']
              + probs[:, 3:4] * leg_chain_W['_L'] + probs[:, 4:5] * leg_chain_W['_R'])

    hcm = np.clip(hair_cm_total, 0.0, 0.95)[:, None]
    W = W_base * (1.0 - hcm) + W_hair_norm * hcm
    W /= (W.sum(axis=1, keepdims=True) + 1e-12)

    # Graph adjacency for Laplacian smoothing (real mesh edges up to 6cm so coarse strips smooth too)
    tri = indices.reshape(-1, 3)
    edges = np.unique(np.sort(np.vstack([
        np.stack([tri[:, 0], tri[:, 1]], axis=1),
        np.stack([tri[:, 1], tri[:, 2]], axis=1),
        np.stack([tri[:, 2], tri[:, 0]], axis=1),
    ]), axis=1), axis=0)
    dlen = np.linalg.norm(pos[edges[:, 0]] - pos[edges[:, 1]], axis=1)
    edges = edges[dlen < 0.06]
    rows = np.concatenate([edges[:, 0], edges[:, 1]])
    cols_i = np.concatenate([edges[:, 1], edges[:, 0]])
    A = coo_matrix((np.ones(len(rows), dtype=np.float64), (rows, cols_i)), shape=(N, N)).tocsr()
    deg = np.asarray(A.sum(axis=1)).ravel()
    iso_mask = deg == 0
    deg[iso_mask] = 1.0
    Dinv = diags(1.0 / deg)

    # Pure Laplacian smoothing first (no hard pins anywhere)
    for _ in range(12):
        Wn = 0.45 * W + 0.55 * (Dinv @ (A @ W))
        Wn[iso_mask] = W[iso_mask]
        W = Wn

    # Skeleton-tree adjacency support projection + masked smoothing passes
    allowed = allowed_support_matrix(rig, W)
    W *= allowed
    W /= (W.sum(axis=1, keepdims=True) + 1e-12)
    for _ in range(4):
        Wn = 0.5 * W + 0.5 * (Dinv @ (A @ W))
        Wn *= allowed
        Wn /= (Wn.sum(axis=1, keepdims=True) + 1e-12)
        W = Wn

    # Hard head safety above neck line (no arm/shoulder on skull/face): blend only Head/Neck/Hair allowed bones
    headZone = smoothstep(yN + 0.02, yN + 0.045, y)
    Whd = np.zeros_like(W)
    Whd[:, bi['Head']] = 1.0
    # Preserve hair chain share inside headZone (hair bones are children of Head so head rotation carries them cleanly)
    hairSumInW = np.zeros(N)
    for hc in cfg['hair_chains']:
        n0, n1 = hc['names']
        Whd[:, bi[n0]] = W[:, bi[n0]]
        Whd[:, bi[n1]] = W[:, bi[n1]]
        hairSumInW += W[:, bi[n0]] + W[:, bi[n1]]
    Whd[:, bi['Head']] = np.maximum(0.0, 1.0 - hairSumInW)
    W = W * (1.0 - headZone[:, None]) + Whd * headZone[:, None]

    top4 = np.argsort(-W, axis=1)[:, :4]
    Wt = np.take_along_axis(W, top4, axis=1)
    Wt = np.nan_to_num(Wt, nan=0.0, posinf=0.0, neginf=0.0)
    s4 = Wt.sum(axis=1)
    zero4 = s4 < 1e-9
    if np.any(zero4):
        Wt[zero4, 0] = 1.0
        top4[zero4, 0] = bi['Hips']
    Wt /= (Wt.sum(axis=1, keepdims=True) + 1e-12)
    assert np.all(np.isfinite(Wt)) and np.allclose(Wt.sum(axis=1), 1.0, atol=1e-4)
    return top4.astype(np.uint8), Wt.astype(np.float32)


def rig_and_skin(rig, pos, nrm, uv, tri, j, b):
    Ji, Wf = compute_weights(rig, pos, tri.reshape(-1), uv, j, b)
    idx = tri.reshape(-1).astype(np.int64)
    return pos.copy(), nrm.copy(), uv.copy(), idx, Ji, Wf, None


# ---------------------------------------------------------------------------
# Pose solver: converts per-frame high-level spec to bone local quats & Hips translation
# ---------------------------------------------------------------------------
class PoseSolver:
    def __init__(self, rig):
        self.rig = rig
        self.bi = rig.bindex
        self.prev_h = {}  # temporal hinge axis memory for hemisphere continuity

    def two_bone_ik(self, S, Wtarget, L1, L2, pole):
        dvec = Wtarget - S
        dist = np.linalg.norm(dvec)
        dmax = (L1 + L2) * 0.995
        dmin = abs(L1 - L2) + 0.005
        dist_c = max(dmin, min(dmax, dist))
        dhat = nrm(dvec)
        # law of cosines
        cosA = max(-1.0, min(1.0, (L1 * L1 + dist_c * dist_c - L2 * L2) / (2.0 * L1 * dist_c)))
        sinA = math.sqrt(max(0.0, 1.0 - cosA * cosA))
        pdir = pole - S
        # perpendicular component of pole relative to dhat
        perp = pdir - dhat * float(np.dot(pdir, dhat))
        if np.linalg.norm(perp) < 1e-6:
            perp = np.array([0.0, 0.0, -1.0]) if abs(dhat[2]) < 0.9 else np.array([1.0, 0.0, 0.0])
            perp = perp - dhat * float(np.dot(perp, dhat))
        perp = nrm(perp)
        E = S + dhat * (L1 * cosA) + perp * (L1 * sinA)
        W = S + dhat * dist_c
        return E, W

    def solve(self, spec):
        self.prev_h = getattr(self, '_keep_temporal', False) and self.prev_h or {}
        """spec keys:
          hips_pos: model-space position of Hips origin
          hips_q: world quat of Hips (default identity)
          world_q: {boneName: world quat} for Spine/Chest/Neck/Head (defaults inherit parent)
          local_q: {boneName: local quat} for Skirt_*/Hair_*/Toe_* etc.
          arm: {'L': (wrist_pos_rel_hips_rest_model, pole_rel_hips_rest_model, hand_dir_world_or_None, hand_twist_deg), 'R': ...}
          leg: {'L': (ankle_target_model_ground, knee_pole_model, foot_world_pitch_deg), 'R': ...}
          foot_frame_q: optional world quat rotating foot targets (for spin)
        """
        rig = self.rig
        nb = rig.nb
        hips_pos = np.array(spec.get('hips_pos', rig.pos[self.bi['Hips']]), dtype=np.float64)
        hips_q = qnorm(spec.get('hips_q', qid()))

        # Frame for hand targets: translate (and optionally rotate by hips_rot_y_only) with Hips
        hand_frame_q = spec.get('hand_frame_q', qy(0.0))
        # We use translation-only follow for hips bob, plus optional yaw follow so hands stay sensible
        hips_delta = hips_pos - rig.pos[self.bi['Hips']]
        follow_q = spec.get('hand_follow_q', qid())

        lq = np.tile(qid(), (nb, 1))
        wq = np.tile(qid(), (nb, 1))
        wt = np.zeros((nb, 3))

        # Precompute local q overrides from world_q and local_q
        world_q_spec = dict(spec.get('world_q', {}))
        local_q_spec = dict(spec.get('local_q', {}))

        # First pass through hierarchy, inserting IK at UpperArm and UpperLeg
        # Map child names for quick lookup
        children = {}
        for i in range(nb):
            p = rig.parents[i]
            children.setdefault(p, []).append(i)

        # Iterate in topological order (parents always appear before children in rig.bones by construction)
        for i in range(nb):
            name = rig.bones[i]['name']
            p = rig.parents[i]
            if p < 0:
                wt[i] = rig.local_rest_t[i]
                wq[i] = qid()
                lq[i] = qid()
                continue
            if name == 'Hips':
                wt[i] = hips_pos
                wq[i] = hips_q
                lq[i] = hips_q  # since Root world q is identity
                continue
            # default rest local pos
            lp = rig.local_rest_t[i]
            par_wt = wt[p]
            par_wq = wq[p]

            if name in local_q_spec:
                lq[i] = qnorm(local_q_spec[name])
                wt[i] = par_wt + qrot(par_wq, lp)
                wq[i] = qnorm(qmul(par_wq, lq[i]))
                continue

            if name in world_q_spec:
                target_wq = qnorm(world_q_spec[name])
                lq[i] = qnorm(qmul(qinv(par_wq), target_wq))
                wt[i] = par_wt + qrot(par_wq, lp)
                wq[i] = target_wq
                continue

            # Handle Arm IK at UpperArm — basis rotation with temporal hinge axis continuity
            if name.startswith('UpperArm'):
                sfx = '_L' if name.endswith('_L') else '_R'
                wt[i] = par_wt + qrot(par_wq, lp)
                S_w = wt[i]
                if 'arm' in spec and sfx in spec['arm']:
                    wr_rel, pole_rel, hdir, htwist = spec['arm'][sfx]
                    hips_rest = rig.pos[self.bi['Hips']]
                    off = np.asarray(wr_rel, dtype=np.float64) - hips_rest
                    wtarget = hips_pos + qrot(follow_q, off)
                    poff = np.asarray(pole_rel, dtype=np.float64) - hips_rest
                    pole_w = hips_pos + qrot(follow_q, poff)
                else:
                    lq[i] = qid(); wq[i] = par_wq
                    continue

                E_rest = rig.pos[self.bi['LowerArm' + sfx]]
                W_rest = rig.pos[self.bi['Hand' + sfx]]
                S_rest = rig.pos[i]
                L1 = np.linalg.norm(E_rest - S_rest)
                L2 = np.linalg.norm(W_rest - E_rest)
                E_w, W_ik = self.two_bone_ik(S_w, wtarget, L1, L2, pole_w)

                v1_rest = nrm(E_rest - S_rest)
                v2_rest = nrm(W_rest - E_rest)
                h_rest_loc = nrm(np.cross(v1_rest, v2_rest))
                dir1_par = qrot(qinv(par_wq), nrm(E_w - S_w))
                # Target hinge direction in parent local space from upper/forearm cross
                d1_w = nrm(E_w - S_w)
                d2_w = nrm(wtarget - E_w)
                hw = np.cross(d1_w, d2_w)
                if np.linalg.norm(hw) < 1e-6:
                    hw = qrot(par_wq, h_rest_loc)
                hw = nrm(hw)
                h_target_loc = qrot(qinv(par_wq), hw)
                # Hemisphere continuity against previous frame (or rest on first)
                ref_h = self.prev_h.get('h_' + sfx, h_rest_loc)
                if np.dot(h_target_loc, ref_h) < 0.0:
                    h_target_loc = -h_target_loc
                self.prev_h['h_' + sfx] = h_target_loc

                lq[i] = basis_quat(dir1_par, h_target_loc, v1_rest, h_rest_loc)
                wq[i] = qnorm(qmul(par_wq, lq[i]))
                E_fk_exact = wt[i] + qrot(wq[i], E_rest - S_rest)
                spec.setdefault('_cache', {})['E_w' + sfx] = E_fk_exact
                spec['_cache']['W_target' + sfx] = wtarget
                continue

            if name.startswith('LowerArm'):
                sfx = '_L' if name.endswith('_L') else '_R'
                wt[i] = par_wt + qrot(par_wq, lp)
                E_fk = wt[i]
                cache = spec.get('_cache', {})
                if 'arm' in spec and sfx in spec['arm'] and ('E_w' + sfx) in cache:
                    wtarget = cache['W_target' + sfx]
                    E_rest = rig.pos[i]
                    W_rest = rig.pos[self.bi['Hand' + sfx]]
                    # Fixed elbow hinge axis in UpperArm local frame
                    S_rest = rig.pos[self.bi['UpperArm' + sfx]]
                    v1_rest = nrm(E_rest - S_rest)
                    v2_rest = nrm(W_rest - E_rest)
                    h_rest_loc = nrm(np.cross(v1_rest, v2_rest))
                    # Transform hinge axis into current UpperArm node local frame via lq of UpperArm
                    # In UpperArm node local frame at rest bone frame is identity, so rest hinge is h_rest_loc.
                    # Target forearm direction in UpperArm node local frame:
                    d2_loc = qrot(qinv(par_wq), nrm(wtarget - E_fk))
                    h_loc = h_rest_loc
                    u0 = v2_rest - h_loc * float(np.dot(v2_rest, h_loc))
                    u1 = d2_loc - h_loc * float(np.dot(d2_loc, h_loc))
                    if np.linalg.norm(u1) < 1e-6:
                        lq[i] = qid()
                    else:
                        u0 = nrm(u0); u1 = nrm(u1)
                        th = math.degrees(math.atan2(float(np.dot(np.cross(u0, u1), h_loc)), float(np.dot(u0, u1))))
                        lq[i] = qaxis(h_loc, th)
                    wq[i] = qnorm(qmul(par_wq, lq[i]))
                else:
                    lq[i] = qid()
                    wq[i] = par_wq
                continue

            if name.startswith('Hand'):
                sfx = '_L' if name.endswith('_L') else '_R'
                wt[i] = par_wt + qrot(par_wq, lp)
                cache = spec.get('_cache', {})
                if 'arm' in spec and sfx in spec['arm'] and ('E_w' + sfx) in cache:
                    _, _, hdir, htwist = spec['arm'][sfx]
                    W_rest = rig.pos[i]
                    T_rest = rig.bones[i]['tail']
                    v3_rest = nrm(T_rest - W_rest)
                    # Reference = forearm direction (stable palm roll reference, never parallel to v3_rest)
                    E_rest = rig.pos[self.bi['LowerArm' + sfx]]
                    v2_rest = nrm(W_rest - E_rest)
                    if hdir is not None:
                        hd_world = nrm(np.asarray(hdir, dtype=np.float64))
                    else:
                        hd_world = nrm(wt[i] - par_wt) if np.linalg.norm(wt[i] - par_wt) > 1e-5 else nrm(qrot(par_wq, v3_rest))
                    hd_local = qrot(qinv(par_wq), hd_world)
                    # Stable basis: bone dir v3_rest -> hd_local, roll ref = v2_rest (forearm axis)
                    # Project refs perpendicular to bone dirs
                    lq_align = basis_quat(hd_local, v2_rest, v3_rest, v2_rest)
                    q_roll = qaxis(v3_rest, htwist if htwist else 0.0)
                    lq[i] = qnorm(qmul(lq_align, q_roll))
                    wq[i] = qnorm(qmul(par_wq, lq[i]))
                else:
                    lq[i] = qid()
                    wq[i] = par_wq
                continue

            # Leg IK at UpperLeg — basis with knee hinge axis; LowerLeg pure knee hinge
            if name.startswith('UpperLeg'):
                sfx = '_L' if name.endswith('_L') else '_R'
                wt[i] = par_wt + qrot(par_wq, lp)
                if 'leg' in spec and sfx in spec['leg']:
                    an_t, knee_pole, foot_pitch = spec['leg'][sfx]
                    ffq = spec.get('foot_frame_q', qid())
                    an_w = qrot(ffq, np.asarray(an_t, dtype=np.float64))
                    pole_w = qrot(ffq, np.asarray(knee_pole, dtype=np.float64))
                    J_rest = rig.pos[i]
                    K_rest = rig.pos[self.bi['LowerLeg' + sfx]]
                    A_rest = rig.pos[self.bi['Foot' + sfx]]
                    L1 = np.linalg.norm(K_rest - J_rest)
                    L2 = np.linalg.norm(A_rest - K_rest)
                    K_w, A_w = self.two_bone_ik(wt[i], an_w, L1, L2, pole_w)
                    v1_rest = nrm(K_rest - J_rest)
                    v2_rest = nrm(A_rest - K_rest)
                    h_rest = nrm(np.cross(v1_rest, v2_rest))
                    d1_par = qrot(qinv(par_wq), nrm(K_w - wt[i]))
                    hw = np.cross(nrm(K_w - wt[i]), nrm(an_w - K_w))
                    if np.linalg.norm(hw) < 1e-6:
                        hw = qrot(par_wq, h_rest)
                    h_loc = qrot(qinv(par_wq), nrm(hw))
                    ref_h = self.prev_h.get('kh_' + sfx, h_rest)
                    if np.dot(h_loc, ref_h) < 0.0:
                        h_loc = -h_loc
                    self.prev_h['kh_' + sfx] = h_loc
                    lq[i] = basis_quat(d1_par, h_loc, v1_rest, h_rest)
                    wq[i] = qnorm(qmul(par_wq, lq[i]))
                    spec.setdefault('_cache', {})['K_w' + sfx] = wt[i] + qrot(wq[i], K_rest - J_rest)
                    spec['_cache']['A_target' + sfx] = an_w
                    spec['_cache']['foot_pitch' + sfx] = foot_pitch
                else:
                    lq[i] = qid()
                    wq[i] = par_wq
                continue

            if name.startswith('LowerLeg'):
                sfx = '_L' if name.endswith('_L') else '_R'
                wt[i] = par_wt + qrot(par_wq, lp)
                cache = spec.get('_cache', {})
                if 'leg' in spec and sfx in spec['leg'] and ('K_w' + sfx) in cache:
                    an_w = cache['A_target' + sfx]
                    K_rest = rig.pos[i]
                    A_rest = rig.pos[self.bi['Foot' + sfx]]
                    J_rest = rig.pos[self.bi['UpperLeg' + sfx]]
                    v1_rest = nrm(K_rest - J_rest)
                    v2_rest = nrm(A_rest - K_rest)
                    # Knee hinge in LowerLeg parent (UpperLeg node local) frame
                    h_loc = nrm(np.cross(v1_rest, v2_rest))
                    d2_loc = qrot(qinv(par_wq), nrm(an_w - wt[i]))
                    u0 = v2_rest - h_loc * float(np.dot(v2_rest, h_loc))
                    u1 = d2_loc - h_loc * float(np.dot(d2_loc, h_loc))
                    if np.linalg.norm(u1) < 1e-6:
                        lq[i] = qid()
                    else:
                        u0 = nrm(u0); u1 = nrm(u1)
                        th = math.degrees(math.atan2(float(np.dot(np.cross(u0, u1), h_loc)), float(np.dot(u0, u1))))
                        lq[i] = qaxis(h_loc, th)
                    wq[i] = qnorm(qmul(par_wq, lq[i]))
                else:
                    lq[i] = qid()
                    wq[i] = par_wq
                continue

            if name.startswith('Foot'):
                sfx = '_L' if name.endswith('_L') else '_R'
                wt[i] = par_wt + qrot(par_wq, lp)
                cache = spec.get('_cache', {})
                if 'leg' in spec and sfx in spec['leg'] and ('K_w' + sfx) in cache:
                    pitch = cache.get('foot_pitch' + sfx, 0.0)
                    ffq = spec.get('foot_frame_q', qid())
                    Qf_world = qmul(ffq, qx(pitch))
                    A_rest = rig.pos[i]
                    T_rest = rig.bones[i]['tail']
                    vf_rest = nrm(T_rest - A_rest)
                    # Keep toe direction stable relative to rest foot forward with pitch (no roll flips)
                    vf_des_world = qrot(Qf_world, vf_rest)
                    vf_loc = qrot(qinv(par_wq), vf_des_world)
                    # Foot roll ref: up vector in foot space (0,1,0) transformed
                    ref_rest = np.array([0.0, 1.0, 0.0])
                    ref_des_world = qrot(Qf_world, ref_rest)
                    ref_loc = qrot(qinv(par_wq), ref_des_world)
                    lq[i] = basis_quat(vf_loc, ref_loc, vf_rest, ref_rest)
                    wq[i] = qnorm(qmul(par_wq, lq[i]))
                else:
                    lq[i] = qid()
                    wq[i] = par_wq
                continue

            # Default: identity local rotation
            lq[i] = qid()
            wt[i] = par_wt + qrot(par_wq, lp)
            wq[i] = par_wq

        # Clean _cache from spec so reuse doesn't leak
        spec.pop('_cache', None)
        hips_local_t = wt[self.bi['Hips']] - wt[self.bi['Root']]  # Hips parent is Root at origin
        return lq, hips_local_t, wt, wq


# ---------------------------------------------------------------------------
# Clip definitions — 12 seamless looping moe clips using IK targets & world rotations.
# All wrist/pole coordinates are in rest-model space (solver translates them with Hips).
# All ankle targets & knee poles are in ground space (rotated by foot_frame_q when spinning).
# ---------------------------------------------------------------------------
CLIPS_META = [
    ('idle', '甜美待机', 3.8),
    ('walk', '轻盈漫步', 1.2),
    ('run', '元气奔跑', 0.78),
    ('wave', '挥手卖萌', 2.2),
    ('heart', '双手比心', 3.0),
    ('bow', '提裙鞠躬', 3.0),
    ('dance', '甜酷摇摆舞', 1.8),
    ('magic', '星轨魔法', 3.0),
    ('jump', '欢快起跳', 1.6),
    ('spin', '圆舞曲转圈', 2.4),
    ('peace', '比耶定格', 2.8),
    ('pose', '优雅展示', 3.6),
]


def bell(p, center, width):
    """Smooth periodic Gaussian-like bump on [0,1) centered at center."""
    d = ((p - center + 0.5) % 1.0) - 0.5
    return math.exp(-(d / width) ** 2)


def stand_leg_spec(rig, side, an_override=None, foot_pitch=0.0):
    lg = rig.cfg['leg']
    sfx = '_L' if side > 0 else '_R'
    an = [side * lg['ankle'][0], lg['ankle'][1], lg['ankle'][2]]
    kn = [side * lg['knee'][0], lg['knee'][1], lg['knee'][2]]
    if an_override is not None:
        an = list(an_override)
    pole = [kn[0] * 1.25, kn[1] + 0.03, kn[2] + 0.55]
    return (tuple(an), tuple(pole), float(foot_pitch))


def base_arm_spec(rig, side, extra=(0.0, 0.0, 0.0), reach_k=0.86):
    a = rig.cfg['arm']
    S = np.array([side * a['sh'][0], a['sh'][1], a['sh'][2]], dtype=np.float64)
    W = np.array([side * a['wr'][0], a['wr'][1], a['wr'][2]], dtype=np.float64)
    wpos = S + (W - S) * reach_k + np.array([-side * 0.012, 0.0, 0.045]) + np.asarray(extra, dtype=np.float64)
    hips = np.array(rig.cfg['hips'])
    pole = np.array([side * 0.33, hips[1] + 0.06, -0.18], dtype=np.float64)
    return (tuple(wpos), tuple(pole), None, 0.0)


def gait_foot(rig, side, p, stride, lift, duty=0.5, x_in=1.0, clearance=0.014):
    lg = rig.cfg['leg']
    ph = (p + (0.0 if side > 0 else 0.5)) % 1.0
    ax = side * lg['ankle'][0] * x_in
    ay = lg['ankle'][1] + clearance
    az = lg['ankle'][2]
    kn = [side * lg['knee'][0], lg['knee'][1], lg['knee'][2]]
    if ph < duty:
        u = ph / duty
        z_off = stride * (1.0 - 2.0 * u)
        y_off = 0.0
        pitch = eval_keys([(0.0, -9.0), (0.25, 0.0), (0.75, 2.0), (1.0, 20.0)], u)
    else:
        u = (ph - duty) / (1.0 - duty)
        z_off = stride * (-1.0 + 2.0 * (0.5 - 0.5 * math.cos(math.pi * u)))
        y_off = lift * (math.sin(math.pi * u) ** 1.15)
        pitch = eval_keys([(0.0, 20.0), (0.3, 8.0), (0.75, -10.0), (1.0, -9.0)], u)
    an = (ax, ay + y_off, az + z_off)
    pole = (kn[0] * 1.2, kn[1] + 0.05, kn[2] + 0.6)
    return an, pole, pitch, z_off / max(1e-5, stride)


def hair_local_sway(rig, t1x=0.0, t1z=0.0, t2x=0.0, t2z=0.0, t0x=0.0, t0z=0.0):
    """Set local_q for all Hair_* chains by convention (chain base sway + tip sway)."""
    out = {}
    for hc in rig.cfg['hair_chains']:
        n0, n1 = hc['names']
        side = hc['side']
        out[n0] = qeuler_xyz(t0x if side == 0 else t1x, 0.0, t1z * (side if side != 0 else 1.0) if side != 0 else t0z)
        # For side chains, t1z is signed magnitude multiplied by side outside if desired
        out[n0] = qeuler_xyz(t1x if side != 0 else t0x, 0.0, t1z * side if side != 0 else t0z)
        out[n1] = qeuler_xyz(t2x, 0.0, t2z * side if side != 0 else 0.0)
    return out


def skirt_local_flare(flare_deg, sway_x=0.0, sway_z=0.0):
    return {
        'Skirt_F': qmul(qx(-flare_deg), qz(sway_x)),
        'Skirt_B': qmul(qx(flare_deg), qz(-sway_x)),
        'Skirt_L': qmul(qz(flare_deg), qx(sway_z)),
        'Skirt_R': qmul(qz(-flare_deg), qx(sway_z)),
    }


def clip_spec(rig, name, p):
    cfg = rig.cfg
    hips_rest = np.array(cfg['hips'], dtype=np.float64)
    w = 2.0 * math.pi * p
    sw_sc = cfg['leg_swing']
    sk_fl = cfg['skirt_flare']
    shX, shY, shZ = cfg['arm']['sh']
    a = cfg['arm']
    S_L = np.array([shX, shY, shZ]); W_L = np.array([a['wr'][0], a['wr'][1], a['wr'][2]])
    L1 = np.linalg.norm(np.array(a['el']) - S_L)
    L2 = np.linalg.norm(W_L - np.array(a['el']))
    reach = L1 + L2
    sc = reach / 0.234  # normalize targets to Viola reach

    spec = {'world_q': {}, 'local_q': {}, 'arm': {}, 'leg': {}}

    if name == 'idle':
        hy = -0.010 + 0.004 * math.sin(w)
        hx = 0.007 * math.sin(w)
        spec['hips_pos'] = tuple(hips_rest + np.array([hx, hy, 0.0]))
        spec['hips_q'] = qeuler_xyz(0.0, 2.5 * math.sin(w), -1.5 * math.sin(w))
        spec['world_q']['Spine'] = qeuler_xyz(1.5 + 1.2 * math.sin(w), 0.0, 0.8 * math.sin(w))
        spec['world_q']['Chest'] = qeuler_xyz(2.5 + 2.0 * math.sin(w), -2.5 * math.sin(w), 2.0 * math.sin(w))
        spec['world_q']['Neck'] = qeuler_xyz(0.0, 3.0 * math.sin(w + 0.4), -2.0 * math.sin(w))
        spec['world_q']['Head'] = qeuler_xyz(-3.0 + 2.5 * math.sin(w + 0.6), 8.0 * math.sin(w + 0.3), -6.5 * math.sin(w - 0.4))
        spec['arm']['_L'] = base_arm_spec(rig, 1, (0.0, 0.005 * math.sin(w), 0.004 * math.sin(w)))
        spec['arm']['_R'] = base_arm_spec(rig, -1, (0.0, 0.005 * math.sin(w + 0.5), 0.004 * math.sin(w + 0.5)))
        spec['leg']['_L'] = stand_leg_spec(rig, 1)
        spec['leg']['_R'] = stand_leg_spec(rig, -1)
        spec['local_q'].update(skirt_local_flare(1.5 * sk_fl, 1.2 * math.sin(w)))
        spec['local_q'].update(hair_local_sway(rig, t1x=2.0 * math.sin(w - 0.6), t2x=3.0 * math.sin(w - 1.0), t0x=1.5 * math.sin(w - 0.5), t1z=2.0 * math.sin(w - 0.4), t0z=1.5 * math.sin(w - 0.4)))

    elif name in ('walk', 'run'):
        is_run = name == 'run'
        dur_sc = 1.0
        stride = (0.185 if is_run else 0.125) * sw_sc
        lift = (0.105 if is_run else 0.042) * max(0.65, sw_sc)
        duty = 0.38 if is_run else 0.5
        cl_f = 0.008 if is_run else 0.022
        anL, poL, fpL, zrL = gait_foot(rig, 1, p, stride, lift, duty, clearance=cl_f)
        anR, poR, fpR, zrR = gait_foot(rig, -1, p, stride, lift, duty, clearance=cl_f)
        hy = (0.016 - 0.026 * math.cos(2 * w)) if is_run else (-0.016 - 0.012 * math.cos(2 * w))
        hx = (0.016 if not is_run else 0.01) * math.sin(w)
        spec['hips_pos'] = tuple(hips_rest + np.array([hx, hy, 0.0]))
        # Pelvis yaw: qy(-θ) brings +X (left) hip forward
        spec['hips_q'] = qeuler_xyz(3.0 if is_run else 0.0, -7.0 * math.cos(w), -3.0 * math.sin(w))
        lean = 15.0 if is_run else 4.0
        spec['world_q']['Spine'] = qeuler_xyz(lean * 0.45, 4.0 * math.cos(w), -2.0 * math.sin(w))
        spec['world_q']['Chest'] = qeuler_xyz(lean, 11.0 * math.cos(w) if is_run else 8.0 * math.cos(w), -4.0 * math.sin(w))
        spec['world_q']['Neck'] = qeuler_xyz(-lean * 0.4, -3.0 * math.cos(w), 1.5 * math.sin(w))
        spec['world_q']['Head'] = qeuler_xyz(-lean * 0.6 - 2.0, -3.0 * math.cos(w + 0.3), 2.0 * math.sin(w))
        # Contralateral arms: left leg forward (zrL > 0) -> left arm back (z negative)
        ampZ = (0.155 if is_run else 0.085) * sc
        ampY = 0.05 if is_run else 0.014
        bL = np.array(base_arm_spec(rig, 1, reach_k=0.84 if not is_run else 0.72)[0])
        bR = np.array(base_arm_spec(rig, -1, reach_k=0.84 if not is_run else 0.72)[0])
        if is_run:
            # Runner pumping hands: base near chest height in front
            bL = np.array([0.13, shY - 0.06, 0.12])
            bR = np.array([-0.13, shY - 0.06, 0.12])
            wL = bL + np.array([-0.02 * math.cos(w), ampY * math.cos(w) + 0.04 * zrL, -ampZ * zrL])
            wR = bR + np.array([0.02 * math.cos(w), -ampY * math.cos(w) - 0.04 * zrR, -ampZ * zrR])
            poleL = (0.32, shY - 0.22, -0.18)
            poleR = (-0.32, shY - 0.22, -0.18)
            hdL = nrm((0.1, 0.75, 0.65))
            hdR = nrm((-0.1, 0.75, 0.65))
            spec['arm']['_L'] = (tuple(wL), poleL, hdL, 0.0)
            spec['arm']['_R'] = (tuple(wR), poleR, hdR, 0.0)
        else:
            wL = bL + np.array([0.0, ampY * max(0.0, -zrL), -ampZ * zrL])
            wR = bR + np.array([0.0, ampY * max(0.0, -zrR), -ampZ * zrR])
            spec['arm']['_L'] = (tuple(wL), base_arm_spec(rig, 1)[1], None, 0.0)
            spec['arm']['_R'] = (tuple(wR), base_arm_spec(rig, -1)[1], None, 0.0)
        spec['leg']['_L'] = (anL, poL, fpL)
        spec['leg']['_R'] = (anR, poR, fpR)
        spec['local_q'].update(skirt_local_flare((5.0 if is_run else 3.0) * sk_fl + (3.0 * math.sin(2 * w) * sk_fl), 2.0 * math.sin(w)))
        spec['local_q'].update(hair_local_sway(rig, t1x=(12.0 if is_run else 5.0) + (8.0 if is_run else 3.0) * math.cos(2 * w),
                                               t2x=(14.0 if is_run else 5.0) * math.cos(2 * w - 0.8),
                                               t0x=(10.0 if is_run else 4.0) + 6.0 * math.cos(2 * w - 0.5),
                                               t1z=4.0 * math.sin(w), t0z=3.0 * math.sin(w)))

    elif name == 'wave':
        wosc = 2.0 * math.pi * 4.0 * p  # 4 waves per loop
        osc = math.sin(wosc)
        hy = -0.012
        spec['hips_pos'] = tuple(hips_rest + np.array([0.014, hy, 0.0]))
        spec['hips_q'] = qeuler_xyz(0.0, -4.0, -3.0)
        spec['world_q']['Spine'] = qeuler_xyz(1.0, 3.0, 2.0)
        spec['world_q']['Chest'] = qeuler_xyz(2.0, -5.0 + 2.0 * osc, -4.0)
        spec['world_q']['Neck'] = qeuler_xyz(0.0, 4.0, -4.0)
        spec['world_q']['Head'] = qeuler_xyz(-4.0, 7.0 + 3.0 * osc, -10.0 + 1.5 * osc)
        wLx = shX + (0.125 + 0.022 * osc) * sc
        wLy = shY + (0.135 + 0.008 * math.cos(wosc)) * sc
        wLz = 0.08
        hdL = nrm((0.42 * math.sin(wosc + 0.6), 1.0, 0.15))
        poleL = (shX + 0.26 * sc, shY - 0.06, -0.06)
        spec['arm']['_L'] = ((wLx, wLy, wLz), poleL, hdL, 25.0)
        wR = np.array(base_arm_spec(rig, -1, (-0.02, 0.015, 0.01), reach_k=0.88)[0])
        spec['arm']['_R'] = (tuple(wR), base_arm_spec(rig, -1)[1], None, 0.0)
        anL = list(stand_leg_spec(rig, 1)[0])
        spec['leg']['_L'] = stand_leg_spec(rig, 1, anL)
        anR = list(stand_leg_spec(rig, -1)[0]); anR[2] -= 0.022
        spec['leg']['_R'] = stand_leg_spec(rig, -1, anR)
        spec['local_q'].update(skirt_local_flare(3.0 * sk_fl, 2.0))
        spec['local_q'].update(hair_local_sway(rig, t1x=3.0 * math.sin(w - 0.5), t2x=4.0 * math.sin(w - 0.8), t1z=-3.0 + 1.5 * osc, t2z=2.0 * osc))

    elif name == 'heart':
        yN = rig.pos[rig.bindex['Neck'], 1]
        pulse = math.sin(2.0 * w)  # heartbeat pop twice per loop
        spec['hips_pos'] = tuple(hips_rest + np.array([0.0, -0.012 + 0.003 * pulse, 0.0]))
        spec['hips_q'] = qeuler_xyz(0.0, 3.0 * math.sin(w), -2.0 * math.sin(w))
        spec['world_q']['Spine'] = qeuler_xyz(2.0, -2.0 * math.sin(w), 0.0)
        spec['world_q']['Chest'] = qeuler_xyz(1.0, -4.0 + 2.0 * math.sin(w), -4.0)
        spec['world_q']['Neck'] = qeuler_xyz(1.0, -2.0, -4.0)
        spec['world_q']['Head'] = qeuler_xyz(2.5 + 1.5 * pulse, -5.0, -11.0 + 2.0 * math.sin(w))
        wy = yN - 0.030 + 0.004 * pulse
        wz = 0.19 + 0.012 * pulse
        wx = 0.092 * sc
        hdL = nrm((-0.55, 0.36, 0.06))
        hdR = nrm((0.55, 0.36, 0.06))
        poleL = (0.31, shY - 0.24, 0.02)
        poleR = (-0.31, shY - 0.24, 0.02)
        spec['arm']['_L'] = ((wx, wy, wz), poleL, hdL, -20.0)
        spec['arm']['_R'] = ((-wx, wy, wz), poleR, hdR, 20.0)
        anL = [0.056, cfg['leg']['ankle'][1], cfg['leg']['ankle'][2] + 0.012]
        anR = [-0.056, cfg['leg']['ankle'][1], cfg['leg']['ankle'][2] - 0.012]
        spec['leg']['_L'] = stand_leg_spec(rig, 1, anL)
        spec['leg']['_R'] = stand_leg_spec(rig, -1, anR)
        spec['local_q'].update(skirt_local_flare(2.0 * sk_fl))
        spec['local_q'].update(hair_local_sway(rig, t1x=2.5 * math.sin(w - 0.5), t2x=3.5 * math.sin(w - 0.8), t0x=2.0 * math.sin(w - 0.5)))

    elif name == 'bow':
        b = eval_keys([(0.0, 0.0), (0.20, 1.0), (0.50, 1.0), (0.76, 0.0), (1.0, 0.0)], p)
        wy0, wy1, wy2 = cfg['skirt']['waist_y'], cfg['skirt']['hem_y'], cfg['skirt']['waist_y']
        sk = cfg['skirt']
        hy = -0.012 - 0.018 * b
        hz = -0.035 * b
        spec['hips_pos'] = tuple(hips_rest + np.array([0.0, hy, hz]))
        spec['hips_q'] = qx(10.0 * b)
        spec['world_q']['Spine'] = qeuler_xyz(20.0 * b, 0.0, 0.0)
        spec['world_q']['Chest'] = qeuler_xyz(42.0 * b, 0.0, 0.0)
        spec['world_q']['Neck'] = qeuler_xyz(32.0 * b, 0.0, 0.0)
        spec['world_q']['Head'] = qeuler_xyz(26.0 * b, 0.0, 0.0)
        # Hands hold skirt sides (move with hips slightly so stay on skirt)
        hand_y = sk['waist_y'] - 0.045 - 0.03 * b
        hand_x = (0.185 + 0.02 * b) * max(0.85, sc)
        hand_z = 0.085 + 0.02 * b
        hdL = nrm((0.3, -0.9, -0.1))
        hdR = nrm((-0.3, -0.9, -0.1))
        poleL = (0.32, shY - 0.20, -0.10)
        poleR = (-0.32, shY - 0.20, -0.10)
        if b < 0.35:
            k = b / 0.35
            bL = np.array(base_arm_spec(rig, 1)[0])
            bR = np.array(base_arm_spec(rig, -1)[0])
            wLt = tuple(bL * (1 - k) + np.array([hand_x, hand_y, hand_z]) * k)
            wRt = tuple(bR * (1 - k) + np.array([-hand_x, hand_y, hand_z]) * k)
        else:
            wLt = (hand_x, hand_y, hand_z)
            wRt = (-hand_x, hand_y, hand_z)
        spec['arm']['_L'] = (wLt, poleL, hdL, 0.0)
        spec['arm']['_R'] = (wRt, poleR, hdR, 0.0)
        spec['leg']['_L'] = stand_leg_spec(rig, 1)
        spec['leg']['_R'] = stand_leg_spec(rig, -1)
        # Skirt pulled slightly by hands + back skirt flares with bow
        spec['local_q']['Skirt_F'] = qx(-4.0 * b)
        spec['local_q']['Skirt_B'] = qx(8.0 * b)
        spec['local_q']['Skirt_L'] = qz(6.0 * b)
        spec['local_q']['Skirt_R'] = qz(-6.0 * b)
        spec['local_q'].update({k2: v for k2, v in hair_local_sway(rig, t0x=14.0 * b, t1x=12.0 * b, t2x=16.0 * b).items() if k2 not in spec['local_q']})

    elif name == 'dance':
        hy = -0.032 + 0.02 * math.cos(2 * w)
        hx = 0.032 * math.sin(w)
        spec['hips_pos'] = tuple(hips_rest + np.array([hx, hy, 0.0]))
        spec['hips_q'] = qeuler_xyz(0.0, 11.0 * math.sin(w), 5.5 * math.sin(w))
        spec['world_q']['Spine'] = qeuler_xyz(3.0, -5.0 * math.sin(w), -4.0 * math.sin(w))
        spec['world_q']['Chest'] = qeuler_xyz(5.0 + 4.0 * math.cos(2 * w), -13.0 * math.sin(w), -9.0 * math.sin(w))
        spec['world_q']['Neck'] = qeuler_xyz(-2.0, 4.0 * math.sin(w), 3.0 * math.sin(w))
        spec['world_q']['Head'] = qeuler_xyz(-4.0 + 5.0 * math.cos(2 * w), 11.0 * math.sin(w + 0.6), -9.0 * math.sin(w - 0.4))

        def dance_wrist(ph, side):
            baseL = [(0.0, (0.20, shY - 0.02, 0.16)), (0.25, (0.12, shY - 0.10, 0.21)), (0.5, (0.22, shY + 0.08, 0.12)), (0.75, (0.25, shY - 0.10, 0.14)), (1.0, (0.20, shY - 0.02, 0.16))]
            # Scale y offsets relative to shY and x by sc
            keys = []
            for pk, v in baseL:
                keys.append((pk, np.array([(side * v[0]) * sc, shY + (v[1] - 0.86) * sc, v[2]])))
            return eval_keys(keys, ph % 1.0)

        wL = dance_wrist(p, 1)
        wR = dance_wrist(p + 0.5, -1)
        poleL = (0.34, shY - 0.24, -0.04)
        poleR = (-0.34, shY - 0.24, -0.04)
        hdL = nrm((0.2, 0.75, 0.65))
        hdR = nrm((-0.2, 0.75, 0.65))
        spec['arm']['_L'] = (tuple(wL), poleL, hdL, 0.0)
        spec['arm']['_R'] = (tuple(wR), poleR, hdR, 0.0)
        # Step-touch feet
        for side, sfx in ((1, '_L'), (-1, '_R')):
            liftS = max(0.0, math.sin(w + (0.0 if side > 0 else math.pi))) * 0.028
            an = [side * cfg['leg']['ankle'][0] * 1.05 + side * 0.02 * math.sin(w), cfg['leg']['ankle'][1] + liftS, cfg['leg']['ankle'][2]]
            spec['leg'][sfx] = stand_leg_spec(rig, side, an, foot_pitch=8.0 if liftS > 0.005 else 0.0)
        spec['local_q'].update(skirt_local_flare((9.0 + 4.0 * math.cos(2 * w)) * sk_fl, 5.0 * math.sin(w)))
        spec['local_q'].update(hair_local_sway(rig, t1x=6.0 * math.cos(2 * w), t2x=8.0 * math.sin(2 * w - 0.7), t0x=5.0 * math.cos(2 * w - 0.5), t1z=6.0 * math.sin(w - 0.5), t2z=7.0 * math.sin(w - 0.9), t0z=4.0 * math.sin(w - 0.5)))

    elif name == 'magic':
        yN = rig.pos[rig.bindex['Neck'], 1]
        circ = 4.0 * math.pi * p  # two circles per loop
        floatY = 0.018 + 0.012 * math.sin(w)
        spec['hips_pos'] = tuple(hips_rest + np.array([0.0, floatY, 0.0]))
        spec['hips_q'] = qeuler_xyz(0.0, 6.0 * math.sin(w), 2.0 * math.sin(w))
        spec['world_q']['Spine'] = qeuler_xyz(-2.0, -3.0, 1.0)
        spec['world_q']['Chest'] = qeuler_xyz(-5.0, -7.0 + 4.0 * math.sin(w), 3.0)
        spec['world_q']['Neck'] = qeuler_xyz(-3.0, -5.0, 3.0)
        spec['world_q']['Head'] = qeuler_xyz(-6.0, -13.0 + 4.0 * math.cos(circ), 8.0)
        # Right hand traces magic circle on -X side front
        cx, cy, cz = -0.075 * sc, yN + 0.005, 0.185
        wR = (cx + 0.062 * math.cos(circ) * sc, cy + 0.062 * math.sin(circ) * sc, cz)
        hdR = nrm((0.25, 0.35, 0.9))
        poleR = (-0.30, shY - 0.22, -0.08)
        spec['arm']['_R'] = (wR, poleR, hdR, 10.0 * math.sin(circ))
        # Left hand open to the sky on +X side
        wL = (shX + 0.15 * sc, shY + 0.045 * sc, 0.10)
        hdL = nrm((0.45, 0.86, 0.2))
        poleL = (shX + 0.25 * sc, shY - 0.10, -0.10)
        spec['arm']['_L'] = (wL, poleL, hdL, 0.0)
        # Floating feet slightly tucked with pointed toes
        for side, sfx in ((1, '_L'), (-1, '_R')):
            an = [side * cfg['leg']['ankle'][0], cfg['leg']['ankle'][1] + 0.035 + floatY * 0.8, cfg['leg']['ankle'][2] - 0.018]
            spec['leg'][sfx] = stand_leg_spec(rig, side, an, foot_pitch=18.0)
        spec['local_q'].update(skirt_local_flare((11.0 + 3.0 * math.sin(w)) * sk_fl))
        spec['local_q'].update(hair_local_sway(rig, t0x=6.0 + 3.0 * math.sin(w), t1x=7.0 + 3.0 * math.sin(w - 0.5), t2x=9.0 * math.sin(w - 0.8), t1z=3.0 * math.sin(w), t2z=4.0 * math.sin(w - 0.5)))

    elif name == 'jump':
        hips_dy = eval_keys([(0.0, 0.0), (0.16, -0.062), (0.30, 0.13), (0.43, 0.175), (0.58, 0.09), (0.70, -0.045), (0.84, -0.008), (1.0, 0.0)], p)
        spec['hips_pos'] = tuple(hips_rest + np.array([0.0, hips_dy, 0.0]))
        spec['hips_q'] = qx(4.0 * bell(p, 0.16, 0.08) - 4.0 * bell(p, 0.43, 0.1))
        lean = eval_keys([(0.0, 2.0), (0.16, 20.0), (0.30, -4.0), (0.45, -8.0), (0.70, 16.0), (0.85, 4.0), (1.0, 2.0)], p)
        spec['world_q']['Spine'] = qeuler_xyz(lean * 0.45, 0.0, 0.0)
        spec['world_q']['Chest'] = qeuler_xyz(lean, 0.0, 0.0)
        spec['world_q']['Neck'] = qeuler_xyz(-lean * 0.3, 0.0, 0.0)
        spec['world_q']['Head'] = qeuler_xyz(-lean * 0.5 - 3.0, 0.0, 0.0)
        air = bell(p, 0.43, 0.14)
        arm_dy_keys = [(0.0, -0.17), (0.16, -0.25), (0.30, 0.14), (0.44, 0.18), (0.62, -0.02), (0.72, -0.22), (0.88, -0.18), (1.0, -0.17)]
        arm_z_keys = [(0.0, 0.05), (0.16, -0.13), (0.30, 0.07), (0.44, 0.08), (0.62, 0.14), (0.72, 0.10), (0.88, 0.05), (1.0, 0.05)]
        wy = shY + eval_keys(arm_dy_keys, p) * sc
        wz = eval_keys(arm_z_keys, p)
        wx = shX + (0.13 if air < 0.5 else 0.145) * sc + 0.02 * air * sc
        hd_up = nrm((0.28, 1.0, 0.1))
        hd_dn = nrm((0.35, -0.7, 0.3))
        hd = tuple(nrm((1 - air) * hd_dn + air * hd_up))
        poleL = (shX + 0.24 * sc, shY - 0.05 - 0.1 * (1 - air), -0.10)
        poleR = (-shX - 0.24 * sc, shY - 0.05 - 0.1 * (1 - air), -0.10)
        spec['arm']['_L'] = ((wx, wy, wz), poleL, hd, 0.0)
        spec['arm']['_R'] = ((-wx, wy, wz), poleR, hd, 0.0)
        # Feet: on ground when hips down, lifted in air, cute left knee kick mid-air
        ay0 = cfg['leg']['ankle'][1]
        az0 = cfg['leg']['ankle'][2]
        ground_off = max(0.0, hips_dy) * 0.90
        kickL = 0.065 * bell(p, 0.44, 0.11)
        crouch_lift = 0.008 * bell(p, 0.17, 0.10)
        anL = (cfg['leg']['ankle'][0], ay0 + ground_off + kickL + crouch_lift, az0 + 0.03 * kickL / 0.065)
        anR = (-cfg['leg']['ankle'][0], ay0 + ground_off + crouch_lift, az0 - 0.01)
        spec['leg']['_L'] = stand_leg_spec(rig, 1, anL, foot_pitch=22.0 * air)
        spec['leg']['_R'] = stand_leg_spec(rig, -1, anR, foot_pitch=24.0 * air)
        spec['local_q'].update(skirt_local_flare((16.0 * air + 4.0 * bell(p, 0.16, 0.08)) * sk_fl))
        spec['local_q'].update(hair_local_sway(rig, t0x=-14.0 * air + 16.0 * bell(p, 0.18, 0.06) - 12.0 * bell(p, 0.70, 0.05), t1x=-12.0 * air, t2x=-18.0 * air, t1z=6.0 * air))

    elif name == 'spin':
        ang = -360.0 * p
        spec['hips_q'] = qy(ang)
        spec['hand_follow_q'] = qy(ang)
        spec['foot_frame_q'] = qy(ang)
        hy = -0.012 + 0.018 * math.sin(w) ** 2
        spec['hips_pos'] = tuple(hips_rest + np.array([0.0, hy, 0.0]))
        spec['local_q']['Spine'] = qeuler_xyz(0.0, 0.0, 2.0 * math.sin(w))
        spec['local_q']['Chest'] = qeuler_xyz(-2.0, 0.0, 3.0 * math.sin(w))
        spec['local_q']['Head'] = qeuler_xyz(-3.0, 0.0, 8.0)  # head rotates with body (music-box spin)
        openK = 0.5 - 0.5 * math.cos(2.0 * w)  # 0 closed -> 1 open twice per turn
        wLx = (0.11 + 0.13 * openK) * sc + shX * (1 - sc)
        wLy = shY - 0.02 + 0.06 * openK * sc
        wLz = 0.245 - 0.15 * openK
        wRz = 0.255 - 0.16 * openK
        spec['arm']['_L'] = ((wLx, wLy, wLz), (0.36, shY - 0.14, -0.05), nrm((0.5, 0.5, 0.6)), 0.0)
        spec['arm']['_R'] = ((-wLx, wLy, wRz), (-0.36, shY - 0.14, -0.05), nrm((-0.5, 0.5, 0.6)), 0.0)
        # Foot targets given in rest model coords (solver rotates them by foot_frame_q)
        spec['leg']['_L'] = stand_leg_spec(rig, 1)
        spec['leg']['_R'] = stand_leg_spec(rig, -1)
        fl = (16.0 + 5.0 * openK) * sk_fl
        spec['local_q'].update(skirt_local_flare(fl))
        spec['local_q'].update(hair_local_sway(rig, t0x=8.0, t1x=9.0, t2x=10.0, t1z=10.0 + 3.0 * openK, t2z=8.0))

    elif name == 'peace':
        yHd = cfg['head'][1]
        bounce = math.sin(w)
        spec['hips_pos'] = tuple(hips_rest + np.array([0.012, -0.012 + 0.004 * bounce, 0.0]))
        spec['hips_q'] = qeuler_xyz(0.0, -3.0, -3.5)
        spec['world_q']['Spine'] = qeuler_xyz(1.0, 2.0, -2.0)
        spec['world_q']['Chest'] = qeuler_xyz(2.0, 3.0, -4.5)
        spec['world_q']['Neck'] = qeuler_xyz(0.0, -3.0, 5.0)
        spec['world_q']['Head'] = qeuler_xyz(-3.0 + 1.5 * bounce, -7.0, 13.0 + 1.5 * math.sin(w + 0.5))
        # Peace hand on -X beside cheek
        wR = (-shX - 0.068 * sc, yHd + (0.055 if cfg.get('gid') == 2 else 0.025) + 0.004 * bounce, 0.16 + (0.02 if cfg.get('gid') == 2 else 0.0))
        poleR = (-shX - 0.26 * sc, shY - 0.17, 0.04)
        hdR = nrm((-0.2, 1.0, 0.12))
        htwist_peace_r = {1: -20.0, 2: 5.0, 3: -40.0, 4: -60.0, 5: -32.0}.get(cfg.get('gid', 1), 0.0)
        spec['arm']['_R'] = (wR, poleR, hdR, htwist_peace_r)
        # Left little cat-paw fist near chin
        wL = (shX + 0.045 * sc, yHd - 0.105 + 0.005 * bounce, 0.175)
        poleL = (shX + 0.25 * sc, shY - 0.25, -0.02)
        hdL = nrm((0.0, 1.0, 0.22))
        spec['arm']['_L'] = (wL, poleL, hdL, -10.0)
        spec['leg']['_L'] = stand_leg_spec(rig, 1, (cfg['leg']['ankle'][0] * 0.88, cfg['leg']['ankle'][1], cfg['leg']['ankle'][2] + 0.022))
        spec['leg']['_R'] = stand_leg_spec(rig, -1, (-cfg['leg']['ankle'][0] * 0.88, cfg['leg']['ankle'][1], cfg['leg']['ankle'][2]))
        spec['local_q'].update(skirt_local_flare(3.0 * sk_fl))
        spec['local_q'].update(hair_local_sway(rig, t0x=2.5 * math.sin(w), t1x=3.0 * math.sin(w - 0.4), t2x=4.0 * math.sin(w - 0.7), t1z=3.0, t2z=2.0))

    elif name == 'pose':
        sk_wy = cfg['skirt']['waist_y']
        spec['hips_pos'] = tuple(hips_rest + np.array([0.01, -0.012 + 0.003 * math.sin(w), 0.0]))
        spec['hips_q'] = qeuler_xyz(0.0, -8.0, -3.0)
        spec['world_q']['Spine'] = qeuler_xyz(-1.0, -5.0, -2.0)
        spec['world_q']['Chest'] = qeuler_xyz(-2.0, -12.0 + 3.0 * math.sin(w), -5.0)
        spec['world_q']['Neck'] = qeuler_xyz(0.0, 8.0, -3.0)
        spec['world_q']['Head'] = qeuler_xyz(-4.0, 12.0 + 4.0 * math.sin(w), -9.0)
        wR = (-(0.20 + 0.008 * math.sin(w)) * sc - shX * (1 - sc) * 0.2, sk_wy - 0.05, 0.10)
        spec['arm']['_R'] = (wR, (-shX - 0.24 * sc, shY - 0.22, -0.06), nrm((-0.4, -0.75, 0.2)), 0.0)
        wL = (shX + (0.17 + 0.01 * math.sin(w)) * sc, shY - 0.02 + 0.015 * math.sin(w + 0.6), 0.11)
        spec['arm']['_L'] = (wL, (shX + 0.26 * sc, shY - 0.12, -0.10), nrm((0.9, -0.05 + 0.08 * math.sin(w), 0.35)), 0.0)
        spec['leg']['_L'] = stand_leg_spec(rig, 1, (cfg['leg']['ankle'][0] * 1.02, cfg['leg']['ankle'][1], cfg['leg']['ankle'][2] - 0.012))
        spec['leg']['_R'] = stand_leg_spec(rig, -1, (-cfg['leg']['ankle'][0] * 1.08, cfg['leg']['ankle'][1], cfg['leg']['ankle'][2] + 0.04), foot_pitch=5.0)
        spec['local_q'].update(skirt_local_flare(5.0 * sk_fl, 2.0 * math.sin(w)))
        spec['local_q'].update(hair_local_sway(rig, t1x=2.5 * math.sin(w), t2x=4.0 * math.sin(w - 0.5), t0x=2.0 * math.sin(w - 0.4), t1z=2.0 * math.sin(w - 0.3)))

    # Finger chains (skipped for walk so mocap walk output stays bit-identical)
    import finger_pose
    finger_pose.apply_clip_fingers(rig, name, p, spec['local_q'])

    return spec


# ---------------------------------------------------------------------------
# Sample all clips and bake into glTF animations
# ---------------------------------------------------------------------------
def q_slerp_unit(a, b, t):
    a = qnorm(a); b = qnorm(b)
    d = float(np.dot(a, b))
    if d < 0.0:
        b = -b
        d = -d
    d = min(1.0, max(-1.0, d))
    if d > 0.9995:
        return qnorm(a + t * (b - a))
    th0 = math.acos(d)
    th = th0 * t
    sin0 = math.sin(th0)
    s0 = math.sin(th0 - th) / sin0
    s1 = math.sin(th) / sin0
    return qnorm(a * s0 + b * s1)


def _overlay_mocap_fingers(rig, name, res):
    """Apply procedural finger presets onto MoCap-sampled walk/run tracks (mocap only drives body/arm)."""
    import finger_pose
    n_fr = len(res['times'])
    dur = float(res.get('duration', 1.0)) or 1.0
    t_arr = res['times']
    presets = []
    all_bn = set()
    for k in range(n_fr):
        p = (float(t_arr[k]) / dur) % 1.0 if dur > 1e-6 else (k % max(1, n_fr - 1)) / max(1, n_fr - 1)
        lqd = {}
        finger_pose.apply_clip_fingers(rig, name, p, lqd)
        presets.append(lqd)
        all_bn.update(lqd.keys())
    for bn in sorted(all_bn):
        bi = rig.bindex.get(bn)
        if bi is None:
            continue
        base_arr = res['rot'].get(bi)
        if base_arr is not None:
            arr = np.array(base_arr, dtype=np.float32, copy=True)
        else:
            arr = np.tile(np.array([0.0, 0.0, 0.0, 1.0], dtype=np.float32), (n_fr, 1))
        for k in range(n_fr):
            if bn in presets[k]:
                arr[k] = np.asarray(qnorm(presets[k][bn]), dtype=np.float32)
        res['rot'][bi] = arr
    return res


def sample_clip(rig, solver, name, duration, fps=24):
    if name == 'walk' and not globals().get('DISABLE_MOCAP_WALK', False):
        import mocap_walk
        return _overlay_mocap_fingers(rig, name, mocap_walk.sample_mocap_walk(rig, solver, name, duration, fps=fps))
    if name == 'run' and not globals().get('DISABLE_MOCAP_RUN', False):
        import mocap_run
        return _overlay_mocap_fingers(rig, name, mocap_run.sample_mocap_run(rig, solver, name, duration, fps=fps))
    n_int = max(8, int(round(duration * fps)))
    n_fr = n_int + 1
    times = np.array([k * duration / n_int for k in range(n_fr)], dtype=np.float32)
    solver.prev_h = {}
    solver._keep_temporal = True
    raw_lq = np.zeros((n_fr, rig.nb, 4), dtype=np.float64)
    hips_pos_arr = np.zeros((n_fr, 3), dtype=np.float64)
    for k in range(n_fr):
        p = (k % n_int) / n_int
        spec = clip_spec(rig, name, p)
        lq, hips_t, wt_fk, _ = solver.solve(spec)
        for i in range(rig.nb):
            raw_lq[k, i] = qnorm(lq[i])
        # Procedural skirt follow (baked on Skirt_F below using positions from solver)
        bi_map = rig.bindex
        kl_knee = wt_fk[bi_map['LowerLeg_L']]
        kr_knee = wt_fk[bi_map['LowerLeg_R']]
        hl_hip = wt_fk[bi_map['UpperLeg_L']]
        hr_hip = wt_fk[bi_map['UpperLeg_R']]
        fwdMax = max(0.0, float(kl_knee[2] - hl_hip[2]), float(kr_knee[2] - hr_hip[2]))
        flare_scale = rig.cfg.get('leg_swing', 1.0)
        skirtLiftDeg = min(22.0, fwdMax * 220.0) * flare_scale
        if skirtLiftDeg > 0.05 and 'Skirt_F' in bi_map:
            base_sf = spec.get('local_q', {}).get('Skirt_F', qid())
            raw_lq[k, bi_map['Skirt_F']] = qnorm(qmul(base_sf, qx(-skirtLiftDeg)))
        hips_pos_arr[k] = hips_t
    solver._keep_temporal = False

    # Temporal max-step limiting with exact SLERP (guarantees adjacent angle <= max_step_rad)
    max_step_rad = math.radians(16.0)
    smooth_lq = raw_lq.copy()
    for i in range(rig.nb):
        qs = smooth_lq[:, i, :].copy()
        # Light pre-filter to remove single-frame outliers first (2 passes)
        for _f in range(2):
            prev_arr = qs.copy()
            for k in range(1, n_fr - 1):
                a = prev_arr[k - 1].copy(); b = prev_arr[k + 1].copy()
                if np.dot(a, b) < 0.0:
                    b = -b
                qs[k] = q_slerp_unit(q_slerp_unit(qs[k], a, 0.35), q_slerp_unit(qs[k], b, 0.35), 0.5)
        # Exact SLERP clamp forward then backward (for loop closure) then forward
        for direction in ('fwd', 'bwd', 'fwd'):
            if direction == 'fwd':
                for k in range(1, n_fr):
                    qp = qs[k - 1]; qc = qs[k].copy()
                    if np.dot(qp, qc) < 0.0:
                        qc = -qc
                    d = float(np.clip(np.dot(qp, qc), -1.0, 1.0))
                    ang = 2.0 * math.acos(d)
                    if ang > max_step_rad:
                        qs[k] = q_slerp_unit(qp, qc, max_step_rad / ang)
                    else:
                        qs[k] = qnorm(qc)
            else:
                qs[n_fr - 1] = qs[0].copy()
                for k in range(n_fr - 2, -1, -1):
                    qn = qs[k + 1].copy(); qc = qs[k].copy()
                    if np.dot(qn, qc) < 0.0:
                        qc = -qc
                    d = float(np.clip(np.dot(qn, qc), -1.0, 1.0))
                    ang = 2.0 * math.acos(d)
                    if ang > max_step_rad:
                        qs[k] = q_slerp_unit(qn, qc, max_step_rad / ang)
                    else:
                        qs[k] = qnorm(qc)
                qs[n_fr - 1] = qs[0].copy()
        smooth_lq[:, i, :] = qs
    for i in range(rig.nb):
        arr = smooth_lq[:, i, :]
        for k in range(1, n_fr):
            if np.dot(arr[k], arr[k - 1]) < 0.0:
                arr[k] = -arr[k]
    rot_tracks = {i: smooth_lq[:, i, :] for i in range(rig.nb)}
    # Drop constant identity rotation tracks
    active_rot = {}
    ident = np.array([0.0, 0.0, 0.0, 1.0])
    for i, arr in rot_tracks.items():
        if np.max(np.abs(arr - ident[None, :])) > 1e-4:
            active_rot[i] = arr.astype(np.float32)
    # Exact ground-support post pass on final smoothed rotations (prevents sole penetration after SLERP limiting)
    bi_g = rig.bindex
    fl = rig.cfg['leg']
    sole_local_pts = []
    for sfx, sgn in (('_L', 1), ('_R', -1)):
        an_r = np.array([sgn * fl['ankle'][0], fl['ankle'][1], fl['ankle'][2]], dtype=np.float64)
        sole_local_pts.append((
            bi_g['Foot' + sfx],
            an_r + np.array([0.0, 0.0 - an_r[1], 0.072]),   # toe tip sole rest (y≈0)
            an_r + np.array([0.0, 0.0 - an_r[1], -0.028]),  # heel sole rest (y≈0)
            an_r + np.array([0.0, 0.0 - an_r[1], 0.03]),    # midfoot sole rest
        ))
    lifts = np.zeros(n_fr, dtype=np.float64)
    for k in range(n_fr):
        wt_k, wq_k = rig.fk(smooth_lq[k], hips_pos=hips_pos_arr[k])
        sy = 999.0
        for fb, p1, p2, p3 in sole_local_pts:
            for pw in (p1, p2, p3):
                qdef = wt_k[fb] + qrot(wq_k[fb], pw - rig.pos[fb])
                if qdef[1] < sy:
                    sy = float(qdef[1])
        if sy < 0.004:
            lifts[k] = min(0.03, 0.004 - sy)
    # smooth lifts lightly (3-point circular filter, 2 passes) to keep hip trajectory smooth
    for _ in range(3):
        lifts = 0.25 * np.roll(lifts, 1) + 0.5 * lifts + 0.25 * np.roll(lifts, -1)
    hips_pos_arr[:, 1] += lifts

    hips_rest_local = rig.local_rest_t[rig.bindex['Hips']]
    emit_hips_pos = np.max(np.abs(hips_pos_arr - hips_rest_local[None, :])) > 1e-4
    return {
        'name': name, 'duration': float(duration), 'times': times,
        'rot': active_rot, 'hips_pos': hips_pos_arr.astype(np.float32) if emit_hips_pos else None,
    }


# ---------------------------------------------------------------------------
# GLB writer (preserves baseColor texture, writes skins + animations)
# ---------------------------------------------------------------------------
class GlbBuilder:
    def __init__(self):
        self.chunks = []
        self.bvs = []
        self.accs = []
        self.cur = 0

    def push(self, data, target=None):
        off = self.cur
        self.chunks.append(data)
        self.cur += len(data)
        pad = (4 - (self.cur % 4)) % 4
        if pad:
            self.chunks.append(b'\x00' * pad)
            self.cur += pad
        bv = {'buffer': 0, 'byteOffset': off, 'byteLength': len(data)}
        if target:
            bv['target'] = target
        self.bvs.append(bv)
        return len(self.bvs) - 1

    def add_acc(self, bvi, ctype, count, typ, minmax=False, mn=None, mx=None):
        a = {'bufferView': bvi, 'componentType': ctype, 'count': int(count), 'type': typ}
        if minmax:
            a['min'] = [float(x) for x in mn]
            a['max'] = [float(x) for x in mx]
        self.accs.append(a)
        return len(self.accs) - 1


def build_rigged_glb(gid, out_path, fps=24, external_weights=None, expanded_mesh=None):
    src_path = os.path.join(ROOT, 'assets', 'silver-girls', f'girl{gid}.glb')
    bak = os.path.join(SCR, 'static-glb-backup', f'girl{gid}.glb')
    if os.path.exists(bak):
        src_path = bak  # always source clean static geometry & baseColor texture
    j, b = read_glb(src_path)
    prim = j['meshes'][0]['primitives'][0]
    pos0 = read_accessor(j, b, prim['attributes']['POSITION']).astype(np.float32)
    nrm0 = read_accessor(j, b, prim['attributes']['NORMAL']).astype(np.float32)
    uv0 = read_accessor(j, b, prim['attributes']['TEXCOORD_0']).astype(np.float32)
    tri0 = read_accessor(j, b, prim['indices']).astype(np.int64).reshape(-1, 3)

    cfg = CHAR_CFG[gid]
    rig = RigDef(cfg)
    solver = PoseSolver(rig)

    t0 = time.time()
    if external_weights is None:
        canon_w = os.path.join(ROOT, 'assets', 'silver-girls', 'weights', f'girl{gid}-weights.npz')
        if os.path.exists(canon_w):
            wz = np.load(canon_w)
            external_weights = (wz['Ji'].astype(np.uint8), wz['Wf'].astype(np.float32))
    if expanded_mesh is not None:
        if external_weights is None:
            raise ValueError('expanded_mesh requires external_weights')
        Ji, Wf = external_weights
        pos_e, nrm_e, uv_e, idx_e = expanded_mesh
        pos = pos_e.astype(np.float32)
        nrm_a = nrm_e.astype(np.float32)
        uv = uv_e.astype(np.float32)
        idx = idx_e.astype(np.int64)
    elif external_weights is not None:
        Ji, Wf = external_weights
        pos, nrm_a, uv, idx = pos0, nrm0, uv0, tri0.reshape(-1).astype(np.int64)
    else:
        Ji, Wf = compute_weights(rig, pos0, tri0.reshape(-1), uv0, j, b)
        pos, nrm_a, uv, idx = pos0, nrm0, uv0, tri0.reshape(-1).astype(np.int64)
    assert np.all(Wf.sum(axis=1) > 0.99)
    print(f'[girl{gid} {cfg["name"]}] weights packed in {time.time() - t0:.2f}s; bones={rig.nb}; verts={len(pos)}, tris={len(idx)//3}')

    # Print bone coverage diagnostics
    top1 = Ji[:, 0]
    for bi_idx, bone in enumerate(rig.bones):
        m = Wf[:, bi_idx] > 0.5 if False else (top1 == bi_idx)
        if m.sum() > 0:
            p = pos[m]
            print(f'  bone {bone["name"]:16s} top1={m.sum():6d} center=({p[:,0].mean():+.3f},{p[:,1].mean():+.3f},{p[:,2].mean():+.3f})')

    gb = GlbBuilder()
    # Copy baseColor image bytes only
    mat_src = j['materials'][0]
    mr_src = mat_src['pbrMetallicRoughness']
    bt_idx = mr_src['baseColorTexture']['index']
    src_img_i = j['textures'][bt_idx].get('source', bt_idx)
    im_bv = j['bufferViews'][j['images'][src_img_i]['bufferView']]
    bo = im_bv.get('byteOffset', 0)
    img_bytes = b[bo:bo + im_bv['byteLength']]
    img_bvi = gb.push(img_bytes)
    img_entries = [{'bufferView': img_bvi, 'mimeType': j['images'][src_img_i].get('mimeType', 'image/jpeg')}]

    pos_acc = gb.add_acc(gb.push(pos.tobytes(), 34962), 5126, len(pos), 'VEC3', True, pos.min(axis=0), pos.max(axis=0))
    nrm_acc = gb.add_acc(gb.push(nrm_a.tobytes(), 34962), 5126, len(nrm_a), 'VEC3')
    uv_acc = gb.add_acc(gb.push(uv.tobytes(), 34962), 5126, len(uv), 'VEC2')
    use_u16 = len(pos) < 65536 and int(idx.max()) < 65535
    idx_arr = idx.astype('<u2' if use_u16 else '<u4')
    idx_acc = gb.add_acc(gb.push(idx_arr.tobytes(), 34963), 5123 if use_u16 else 5125, len(idx_arr), 'SCALAR')
    ji_acc = gb.add_acc(gb.push(Ji.astype(np.uint8).tobytes(), 34962), 5121, len(Ji), 'VEC4')
    wf_acc = gb.add_acc(gb.push(Wf.astype('<f4').tobytes(), 34962), 5126, len(Wf), 'VEC4')

    # IBM: pure translation to rest bone position -> inverse translation -pos
    ibm = np.zeros((rig.nb, 16), dtype='<f4')
    for i in range(rig.nb):
        m = np.eye(4, dtype='<f4')
        m[:3, 3] = -rig.pos[i].astype(np.float32)
        # glTF matrix is column-major; numpy m is row-major -> m.T.ravel gives column-major
        ibm[i] = m.T.reshape(-1)
    ibm_acc = gb.add_acc(gb.push(ibm.tobytes()), 5126, rig.nb, 'MAT4')

    # Build bone nodes
    nodes = [{'name': 'MoeGirlMesh', 'mesh': 0, 'skin': 0}]
    bone_node_idx = []
    for i, bdef in enumerate(rig.bones):
        ni = len(nodes)
        bone_node_idx.append(ni)
        lt = rig.local_rest_t[i]
        nd = {'name': bdef['name'], 'translation': [round(float(lt[0]), 6), round(float(lt[1]), 6), round(float(lt[2]), 6)]}
        nodes.append(nd)
    # Link children
    for i in range(rig.nb):
        p = rig.parents[i]
        if p >= 0:
            nodes[bone_node_idx[p]].setdefault('children', []).append(bone_node_idx[i])

    # Bake animations
    animations = []
    for cname, clabel, dur in CLIPS_META:
        tc = time.time()
        res = sample_clip(rig, solver, cname, dur, fps=fps)
        in_acc = gb.add_acc(gb.push(res['times'].astype('<f4').tobytes()), 5126, len(res['times']), 'SCALAR',
                            True, [0.0], [float(res['duration'])])
        samplers = []
        channels = []
        for bi_idx, qarr in sorted(res['rot'].items()):
            out_acc = gb.add_acc(gb.push(qarr.astype('<f4').tobytes()), 5126, len(qarr), 'VEC4')
            si = len(samplers)
            samplers.append({'input': in_acc, 'output': out_acc, 'interpolation': 'LINEAR'})
            channels.append({'sampler': si, 'target': {'node': bone_node_idx[bi_idx], 'path': 'rotation'}})
        if res['hips_pos'] is not None:
            out_acc = gb.add_acc(gb.push(res['hips_pos'].astype('<f4').tobytes()), 5126, len(res['hips_pos']), 'VEC3')
            si = len(samplers)
            samplers.append({'input': in_acc, 'output': out_acc, 'interpolation': 'LINEAR'})
            channels.append({'sampler': si, 'target': {'node': bone_node_idx[rig.bindex['Hips']], 'path': 'translation'}})
        animations.append({'name': cname, 'samplers': samplers, 'channels': channels})
        print(f'  baked clip {cname:8s} ({clabel}) frames={len(res["times"])} rotTracks={len(res["rot"])} posTracks={1 if res["hips_pos"] is not None else 0} ({time.time()-tc:.2f}s)')

    # Stride standard motions (MIT, jakey / Stride; retargeted offline into tracks by stride_mocap.py)
    from stride_mocap import get_baked_stride_clips
    _st_clips = get_baked_stride_clips(gid, rig)
    for res_s in _st_clips:
        in_acc = gb.add_acc(gb.push(res_s['times'].astype('<f4').tobytes()), 5126, len(res_s['times']), 'SCALAR',
                            True, [0.0], [float(res_s['duration'])])
        samplers = []
        channels = []
        for bi_idx, qarr in sorted(res_s['rot'].items()):
            out_acc = gb.add_acc(gb.push(qarr.astype('<f4').tobytes()), 5126, len(qarr), 'VEC4')
            si = len(samplers)
            samplers.append({'input': in_acc, 'output': out_acc, 'interpolation': 'LINEAR'})
            channels.append({'sampler': si, 'target': {'node': bone_node_idx[bi_idx], 'path': 'rotation'}})
        out_acc = gb.add_acc(gb.push(res_s['hips_pos'].astype('<f4').tobytes()), 5126, len(res_s['hips_pos']), 'VEC3')
        si = len(samplers)
        samplers.append({'input': in_acc, 'output': out_acc, 'interpolation': 'LINEAR'})
        channels.append({'sampler': si, 'target': {'node': bone_node_idx[rig.bindex['Hips']], 'path': 'translation'}})
        animations.append({
            'name': res_s['name'], 'samplers': samplers, 'channels': channels,
            'extras': {'label': res_s['label'], 'loop': bool(res_s['loop']), 'source': 'Stride (MIT, jakey)'},
        })
    print(f'  appended {len(_st_clips)} Stride standard clips (total animations={len(animations)})', flush=True)

    new_mat = {
        'name': 'MoeGirlNPR',
        'pbrMetallicRoughness': {
            'baseColorFactor': [1.0, 1.0, 1.0, 1.0],
            'metallicFactor': 0.05,
            'roughnessFactor': 0.85,
            'baseColorTexture': {'index': 0, 'texCoord': 0},
        },
        'alphaMode': 'OPAQUE',
        'doubleSided': True,
    }

    root_bone_ni = bone_node_idx[rig.bindex['Root']]
    out_json = {
        'asset': {'version': '2.0', 'generator': 'Dragonfall Rig & NPR Baker (Hunyuan A-pose auto-skin + IK motion bake)'},
        'scene': 0,
        'scenes': [{'nodes': [0, root_bone_ni], 'name': 'Scene'}],
        'nodes': nodes,
        'meshes': [{'name': 'MoeGirlMesh', 'primitives': [{
            'attributes': {'POSITION': pos_acc, 'NORMAL': nrm_acc, 'TEXCOORD_0': uv_acc, 'JOINTS_0': ji_acc, 'WEIGHTS_0': wf_acc},
            'indices': idx_acc, 'material': 0, 'mode': 4
        }]}],
        'skins': [{'name': 'MoeGirlRig', 'joints': bone_node_idx, 'inverseBindMatrices': ibm_acc, 'skeleton': root_bone_ni}],
        'materials': [new_mat],
        'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}],
        'textures': [{'sampler': 0, 'source': 0}],
        'images': img_entries,
        'bufferViews': gb.bvs,
        'buffers': [{'byteLength': gb.cur}],
        'accessors': gb.accs,
        'animations': animations,
    }

    jbytes = json.dumps(out_json, separators=(',', ':'), ensure_ascii=False).encode('utf-8')
    jpad = (4 - (len(jbytes) % 4)) % 4
    jbytes += b' ' * jpad
    bin_bytes = b''.join(gb.chunks)
    total_len = 12 + 8 + len(jbytes) + 8 + len(bin_bytes)
    header = struct.pack('<III', 0x46546C67, 2, total_len)
    data = header + struct.pack('<II', len(jbytes), 0x4E4F534A) + jbytes + struct.pack('<II', len(bin_bytes), 0x004E4942) + bin_bytes
    with open(out_path, 'wb') as f:
        f.write(data)
    return rig, Ji, Wf, res, animations, out_json


# ---------------------------------------------------------------------------
# Pure-Python linear-blend skinning & pose contact-sheet renderer for QA
# ---------------------------------------------------------------------------
def skin_vertices(pos, Ji, Wf, rig, lq, hips_t):
    # Compute bone matrices: world_bone = T(wt) @ R(wq), vertex transform = sum w_k * (M_k @ IBM_k @ v)
    wt, wq = rig.fk(lq, hips_pos=hips_t + rig.pos[rig.bindex['Hips']])
    # Note rig.fk overrides Hips translation to hips_pos = hips_t + rest_hips_pos
    nb = rig.nb
    rot_m = np.zeros((nb, 3, 3), dtype=np.float64)
    tr_m = np.zeros((nb, 3), dtype=np.float64)
    for i in range(nb):
        q = wq[i]
        x, y, z, w = q
        rot_m[i] = np.array([
            [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
            [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
            [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
        ])
        # M @ IBM for point p: R @ (p - P_rest) + wt = R @ p + (wt - R @ P_rest)
        tr_m[i] = wt[i] - rot_m[i] @ rig.pos[i]
    out = np.zeros_like(pos, dtype=np.float64)
    p64 = pos.astype(np.float64)
    for k in range(4):
        j_idx = Ji[:, k].astype(int)
        wk = Wf[:, k].astype(np.float64)
        out += wk[:, None] * (np.einsum('nij,nj->ni', rot_m[j_idx], p64) + tr_m[j_idx])
    return out


def render_posed_sheet(gid, pos, uv, j, b, Ji, Wf, rig, solver, out_jpg):
    # sample colors per triangle vertex via barycentric random surface points (use original vertices + triangles raster-lite)
    # Faster: splat deformed triangle centroids + surface samples transformed by skinning of barycentric points
    # Precompute 4 surface samples per triangle -> plenty of points, deformed by weights interpolated from 3 verts
    tri = np.arange(len(idx_flat := read_accessor(j, b, j['meshes'][0]['primitives'][0]['indices']).astype(int))).reshape(-1, 3)
    # Use ~500k barycentric points
    N = 420000
    rng = np.random.default_rng(7)
    ti = rng.choice(len(tri), size=N)
    r1 = np.sqrt(rng.random(N)); r2 = rng.random(N)
    w0 = 1 - r1; w1 = r1 * (1 - r2); w2 = r1 * r2
    i0, i1, i2 = tri[ti, 0], tri[ti, 1], tri[ti, 2]
    # Precompute skinning matrices per frame instead of skinning 500k points 4 times (fast enough in numpy)
    bt_idx = j['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']
    src_img_i = j['textures'][bt_idx].get('source', bt_idx)
    bv_im = j['bufferViews'][j['images'][src_img_i]['bufferView']]
    bo = bv_im.get('byteOffset', 0)
    im = Image.open(io.BytesIO(b[bo:bo + bv_im['byteLength']])).convert('RGB')
    arr = np.asarray(im, dtype=np.uint8)
    th, tw = arr.shape[:2]
    uv0, uv1, uv2 = uv[i0], uv[i1], uv[i2]
    uvs = w0[:, None] * uv0 + w1[:, None] * uv1 + w2[:, None] * uv2
    ui = np.clip(((uvs[:, 0] % 1.0) * (tw - 1)).astype(int), 0, tw - 1)
    vi = np.clip(((uvs[:, 1] % 1.0) * (th - 1)).astype(int), 0, th - 1)
    cols = arr[vi, ui]

    # Poses to inspect: (clipName, phase)
    picks = []
    for cname, _, _ in CLIPS_META:
        ph = 0.42 if cname in ('wave', 'heart', 'peace', 'pose', 'magic', 'dance') else (0.30 if cname == 'bow' else (0.45 if cname == 'jump' else 0.2))
        picks.append((cname, ph))

    W, H = 420, 560
    cols_per = 6
    rows = int(math.ceil(len(picks) * 2 / cols_per))  # front + side for each pose
    sheet = Image.new('RGB', (cols_per * W, rows * H), (26, 28, 38))
    draw = ImageDraw.Draw(sheet)

    for idxp, (cname, ph) in enumerate(picks):
        spec = clip_spec(rig, cname, ph)
        lq, hips_t, wt, wq = solver.solve(spec)
        # transform surface sample positions directly via bone matrix weighted sum of vertex positions (exact LBS at sample level)
        # Precompute M = R(wq) and T = wt - R(wq) @ rest_pos for each bone
        nb = rig.nb
        Rm = np.zeros((nb, 3, 3))
        Tm = np.zeros((nb, 3))
        for i in range(nb):
            x, y, z, wq_ = wq[i]
            Rm[i] = np.array([
                [1 - 2 * (y * y + z * z), 2 * (x * y - z * wq_), 2 * (x * z + y * wq_)],
                [2 * (x * y + z * wq_), 1 - 2 * (x * x + z * z), 2 * (y * z - x * wq_)],
                [2 * (x * z - y * wq_), 2 * (y * z + x * wq_), 1 - 2 * (x * x + y * y)],
            ])
            Tm[i] = wt[i] - Rm[i] @ rig.pos[i]
        # For each of 3 corners precompute skinned corner positions
        sc = []
        for ii in (i0, i1, i2):
            Pv = pos[ii].astype(np.float64)
            Jv = Ji[ii]
            Wv = Wf[ii]
            out = np.zeros_like(Pv)
            for k in range(4):
                jj = Jv[:, k]
                out += Wv[:, k][:, None] * (np.einsum('nij,nj->ni', Rm[jj], Pv) + Tm[jj])
            sc.append(out)
        pts = w0[:, None] * sc[0] + w1[:, None] * sc[1] + w2[:, None] * sc[2]

        for view_idx, mode in enumerate(('front', 'side')):
            cell = idxp * 2 + view_idx
            cx = (cell % cols_per) * W
            cy = (cell // cols_per) * H
            if mode == 'front':
                u = pts[:, 0]; d = pts[:, 2]
                umin, umax = -0.45, 0.45
            else:
                u = pts[:, 2]; d = -pts[:, 0]
                umin, umax = -0.35, 0.35
            vmin, vmax = -0.05, 1.35
            scale = min((W - 20) / (umax - umin), (H - 30) / (vmax - vmin))
            ox = (W - (umax - umin) * scale) * 0.5
            oy = 25
            sx = ox + (u - umin) * scale
            sy = oy + (vmax - pts[:, 1]) * scale
            order = np.argsort(d)
            xi = np.clip(np.round(sx[order]).astype(int), 0, W - 1)
            yi = np.clip(np.round(sy[order]).astype(int), 0, H - 1)
            img = np.full((H, W, 3), 30, dtype=np.uint8)
            img[yi, xi] = cols[order]
            pil = Image.fromarray(img)
            # ground line
            gy = oy + (vmax - 0.0) * scale
            pd = ImageDraw.Draw(pil)
            pd.line([(0, gy), (W, gy)], fill=(120, 200, 120), width=1)
            pd.text((6, 4), f'{cname} p={ph:.2f} {mode}', fill=(255, 230, 120))
            sheet.paste(pil, (cx, cy))

    sheet.save(out_jpg, quality=86)


if __name__ == '__main__':
    gids = [int(a) for a in sys.argv[1:] if a.isdigit()] or [1, 2, 3, 4, 5]
    summary = {}
    for gid in gids:
        out_p = os.path.join(OUT_DIR, f'girl{gid}.glb')
        rig, Ji, Wf, last_res, anims, oj = build_rigged_glb(gid, out_p)
        print(f'[girl{gid}] wrote {out_p} size={os.path.getsize(out_p)/1024/1024:.2f}MB anims={len(anims)}')
        # Save NPZ for QA renderer
        np.savez_compressed(os.path.join(OUT_DIR, f'girl{gid}-weights.npz'), Ji=Ji, Wf=Wf)
        summary[gid] = os.path.getsize(out_p)
