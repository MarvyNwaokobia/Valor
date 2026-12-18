'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { CoverBox } from '../fps';

/**
 * Strings of Christmas lights swagged along the compound walls, up out of reach
 * at head height and above. Decoration only: the bulbs are unlit emissive
 * spheres (no point lights, so no per-pixel shader cost), nothing collides with
 * them, and nothing raycasts against them.
 *
 * Draw cost: ONE instanced mesh per bulb colour (4) plus one line list for the
 * wire. The colours twinkle by modulating each group's material colour, which is
 * four material writes per frame regardless of how many bulbs there are.
 */

const COLORS = ['#ff3b30', '#ffd24a', '#38d66b', '#7fd0ff'] as const;
const WALL_TOP = 3.4;       // walls are this tall
const STRING_Y = 3.02;      // where a string is anchored
const SAG = 0.3;            // how far a swag drops at mid-span
const SPAN = 2.6;           // target span length in metres
const BULBS_PER_SPAN = [0.17, 0.5, 0.83];

interface Built {
  bulbs: THREE.Matrix4[][];       // per colour
  wire: Float32Array;             // line segment pairs
}

function build(walls: readonly CoverBox[]): Built {
  const bulbs: THREE.Matrix4[][] = COLORS.map(() => []);
  const wire: number[] = [];
  let colorIx = 0;
  const m = new THREE.Matrix4();

  for (const w of walls) {
    const alongX = w.w >= w.d;
    const len = alongX ? w.w : w.d;
    const thick = alongX ? w.d : w.w;
    if (len < 4 || w.h < WALL_TOP - 0.2) continue;      // skip stubs and low walls

    const spans = Math.max(1, Math.round(len / SPAN));
    const start = -len / 2;
    for (const side of [-1, 1]) {
      const off = side * (thick / 2 + 0.07);
      for (let k = 0; k < spans; k++) {
        const a = start + (k / spans) * len;
        const b = start + ((k + 1) / spans) * len;
        // 8 wire segments per span along the dipping curve
        let prev: [number, number, number] | null = null;
        for (let j = 0; j <= 8; j++) {
          const f = j / 8;
          const t = a + (b - a) * f;
          const y = STRING_Y - SAG * 4 * f * (1 - f);
          const pt: [number, number, number] = alongX ? [w.x + t, y, w.z + off] : [w.x + off, y, w.z + t];
          if (prev) wire.push(prev[0], prev[1], prev[2], pt[0], pt[1], pt[2]);
          prev = pt;
        }
        for (const f of BULBS_PER_SPAN) {
          const t = a + (b - a) * f;
          const y = STRING_Y - SAG * 4 * f * (1 - f) - 0.07;
          m.makeTranslation(alongX ? w.x + t : w.x + off, y, alongX ? w.z + off : w.z + t);
          bulbs[colorIx++ % COLORS.length].push(m.clone());
        }
      }
    }
  }
  return { bulbs, wire: new Float32Array(wire) };
}

export function WinterLights({ walls }: { walls: readonly CoverBox[] }) {
  const built = useMemo(() => build(walls), [walls]);

  const bulbGeo = useMemo(() => new THREE.SphereGeometry(0.055, 8, 6), []);
  const mats = useMemo(
    () => COLORS.map((c) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false })),
    [],
  );
  const wireGeo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(built.wire, 3));
    return g;
  }, [built]);
  const wireMat = useMemo(() => new THREE.LineBasicMaterial({ color: '#1f3a2a' }), []);

  const meshes = useRef<(THREE.InstancedMesh | null)[]>([]);
  useEffect(() => {
    built.bulbs.forEach((list, g) => {
      const mesh = meshes.current[g];
      if (!mesh) return;
      list.forEach((mat4, i) => mesh.setMatrixAt(i, mat4));
      mesh.count = list.length;
      mesh.instanceMatrix.needsUpdate = true;
    });
  }, [built]);

  const base = useMemo(() => COLORS.map((c) => new THREE.Color(c)), []);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    for (let g = 0; g < mats.length; g++) {
      // Slow out-of-phase pulses per colour; the 1.5 pushes them into bloom range.
      const k = 1.0 + 0.5 * (0.55 + 0.45 * Math.sin(t * 1.6 + g * 1.7));
      mats[g].color.copy(base[g]).multiplyScalar(k);
    }
  });

  useEffect(() => () => {
    bulbGeo.dispose(); wireGeo.dispose(); wireMat.dispose(); mats.forEach((m) => m.dispose());
  }, [bulbGeo, wireGeo, wireMat, mats]);

  return (
    <group>
      <lineSegments geometry={wireGeo} material={wireMat} frustumCulled={false} />
      {built.bulbs.map((list, g) => (
        <instancedMesh
          key={g}
          ref={(m) => { meshes.current[g] = m; }}
          args={[bulbGeo, mats[g], Math.max(1, list.length)]}
          frustumCulled={false}
        />
      ))}
    </group>
  );
}
