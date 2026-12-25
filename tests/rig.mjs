// Model-side checks inspired by a rigging review: required humanoid bones,
// normalized four-influence skinning, rest-data integrity and left/right isolation.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {inflateSync} from 'node:zlib'

const files=[
  'vault/fcdc0f425e03085142f4.bin','vault/2da3a0c32852070078f1.bin',
  'vault/26b71a2f87e3edfbf99b.bin','vault/f3644b62ff70b85c9228.bin'
]
const scales=[.995,1.011,1.027,1.067]
const required=['Head','Chest','Hip',...['R','L'].flatMap(side=>
  ['UpperArm','Forearm','Hand','Thigh','Shin','Foot'].map(part=>`${part}.${side}`))]

for(const [hero,file] of files.entries()){
  const container=readFileSync(file)
  assert.equal(container.readUInt32LE(0),440616012,'Resource magic')
  const chunks=container.readUInt32LE(4)
  assert.ok(chunks>0&&chunks<=8,'Chunk count')
  assert.equal(container.readUInt32LE(8+chunks*4),container.byteLength,'Resource length')
  const data=inflateSync(container.subarray(container.readUInt32LE(8),container.readUInt32LE(12)))
  const [vertices,triangles,bones,headStart]=JSON.parse(data.subarray(0,1024).toString())
  assert.ok(vertices>0&&triangles>0&&headStart>0&&headStart<vertices)
  assert.deepEqual(required.filter(name=>!bones.includes(name)),[],'Required humanoid bones')
  assert.equal(data.length,4*Math.ceil((25*vertices+1024)/4)+12*triangles,'Packed rig length')

  let offset=1024
  const packed=new Int16Array(data.buffer,data.byteOffset+offset,vertices*3)
  const positions=new Float32Array(packed.length)
  let accumulator=0
  const scale=scales[hero]/14000
  for(let i=0;i<packed.length;i++){
    accumulator=(accumulator+packed[i])<<16>>16
    positions[i]=accumulator*scale
  }
  assert.ok(positions.every(Number.isFinite),'Finite rest positions')
  offset+=vertices*6+vertices*4+vertices*3 // position, UV, normal
  const skinIndex=new Uint8Array(data.buffer,data.byteOffset+offset,vertices*4)
  offset+=vertices*4
  const skinWeight=new Uint8Array(data.buffer,data.byteOffset+offset,vertices*4)
  offset+=vertices*4+vertices*4 // weight, fabric
  const indices=new Uint32Array(data.buffer,data.byteOffset+((offset+3)&-4),triangles*3)
  assert.ok(indices.every(index=>index<vertices),'Triangle index bounds')

  let crossSide=0
  for(let vertex=0;vertex<vertices;vertex++){
    let sum=0,influences=0
    for(let j=0;j<4;j++){
      const index=skinIndex[vertex*4+j],weight=skinWeight[vertex*4+j]
      assert.ok(index<bones.length,`Hero ${hero} bone index`)
      if(weight)influences++
      sum+=weight
      const x=positions[vertex*3]
      if(weight&&Math.abs(x)>=.22){
        const wrong=x<0?/^(UpperArm|Forearm|Hand)\.L$/:/^(UpperArm|Forearm|Hand)\.R$/
        if(wrong.test(bones[index]))crossSide++
      }
    }
    assert.ok(influences>0,`Hero ${hero} unweighted vertex ${vertex}`)
    assert.equal(sum,255,`Hero ${hero} normalized vertex ${vertex}`)
  }
  assert.equal(crossSide,0,'No opposite-side arm weights')
  console.log(`Hero ${hero}: ${vertices} vertices, ${bones.length} bones; weights, rest data and side isolation passed.`)
}
console.log('All packed character rigs passed.')
