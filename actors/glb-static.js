// Self-contained glTF 2.0 binary (.glb) loader for the project's bundled Three classes.
// Supports static meshes and skinned meshes (skins, JOINTS_0/WEIGHTS_0, inverseBindMatrices),
// embedded animations (rotation / translation tracks), plus optional NPR cel material and
// inverted-hull outline meshes sharing the same skeleton. Zero external dependencies.
import * as T from '../l-BkoRo2O1y41P.js'
import { createSharedNPRUniforms, createNPRMaterial, createOutlineMaterial } from './npr-material.js'

function readAccessor(json, bin, index) {
  const a = json.accessors[index]
  const bv = json.bufferViews[a.bufferView]
  const ctype = a.componentType
  const compBytes = { 5126: 4, 5123: 2, 5125: 4, 5121: 1, 5122: 2, 5120: 1 }[ctype]
  const nComp = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[a.type]
  const stride = bv.byteStride || compBytes * nComp
  const base = (bv.byteOffset || 0) + (a.byteOffset || 0)
  if (ctype === 5126 && stride === compBytes * nComp) {
    return new Float32Array(bin.buffer.slice(bin.byteOffset + base, bin.byteOffset + base + a.count * stride))
  }
  const Ctor = (ctype === 5125) ? Uint32Array : (ctype === 5123 || ctype === 5122) ? Uint16Array : Float32Array
  const out = ctype === 5126 ? new Float32Array(a.count * nComp) : new Ctor(a.count * nComp)
  for (let i = 0; i < a.count; i++) {
    for (let c = 0; c < nComp; c++) {
      const p = base + i * stride + c * compBytes
      let v
      if (ctype === 5126) v = bin.getFloat32(p, true)
      else if (ctype === 5125) v = bin.getUint32(p, true)
      else if (ctype === 5123) v = bin.getUint16(p, true)
      else if (ctype === 5122) v = bin.getInt16(p, true)
      else if (ctype === 5121) v = bin.getUint8(p)
      else if (ctype === 5120) v = bin.getInt8(p)
      if (a.normalized && ctype !== 5126) {
        if (ctype === 5123) v /= 65535
        else if (ctype === 5125) v /= 4294967295
        else if (ctype === 5121) v /= 255
      }
      out[i * nComp + c] = v
    }
  }
  return out
}

function applyNodeTRS(obj, node) {
  if (node.matrix && obj.matrix) {
    obj.matrixAutoUpdate = false
    obj.matrix.fromArray(node.matrix)
    return
  }
  if (node.translation) obj.position.fromArray(node.translation)
  if (node.rotation) obj.quaternion.fromArray(node.rotation)
  if (node.scale) obj.scale.fromArray(node.scale)
}

