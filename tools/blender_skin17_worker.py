# Executed inside Blender 4.2 headless:
# Single competitive 17-bone Bone Heat solve on a closed voxel proxy, then
# native Data Transfer (POLYINTERP_NEAREST) onto original mesh, mapped 1:1 to GLB vertices.
import sys
import os
import json
import time
import numpy as np
import bpy
from mathutils import Vector, kdtree

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
batch = json.load(open(argv[0], 'r', encoding='utf-8'))

MAIN17 = [
    'Hips', 'Spine', 'Chest', 'Neck', 'Head',
    'UpperArm_L', 'LowerArm_L', 'Hand_L',
    'UpperArm_R', 'LowerArm_R', 'Hand_R',
    'UpperLeg_L', 'LowerLeg_L', 'Foot_L',
    'UpperLeg_R', 'LowerLeg_R', 'Foot_R',
]


def g2b(p):
    return Vector((float(p[0]), float(-p[2]), float(p[1])))


def build_armature(bones_job, deform_set):
    arm_data = bpy.data.armatures.new('MoeRig17')
    arm_obj = bpy.data.objects.new('MoeRig17', arm_data)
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
        if pname and pname in edit_bones:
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


def transfer_to_original(orig_mesh, proxy, deform_names):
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

    nv = len(orig_mesh.data.vertices)
    W = np.zeros((nv, len(deform_names)), dtype=np.float32)
    col_of = {nm: i for i, nm in enumerate(deform_names)}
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
    return W, int(np.sum(~nz))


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

    W17 = None
    used_vox = None
    for vox in job.get('voxel_candidates', [0.006, 0.0065, 0.007, 0.0075, 0.008]):
        proxy = None
        arm = None
        try:
            proxy = make_voxel_proxy(mesh_obj, vox)
            arm = build_armature(job['bones'], set(MAIN17))
            cov = heat_on_proxy(proxy, arm, MAIN17)
            if cov > 0.965:
                Wt, zcnt = transfer_to_original(mesh_obj, proxy, MAIN17)
                W17 = Wt
                used_vox = (vox, round(cov, 4), zcnt)
                bpy.data.objects.remove(proxy, do_unlink=True)
                bpy.data.objects.remove(arm, do_unlink=True)
                break
            print(f'GIRL17_TRY gid={gid} vox={vox} cov={cov:.4f} insufficient', flush=True)
        except Exception as e:
            print(f'GIRL17_TRY gid={gid} vox={vox} EXC {type(e).__name__}: {str(e)[:120]}', flush=True)
        if proxy is not None:
            try:
                bpy.data.objects.remove(proxy, do_unlink=True)
            except Exception:
                pass
        if arm is not None:
            try:
                bpy.data.objects.remove(arm, do_unlink=True)
            except Exception:
                pass

    if W17 is None:
        raise RuntimeError(f'17-bone solve failed for girl {gid}')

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

    np.savez(job['out_npz'], W=W17[mapping].astype(np.float32), main_names=np.array(MAIN17))
    info = {'gid': gid, 'vox': used_vox, 'maxMapDist': round(max_d, 6), 'seconds': round(time.time() - t_start, 1)}
    print('GIRL17_OK ' + json.dumps(info), flush=True)
