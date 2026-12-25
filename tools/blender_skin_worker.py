# Executed inside Blender 4.2 headless:
# Three pure Bone Heat solves (Body+Legs, LeftArm, RightArm) on closed voxel proxies, then
# Data Transfer with POLYINTERP_NEAREST (nearest-face barycentric interpolation) back onto the
# ORIGINAL mesh so every original vertex gets smoothly face-interpolated weights (no nearest-point jumps).
# Weights are exported in the original imported mesh_obj vertex order, then mapped 1:1 back to
# original GLB vertex order via position+UV KDTree (position error = 0).
import sys
import os
import json
import time
import numpy as np
import bpy
from mathutils import Vector, kdtree

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
batch = json.load(open(argv[0], 'r', encoding='utf-8'))

BODY_NAMES = ['Hips', 'Spine', 'Chest', 'Neck', 'Head', 'UpperLeg_L', 'LowerLeg_L', 'Foot_L', 'UpperLeg_R', 'LowerLeg_R', 'Foot_R']
ARM_L_NAMES = ['UpperArm_L', 'LowerArm_L', 'Hand_L']
ARM_R_NAMES = ['UpperArm_R', 'LowerArm_R', 'Hand_R']


def g2b(p):
    return Vector((float(p[0]), float(-p[2]), float(p[1])))


def build_armature(bones_job, deform_set):
    arm_data = bpy.data.armatures.new('MoeRig')
    arm_obj = bpy.data.objects.new('MoeRig', arm_data)
    bpy.context.scene.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode='EDIT')
    edit_bones = {}
    for b in bones_job:
        eb = arm_data.edit_bones.new(b['name'])
        eb.head = g2b(b['head'])
        tail = b['tail']
        if np.linalg.norm(np.array(tail) - np.array(b['head'])) < 0.015:
            tail = (float(b['head'][0]), float(b['head'][1]) + 0.03, float(b['head'][2]))
        eb.tail = g2b(tail)
        eb.use_deform = b['name'] in deform_set
        edit_bones[b['name']] = eb
    for b in bones_job:
        pname = b.get('parent')
        if pname:
            eb = edit_bones[b['name']]
            eb.parent = edit_bones[pname]
            eb.use_connect = False
    bpy.ops.object.mode_set(mode='OBJECT')
    return arm_obj


def make_voxel_proxy(mesh_obj, vox):
    tmp = mesh_obj.copy()
    tmp.data = mesh_obj.data.copy()
    bpy.context.scene.collection.objects.link(tmp)
    bpy.context.view_layer.objects.active = tmp
    bpy.ops.object.select_all(action='DESELECT')
    tmp.select_set(True)
    tmp.data.remesh_voxel_size = float(vox)
    tmp.data.remesh_voxel_adaptivity = 0.0
    bpy.ops.object.voxel_remesh()
    return tmp


def heat_on_proxy(proxy, arm_obj, deform_names):
    proxy.vertex_groups.clear()
    proxy.modifiers.clear()
    for nm in deform_names:
        proxy.vertex_groups.new(name=nm)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.select_all(action='DESELECT')
    proxy.select_set(True)
    arm_obj.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    nv = len(proxy.data.vertices)
    rs = np.zeros(nv, dtype=np.float32)
    for v in proxy.data.vertices:
        rs[v.index] = sum(g.weight for g in v.groups)
    cov = float((rs > 0.05).mean())
    return cov


def transfer_to_original(orig_mesh, proxy, deform_names, vgroup_filter_names):
    # Ensure clean group set on target matching deform_names
    orig_mesh.vertex_groups.clear()
    for nm in deform_names:
        orig_mesh.vertex_groups.new(name=nm)
    bpy.context.view_layer.objects.active = orig_mesh
    bpy.ops.object.select_all(action='DESELECT')
    orig_mesh.select_set(True)
    dt = orig_mesh.modifiers.new('SkinDT', 'DATA_TRANSFER')
    dt.object = proxy
    dt.use_vert_data = True
    dt.data_types_verts = {'VGROUP_WEIGHTS'}
    dt.vert_mapping = 'POLYINTERP_NEAREST'
    dt.mix_mode = 'REPLACE'
    bpy.ops.object.modifier_apply(modifier=dt.name)

    # Read back weights into (nv, len(deform_names)) float32 using proxy's group-name -> target-index map
    nv = len(orig_mesh.data.vertices)
    W = np.zeros((nv, len(deform_names)), dtype=np.float32)
    col_of = {nm: i for i, nm in enumerate(deform_names)}
    # Map target vertex group index -> column via group name
    target_idx_to_col = {}
    for vg in orig_mesh.vertex_groups:
        if vg.name in col_of:
            target_idx_to_col[vg.index] = col_of[vg.name]
    for v in orig_mesh.data.vertices:
        for g in v.groups:
            ci = target_idx_to_col.get(g.group)
            if ci is not None:
                W[v.index, ci] += g.weight
    rs = W.sum(axis=1)
    nz = rs > 1e-6
    W[nz] /= rs[nz, None]
    return W, int(np.sum(~nz)), float((rs > 0.05).mean())