export async function loadStaticGlb(url, opts = {}) {
  const metalnessOverride = opts.metalness !== undefined ? opts.metalness : 0.15
  const roughnessOverride = opts.roughness !== undefined ? opts.roughness : 0.88
  const useNPR = !!opts.npr
  const sharedNPR = opts.nprShared || (useNPR ? createSharedNPRUniforms() : null)

  const resp = await fetch(url)
  if (!resp.ok) throw new Error('GLB fetch failed: ' + resp.status + ' ' + url)
  const buf = await resp.arrayBuffer()
  const dv = new DataView(buf)
  if (dv.getUint32(0, true) !== 0x46546C67) throw new Error('Invalid GLB magic: ' + url)
  const jsonLen = dv.getUint32(12, true)
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jsonLen)))
  const binOff = 20 + jsonLen + 8
  const binLen = dv.getUint32(20 + jsonLen, true)
  const bin = new DataView(buf, binOff, binLen)
  const binU8 = new Uint8Array(buf, binOff, binLen)

  // Decode embedded images onto canvases (flipY=false).
  const texPromises = (json.images || []).map(im => {
    const bv = json.bufferViews[im.bufferView]
    const bo = bv.byteOffset || 0
    const bytes = binU8.subarray(bo, bo + bv.byteLength)
    const blob = new Blob([bytes], { type: im.mimeType || 'image/jpeg' })
    const u = URL.createObjectURL(blob)
    return new Promise((resolve, reject) => {
      const img = new Image()
      img.onload = () => {
        const c = document.createElement('canvas')
        c.width = img.naturalWidth || img.width
        c.height = img.naturalHeight || img.height
        c.getContext('2d').drawImage(img, 0, 0)
        URL.revokeObjectURL(u)
        resolve(c)
      }
      img.onerror = () => { URL.revokeObjectURL(u); reject(new Error('Image decode failed')) }
      img.src = u
    })
  })
  const canvases = await Promise.all(texPromises)
  const gltfTexCache = new Map()
  function getTexture(gltfTexIdx, isSRGB) {
    const key = gltfTexIdx + (isSRGB ? ':s' : ':l')
    if (gltfTexCache.has(key)) return gltfTexCache.get(key)
    const src = (json.textures && json.textures[gltfTexIdx]) ? json.textures[gltfTexIdx].source : gltfTexIdx
    const tex = new T.a7(canvases[src])
    tex.flipY = false
    if (isSRGB && T.S) tex.colorSpace = T.S
    tex.wrapS = 1000; tex.wrapT = 1000
    tex.anisotropy = 8
    tex.needsUpdate = true
    gltfTexCache.set(key, tex)
    return tex
  }

  const matCache = new Map()
  function getMaterial(mIdx) {
    const i = mIdx === undefined ? 0 : mIdx
    if (matCache.has(i)) return matCache.get(i)
    const gm = (json.materials && json.materials[i]) || {}
    const mr = gm.pbrMetallicRoughness || {}
    const baseParams = {
      metalness: mr.metallicFactor !== undefined ? Math.min(mr.metallicFactor, metalnessOverride) : metalnessOverride,
      roughness: mr.roughnessFactor !== undefined ? Math.max(mr.roughnessFactor, roughnessOverride * 0.85) : roughnessOverride,
      side: gm.doubleSided ? 2 : 0
    }
    if (mr.baseColorFactor) baseParams.color = new T.C(mr.baseColorFactor[0], mr.baseColorFactor[1], mr.baseColorFactor[2])
    if (mr.baseColorTexture) baseParams.map = getTexture(mr.baseColorTexture.index, true)
    let m
    if (useNPR) {
      m = createNPRMaterial(baseParams, sharedNPR)
    } else {
      if (mr.metallicRoughnessTexture) {
        const mt = getTexture(mr.metallicRoughnessTexture.index, false)
        baseParams.roughnessMap = mt
        baseParams.metalnessMap = mt
      }
      if (gm.normalTexture) baseParams.normalMap = getTexture(gm.normalTexture.index, false)
      m = new T.M(baseParams)
    }
    matCache.set(i, m)
    return m
  }

  const geomCache = new Map()
  function getGeometry(pIdx, primIdx) {
    const key = pIdx + ':' + primIdx
    if (geomCache.has(key)) return geomCache.get(key)
    const p = json.meshes[pIdx].primitives[primIdx]
    const g = new T.B()
    const pos = readAccessor(json, bin, p.attributes.POSITION)
    g.setAttribute('position', new T.b(pos, 3))
    if (p.attributes.NORMAL !== undefined) {
      g.setAttribute('normal', new T.b(readAccessor(json, bin, p.attributes.NORMAL), 3))
    }
    if (p.attributes.TEXCOORD_0 !== undefined) {
      g.setAttribute('uv', new T.b(readAccessor(json, bin, p.attributes.TEXCOORD_0), 2))
    }
    if (p.attributes.JOINTS_0 !== undefined) {
      g.setAttribute('skinIndex', new T.b(readAccessor(json, bin, p.attributes.JOINTS_0), 4))
    }
    if (p.attributes.WEIGHTS_0 !== undefined) {
      g.setAttribute('skinWeight', new T.b(readAccessor(json, bin, p.attributes.WEIGHTS_0), 4))
    }
    if (p.indices !== undefined) {
      const idx = readAccessor(json, bin, p.indices)
      g.setIndex(new T.b(idx, 1))
    }
    if (p.attributes.NORMAL === undefined) g.computeVertexNormals()
    g.computeBoundingSphere()
    g.computeBoundingBox()
    geomCache.set(key, g)
    return g
  }

  // Build node objects first (Bones for joint nodes, Groups otherwise), then link hierarchy.
  const jointNodeSet = new Set()
  for (const sk of (json.skins || [])) for (const ji of sk.joints) jointNodeSet.add(ji)

  const nodeObjs = (json.nodes || []).map((node, nIdx) => {
    const obj = jointNodeSet.has(nIdx) ? new T.Y() : new T.G()
    obj.name = node.name || 'node' + nIdx
    applyNodeTRS(obj, node)
    return obj
  });
  (json.nodes || []).forEach((node, nIdx) => {
    for (const c of (node.children || [])) nodeObjs[nIdx].add(nodeObjs[c])
  })

  const pendingSkins = []
  ;(json.nodes || []).forEach((node, nIdx) => {
    if (node.mesh === undefined) return
    const prims = json.meshes[node.mesh].primitives
    for (let i = 0; i < prims.length; i++) {
      const geo = getGeometry(node.mesh, i)
      const mat = getMaterial(prims[i].material)
      let mesh
      if (node.skin !== undefined) {
        mesh = new T.N(geo, mat)
        mesh.frustumCulled = false
      } else {
        mesh = new T.c(geo, mat)
      }
      mesh.name = (node.name || 'mesh') + '_prim' + i
      mesh.castShadow = true
      mesh.receiveShadow = true
      nodeObjs[nIdx].add(mesh)
      if (node.skin !== undefined) pendingSkins.push({ mesh, skinIdx: node.skin })
    }
  })

  const root = new T.G()
  const sceneDef = (json.scenes && json.scenes[json.scene || 0]) || { nodes: json.nodes.map((_, i) => i) }
  for (const nIdx of (sceneDef.nodes || [])) root.add(nodeObjs[nIdx])
  root.updateMatrixWorld(true)

  // Bind skins with glTF inverseBindMatrices and official bind-matrix convention.
  const skinnedMeshes = []
  const outlineMeshes = []
  const skeletons = []
  const outlineMat = (useNPR && opts.outline !== false) ? createOutlineMaterial(sharedNPR, opts.outlineColor !== undefined ? opts.outlineColor : 0x241a24) : null

  for (const { mesh, skinIdx } of pendingSkins) {
    const skDef = json.skins[skinIdx]
    const bones = skDef.joints.map(ji => nodeObjs[ji])
    const ibmArr = readAccessor(json, bin, skDef.inverseBindMatrices)
    const boneInverses = bones.map((_, i) => new T.f().fromArray(ibmArr, i * 16))
    const skel = new T.Q(bones, boneInverses)
    mesh.bind(skel, mesh.matrixWorld.clone())
    skinnedMeshes.push(mesh)
    skeletons.push(skel)

    if (outlineMat) {
      const om = new T.N(mesh.geometry, outlineMat)
      om.name = mesh.name + '_outline'
      om.frustumCulled = false
      om.castShadow = false
      om.receiveShadow = false
      om.renderOrder = -1
      om.visible = sharedNPR ? (sharedNPR.uOutline.value > 0.05 && sharedNPR.uNprMix.value > 0.5) : false
      mesh.parent.add(om)
      om.bind(skel, mesh.bindMatrix.clone())
      outlineMeshes.push(om)
    }
  }

  // Gather all skin bones in skin order (animations target these nodes)
  const bones = []
  const boneByName = {}
  if (json.skins && json.skins.length) {
    for (const ji of json.skins[0].joints) {
      const b = nodeObjs[ji]
      bones.push(b)
      if (b.name) boneByName[b.name] = b
    }
  }

  // Parse embedded animation clips
  const clips = []
  for (const a of (json.animations || [])) {
    const tracks = []
    let duration = 0
    for (const ch of a.channels) {
      const path = ch.target.path
      if (path !== 'rotation' && path !== 'translation') continue
      const smDef = a.samplers[ch.sampler]
      if (!smDef || smDef.interpolation === 'CUBICSPLINE') continue
      const times = readAccessor(json, bin, smDef.input)
      const values = readAccessor(json, bin, smDef.output)
      const nodeIdx = ch.target.node
      const nodeObj = nodeObjs[nodeIdx]
      if (!nodeObj) continue
      duration = Math.max(duration, times[times.length - 1] || 0)
      tracks.push({
        node: nodeObj, nodeIndex: nodeIdx, path,
        times, values, size: path === 'rotation' ? 4 : 3
      })
    }
    clips.push({ name: a.name || ('clip' + clips.length), duration, tracks, loop: !(a.extras && a.extras.loop === false) })
  }

  const min = new T.V(Infinity, Infinity, Infinity), max = new T.V(-Infinity, -Infinity, -Infinity)
  root.traverse(o => {
    if (o.name && o.name.endsWith('_outline')) return
    if (!o.isMesh || !o.geometry?.attributes?.position) return
    const pos = o.geometry.attributes.position
    const v = new T.V()
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i)
      o.localToWorld(v)
      min.min(v); max.max(v)
    }
  })
  const size = new T.V().subVectors(max, min)
  const center = new T.V().addVectors(min, max).multiplyScalar(0.5)

  return {
    group: root, min, max, size, center,
    materials: Array.from(matCache.values()),
    isRigged: skinnedMeshes.length > 0,
    skinnedMeshes, outlineMeshes, skeletons, bones, boneByName,
    clips, nprShared: sharedNPR
  }
}
