// Anime NPR (cel-shading) material built on MeshStandardMaterial + onBeforeCompile.
// Compatible with Three SkinnedMesh (skinning chunks run before our injections).
// Features:
//  - Unsharp-mask texture sharpening + gentle gamma lift & saturation cleanup (crisper faces/skin)
//  - Two/three-band toon ramp with fwidth anti-aliasing (no fwidth artifacts)
//  - Warm rosy shadow tint on skin, cool lavender-blue shadow on cloth/hair (never muddy grey)
//  - Soft Fresnel rim light
//  - Inverted-hull thin outline mesh sharing geometry & skeleton
import * as T from '../l-BkoRo2O1y41P.js'

export function createSharedNPRUniforms() {
  return {
    uNprMix: { value: 1.0 },     // 1 = full NPR cel, 0 = original PBR lighting
    uSharp: { value: 0.45 },     // texture unsharp mask strength
    uOutline: { value: 0.0 },    // outline thickness in screen pixels (0 = off; thin hair/lace prefer clean cel)
    uProjScale: { value: 0.00056 }, // 2*tan(fov/2)/drawingBufferHeight (updated by page)
    uRim: { value: 1.0 },        // rim light strength
    uShadeSoft: { value: 0.05 }  // shadow band softness
  }
}

export function createNPRMaterial(baseParams, shared) {
  const m = new T.M({
    map: baseParams.map || null,
    color: baseParams.color || new T.C(1, 1, 1),
    // Smooth baked-geometry normals look cleaner for anime faces than normal-map bumps on cel bands
    normalMap: null,
    metalness: baseParams.metalness !== undefined ? baseParams.metalness : 0.05,
    roughness: baseParams.roughness !== undefined ? baseParams.roughness : 0.85,
    side: baseParams.side !== undefined ? baseParams.side : 2,
    alphaTest: 0
  })
  m.name = 'MoeGirlNPR'
  m.userData.isNPR = true
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uNprMix = shared.uNprMix
    shader.uniforms.uSharp = shared.uSharp
    shader.uniforms.uRim = shared.uRim
    shader.uniforms.uShadeSoft = shared.uShadeSoft

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform float uNprMix;
uniform float uSharp;
uniform float uRim;
uniform float uShadeSoft;
`)
      .replace('#include <map_fragment>', `#ifdef USE_MAP
  vec2 nprUv = vMapUv;
  vec4 nprC0 = texture2D( map, nprUv );
  vec2 nprTx = 1.0 / vec2( textureSize( map, 0 ) );
  vec3 nprL = texture2D( map, nprUv - vec2( nprTx.x, 0.0 ) ).rgb;
  vec3 nprR = texture2D( map, nprUv + vec2( nprTx.x, 0.0 ) ).rgb;
  vec3 nprD = texture2D( map, nprUv - vec2( 0.0, nprTx.y ) ).rgb;
  vec3 nprU = texture2D( map, nprUv + vec2( 0.0, nprTx.y ) ).rgb;
  vec3 nprBlur = ( nprL + nprR + nprD + nprU ) * 0.25;
  float skinWarm = smoothstep( 0.014, 0.055, nprC0.r - nprC0.b ) * smoothstep( 0.15, 0.34, dot( nprC0.rgb, vec3( 0.3333 ) ) );
  float sharpAmt = uSharp * mix( 0.55, 1.45, skinWarm );
  vec3 nprSharp = max( vec3( 0.0 ), nprC0.rgb + ( nprC0.rgb - nprBlur ) * sharpAmt );
  vec3 nprLift = pow( max( nprSharp, vec3( 0.0 ) ), vec3( 0.88 ) );
  float nprLum = dot( nprLift, vec3( 0.2126, 0.7152, 0.0722 ) );
  nprLift = max( vec3( 0.0 ), mix( vec3( nprLum ), nprLift, 1.12 ) );
  diffuseColor.rgb *= mix( nprC0.rgb, nprLift, uNprMix );
  diffuseColor.a *= nprC0.a;
#endif`)
      .replace('#include <opaque_fragment>', `{
  vec3 nrmT = normalize( normal );
  vec3 vdirT = normalize( vViewPosition );
  // Keep shading normal on the camera side: prevents dark facets from inconsistent winding on double-sided hair/lace cards
  if ( dot( nrmT, vdirT ) < 0.0 ) nrmT = -nrmT;
  vec3 keyDir = normalize( vec3( -0.30, 0.38, 0.87 ) );
  #if NUM_DIR_LIGHTS > 0
    keyDir = normalize( mix( keyDir, normalize( directionalLights[ 0 ].direction ), 0.4 ) );
  #endif
  vec3 baseC = diffuseColor.rgb;
  float lumC = dot( baseC, vec3( 0.299, 0.587, 0.114 ) );
  // Skin detection: warm hue + mid/high luminance (rose/peach skin vs cool silver hair & navy/white cloth)
  float isSkin = smoothstep( 0.018, 0.09, baseC.r - baseC.b ) * smoothstep( 0.20, 0.45, lumC );

  float ndl = dot( nrmT, keyDir );
  float wrapL = ( ndl + 0.32 ) / 1.32;
  float aaW = clamp( fwidth( wrapL ) * 0.9, 0.005, 0.09 ) + uShadeSoft * 0.3;
  float aaCloth = max( aaW, 0.058 );
  float aaS = mix( aaCloth, max( aaW, 0.024 ), isSkin );
  float b1 = smoothstep( 0.34 - aaS, 0.34 + aaS, wrapL );
  float b2 = smoothstep( 0.62 - aaS, 0.62 + aaS, wrapL );
  float b3 = smoothstep( 0.88 - aaCloth, 0.88 + aaCloth, wrapL );
  vec3 tintSkin = vec3( 0.86, 0.67, 0.71 );
  vec3 tintCloth = vec3( 0.66, 0.70, 0.94 );
  vec3 shTint = mix( tintCloth, tintSkin, isSkin );

  vec3 cShadow = baseC * shTint;
  vec3 cMid = baseC * mix( shTint, vec3( 1.0 ), 0.52 );
  vec3 cLit = baseC * ( 1.03 + 0.04 * isSkin );
  vec3 cel = mix( cShadow, cMid, b1 );
  cel = mix( cel, cLit, b2 );
  // Gentle hair/porcelain highlight band
  cel += baseC * b3 * 0.05;

  // Soft silver-rose anime rim light
  float fres = pow( 1.0 - max( dot( nrmT, vdirT ), 0.0 ), 3.2 );
  vec3 rimC = mix( vec3( 0.76, 0.86, 1.0 ), vec3( 1.0, 0.90, 0.92 ), isSkin );
  float rimAmt = smoothstep( 0.42, 0.88, fres ) * smoothstep( -0.25, 0.35, ndl + 0.15 );
  cel += rimC * rimAmt * uRim * 0.30;

  outgoingLight = mix( outgoingLight, cel, uNprMix );
}
#include <opaque_fragment>`)
  }
  m.customProgramCacheKey = () => 'moe-npr-v4'
  return m
}

export function createOutlineMaterial(shared, colorHex = 0x231822) {
  const m = new T.M({ color: new T.C(colorHex), side: 1 }) // 1 = BackSide
  m.name = 'MoeOutline'
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uOutline = shared.uOutline
    shader.uniforms.uProjScale = shared.uProjScale
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
uniform float uOutline;
uniform float uProjScale;
`)
      .replace('#include <project_vertex>', `vec4 mvPosition = vec4( transformed, 1.0 );
mvPosition = modelViewMatrix * mvPosition;
vec3 nOut = normalize( - transformedNormal );
// uOutline is in screen pixels -> convert to view-space offset at current depth
mvPosition.xyz += nOut * ( uOutline * uProjScale * max( 0.2, - mvPosition.z ) );
gl_Position = projectionMatrix * mvPosition;`)
  }
  m.customProgramCacheKey = () => 'moe-outline-v2'
  return m
}