for job in batch:
    t_start = time.time()
    gid = job['gid']
    src_glb = job['src_glb']
    arr = np.load(job['arrays_npz'])
    orig_pos = arr['pos']
    orig_uv = arr['uv']

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=src_glb)
    mesh_objs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    if len(mesh_objs) > 1:
        bpy.ops.object.select_all(action='DESELECT')
        for o in mesh_objs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = mesh_objs[0]
        bpy.ops.object.join()
    mesh_obj = bpy.context.view_layer.objects.active or mesh_objs[0]
    bpy.context.view_layer.objects.active = mesh_obj
    bpy.ops.object.select_all(action='DESELECT')
    mesh_obj.select_set(True)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    nv_orig_blender = len(mesh_obj.data.vertices)

    # --- Solve A: Body+Legs ---
    chosen_vox = None
    WA = None
    covsA = []
    for vox in job.get('voxel_candidates', [0.006, 0.0065, 0.007]):
        proxyA = make_voxel_proxy(mesh_obj, vox)
        armA = build_armature(job['bones'], set(BODY_NAMES))
        covA = heat_on_proxy(proxyA, armA, BODY_NAMES)
        covsA.append(covA)
        if covA > 0.97:
            WA, zA, fracA = transfer_to_original(mesh_obj, proxyA, BODY_NAMES, BODY_NAMES)
            chosen_vox = vox
            bpy.data.objects.remove(proxyA, do_unlink=True)
            bpy.data.objects.remove(armA, do_unlink=True)
            break
        else:
            bpy.data.objects.remove(proxyA, do_unlink=True)
            bpy.data.objects.remove(armA, do_unlink=True)

    if chosen_vox is None:
        raise RuntimeError(f'Body solve failed for girl {gid}: {covsA}')

    # --- Solve B & C: Left Arm & Right Arm with independent voxel fallbacks and native smoothing + Data Transfer ---
    def solve_arm_transfer(arm_names, vox_list):
        for av in vox_list:
            proxy = make_voxel_proxy(mesh_obj, av)
            arm = build_armature(job['bones'], set(arm_names))
            cov = heat_on_proxy(proxy, arm, arm_names)
            if cov > 0.95:
                W, zcnt, frac = transfer_to_original(mesh_obj, proxy, arm_names, arm_names)
                bpy.data.objects.remove(proxy, do_unlink=True)
                bpy.data.objects.remove(arm, do_unlink=True)
                print(f'ARM_TRANSFER_OK {arm_names[0]} vox={av} cov={cov:.4f}', flush=True)
                return W
            bpy.data.objects.remove(proxy, do_unlink=True)
            bpy.data.objects.remove(arm, do_unlink=True)
        raise RuntimeError(f'Arm transfer solve failed {arm_names}')

    WB_L = solve_arm_transfer(ARM_L_NAMES, [chosen_vox, 0.007, 0.008, 0.009])
    WB_R = solve_arm_transfer(ARM_R_NAMES, [chosen_vox, 0.007, 0.008, 0.009])

    # Build position+UV map from original GLB vertices to Blender mesh_obj vertex indices (1:1 exact)
    me = mesh_obj.data
    nv = len(me.vertices)
    bco = np.empty(nv * 3, dtype=np.float32)
    me.vertices.foreach_get('co', bco)
    bco = bco.reshape(-1, 3)
    uv_arr = np.zeros((nv, 2), dtype=np.float32)
    uv_layer = me.uv_layers.active
    if uv_layer is not None:
        loop_vi = np.empty(len(me.loops), dtype=np.int32)
        me.loops.foreach_get('vertex_index', loop_vi)
        uvs = np.empty(len(me.loops) * 2, dtype=np.float32)
        uv_layer.data.foreach_get('uv', uvs)
        uvs = uvs.reshape(-1, 2)
        uvs[:, 1] = 1.0 - uvs[:, 1]
        counts = np.bincount(loop_vi, minlength=nv).astype(np.float32)
        np.add.at(uv_arr, loop_vi, uvs)
        uv_arr /= np.maximum(counts, 1)[:, None]
    kd = kdtree.KDTree(nv)
    for i in range(nv):
        kd.insert(Vector((float(bco[i, 0]), float(bco[i, 1]), float(bco[i, 2]))), i)
    kd.balance()

    n_orig = len(orig_pos)
    mapping = np.empty(n_orig, dtype=np.int32)
    max_d = 0.0
    for i in range(n_orig):
        xg, yg, zg = float(orig_pos[i, 0]), float(orig_pos[i, 1]), float(orig_pos[i, 2])
        co = Vector((xg, -zg, yg))
        cands = kd.find_n(co, 8)
        ou, ov = float(orig_uv[i, 0]) % 1.0, float(orig_uv[i, 1]) % 1.0
        best_i = cands[0][1]
        best_score = 1e9
        for cpos, ci, cdist in cands:
            du = abs(uv_arr[ci, 0] - ou); du = min(du, 1.0 - du)
            dv = abs(uv_arr[ci, 1] - ov); dv = min(dv, 1.0 - dv)
            score = float(cdist) + 0.05 * (du + dv)
            if score < best_score:
                best_score = score; best_i = ci
        mapping[i] = best_i
        max_d = max(max_d, float(kd.find(co)[2]))

    np.savez(job['out_npz'],
             WA=WA[mapping].astype(np.float32), WB_L=WB_L[mapping].astype(np.float32), WB_R=WB_R[mapping].astype(np.float32),
             body_names=np.array(BODY_NAMES), armL_names=np.array(ARM_L_NAMES), armR_names=np.array(ARM_R_NAMES))
    info = {'gid': gid, 'vox': chosen_vox, 'maxMapDist': round(max_d, 6), 'seconds': round(time.time() - t_start, 1)}
    print('GIRL_DT3', json.dumps(info), flush=True)
