'use client';

import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

/**
 * Falling snow for the 3D scenes. One Points draw call, and all the motion is in
 * the vertex shader: the CPU only writes two uniforms per frame (time and the
 * camera position), so the cost does not grow with the flake count.
 *
 * Flakes live in a box that rides along with the camera. Horizontally the box
 * wraps around the viewer (so an endless run that walks hundreds of metres still
 * snows everywhere), vertically it is pinned to the world, 0..HEIGHT, so nothing
 * falls through the floor for the viewer to notice.
 *
 * Gameplay safety: flakes fade out near the camera so a close one can never be a
 * big white blob in front of a sight picture, and they are tiny and translucent
 * at range. They are not in the collision set and nothing raycasts against them.
 */

const BOX_XZ = 34;   // flake volume width/depth in metres, centred on the camera
const HEIGHT = 15;   // flake volume height in metres, from the ground up

const VERT = /* glsl */`
uniform float uTime;
uniform vec3 uCam;
uniform float uPx;       // pixels per (metre of flake) at 1m depth
uniform float uWind;
attribute vec3 aSeed;    // x: fall speed, y: sway phase, z: size
varying float vAlpha;

void main() {
  vec3 p = position;
  p.y -= uTime * ( 0.7 + aSeed.x * 1.0 );
  p.x += sin( uTime * 0.55 + aSeed.y * 6.2831 ) * 0.45 + uTime * uWind;
  p.z += cos( uTime * 0.43 + aSeed.y * 6.2831 ) * 0.45;

  // Wrap around the camera on X/Z, and in world space on Y.
  vec2 rel = mod( p.xz - uCam.xz + ${(BOX_XZ / 2).toFixed(1)}, ${BOX_XZ.toFixed(1)} ) - ${(BOX_XZ / 2).toFixed(1)};
  vec3 world = vec3( uCam.x + rel.x, mod( p.y, ${HEIGHT.toFixed(1)} ), uCam.z + rel.y );

  vec4 mv = viewMatrix * vec4( world, 1.0 );
  float dist = length( mv.xyz );
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp( ( 0.03 + aSeed.z * 0.035 ) * uPx / max( dist, 0.1 ), 1.2, 14.0 );

  // Fade in from the lens (never a blob over the sights) and out into the distance.
  vAlpha = smoothstep( 0.9, 2.6, dist ) * ( 1.0 - smoothstep( 11.0, 17.0, dist ) );
}
`;

const FRAG = /* glsl */`
varying float vAlpha;
void main() {
  float d = length( gl_PointCoord - 0.5 );
  float a = smoothstep( 0.5, 0.12, d ) * vAlpha * 0.85;
  if ( a < 0.01 ) discard;
  // Deliberately below the scene's bloom threshold (0.9). Pure white flakes bloomed
  // into big soft blobs over the walls.
  gl_FragColor = vec4( 0.74, 0.79, 0.88, a );
}
`;

export function WinterSnow({ count, wind = 0.5 }: { count: number; wind?: number }) {
  const { camera, gl } = useThree();

  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count * 3);
    // Deterministic scatter: stable between renders, no Math.random in render.
    let s = 1234567;
    const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = rnd() * BOX_XZ;
      pos[i * 3 + 1] = rnd() * HEIGHT;
      pos[i * 3 + 2] = rnd() * BOX_XZ;
      seed[i * 3] = rnd();
      seed[i * 3 + 1] = rnd();
      seed[i * 3 + 2] = rnd();
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3));
    return g;
  }, [count]);

  const material = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uCam: { value: new THREE.Vector3() },
      uPx: { value: 600 },
      uWind: { value: wind },
    },
  }), [wind]);

  useEffect(() => () => { geometry.dispose(); }, [geometry]);
  useEffect(() => () => { material.dispose(); }, [material]);

  useFrame((state) => {
    material.uniforms.uTime.value = state.clock.elapsedTime;
    (material.uniforms.uCam.value as THREE.Vector3).copy(camera.position);
    // Pixel size of one metre at 1m depth: drawing-buffer height over twice the
    // tangent of half the vertical FOV. Cheap, and keeps flakes the same on-screen
    // size across devices and pixel ratios.
    const fov = (camera as THREE.PerspectiveCamera).fov ?? 70;
    material.uniforms.uPx.value = gl.domElement.height / (2 * Math.tan((fov * Math.PI) / 360));
  });

  return <points geometry={geometry} material={material} frustumCulled={false} renderOrder={5} />;
}
