// Деревья из «облачков листвы», виноград, камни
import * as THREE from 'three';
import { Geo, clamp, lerp, sstep, noise, fbm, rng, TAU, col, K } from './util.js';
import * as T from './track.js';
import * as M from './materials.js';

// форма кроны: список шаров [x,y,z,r,sy]; карточки листвы на их поверхности
export function treeGeo(blobs, trunk, cards, size, seed) {
  const r = rng(seed), P = [], N = [], C = [], A = [], B = [], I = []; let v = 0;
  if (trunk) { const g = new Geo(); trunk(g); for (let i = 0; i < g.P.length / 3; i++) { P.push(g.P[i * 3], g.P[i * 3 + 1], g.P[i * 3 + 2]); N.push(g.N[i * 3], g.N[i * 3 + 1], g.N[i * 3 + 2]); C.push(g.C[i * 3], g.C[i * 3 + 1], g.C[i * 3 + 2]); A.push(0, 0, 0, 0); B.push(0.5); } I.push(...g.I); v = P.length / 3; }
  let area = 0, cy = 0, w = 0; blobs.forEach((b) => { area += b[3] * b[3]; cy += b[1] * b[3]; w += b[3]; }); cy /= w;
  blobs.forEach((b) => {
    const n = Math.max(2, Math.round((cards * b[3] * b[3]) / area)), off = r() * TAU;
    for (let i = 0; i < n; i++) {
      const y = 1 - ((i + 0.5) / n) * 1.86, a = i * 2.39996 + off, q = Math.sqrt(Math.max(0, 1 - y * y)), sy = b[4] || 1, k = r.r(0.72, 0.98), nx = Math.cos(a) * q, nz = Math.sin(a) * q;
      const x = b[0] + nx * b[3] * k, yy = b[1] + y * b[3] * sy * k, z = b[2] + nz * b[3] * k; const n3 = new THREE.Vector3(nx * 0.8 + x * 0.12, y * 0.8 + (yy - cy) * 0.1 + 0.12, nz * 0.8 + z * 0.12).normalize(), s = size * r.r(0.8, 1.2) * (0.75 + b[3] * 0.18), br = r();
      for (const c of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(x, yy, z); N.push(n3.x, n3.y, n3.z); C.push(1, 1, 1); A.push(c[0], c[1], s, 1); B.push(br); } I.push(v, v + 1, v + 2, v, v + 2, v + 3); v += 4;
    }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aCol', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(A, 4)); g.setAttribute('aB', new THREE.Float32BufferAttribute(B, 1)); g.setIndex(I); g.computeBoundingSphere(); g.boundingSphere.radius += 1.5; return g;
}
const BARK = '#6b4f38', BARK2 = '#8a6b4c';
const kinds = {
  oak: { b: [[0, 5.4, 0, 2.5], [1.9, 4.6, 0.7, 1.8], [-1.8, 4.7, -0.5, 1.9], [0.4, 4.5, -1.9, 1.7], [-0.4, 4.4, 1.9, 1.7], [0.5, 7, 0.2, 1.6]], t: (g) => { g.tube([[0, -0.6, 0], [0.1, 1.4, 0], [-0.1, 3, 0.1], [0.1, 4.6, 0]], 0.34, BARK, 0, 6, 6); g.rod([0, 2.6, 0], [1.5, 4.2, 0.6], 0.15, BARK, 0, 5, 0.08); g.rod([0, 2.4, 0], [-1.5, 4.2, -0.4], 0.16, BARK, 0, 5, 0.08); }, n: 92, s: 0.86, c: ['#d6e3f0', '#e2ebf4', '#c8d8ea', '#dbe6f3'] },
  round: { b: [[0, 4, 0, 1.9], [0.9, 3.3, 0.5, 1.3], [-0.9, 3.4, -0.3, 1.35], [0, 5.2, 0, 1.2]], t: (g) => g.tube([[0, -0.6, 0], [0.05, 1.2, 0], [0, 3.4, 0]], 0.2, BARK2, 0, 5, 6), n: 62, s: 0.72, c: ['#d6e3f0', '#e2ebf4', '#c8d8ea', '#dbe6f3'] },
  fir: { b: [[0, 2.2, 0, 1.9, 0.5], [0, 3.6, 0, 1.6, 0.55], [0, 5, 0, 1.28, 0.62], [0, 6.4, 0, 0.95, 0.75], [0, 7.8, 0, 0.6, 1.1], [0, 8.8, 0, 0.3, 1.6]], t: (g) => g.rod([0, -0.8, 0], [0, 7, 0], 0.22, BARK, 0, 6, 0.08), n: 84, s: 0.62, c: ['#2f6b45', '#3c7a48', '#27603f'] },
  cypress: { b: [[0, 1.8, 0, 0.85, 1.5], [0, 3.8, 0, 0.9, 1.6], [0, 6, 0, 0.75, 1.7], [0, 8, 0, 0.45, 2]], t: (g) => g.rod([0, -0.6, 0], [0, 2, 0], 0.16, BARK, 0, 6), n: 66, s: 0.5, c: ['#2d5f38', '#376b3c', '#456f38'] },
  poplar: { b: [[0, 3.4, 0, 1.1, 1.4], [0.1, 5.8, 0, 1.2, 1.5], [0, 8.4, 0, 1, 1.6], [0, 10.6, 0, 0.55, 1.8]], t: (g) => g.rod([0, -0.6, 0], [0, 5, 0], 0.2, '#9a8a70', 0, 6), n: 74, s: 0.62, c: ['#d6e3f0', '#e2ebf4', '#c8d8ea', '#dbe6f3'] },
  pine: { b: [[0, 7.4, 0, 2.7, 0.42], [2, 7, 0.8, 1.7, 0.45], [-1.9, 7.1, -0.7, 1.8, 0.45], [0.2, 6.9, -2, 1.6, 0.45], [-0.3, 8.2, 0.6, 1.8, 0.45]], t: (g) => { g.tube([[0, -0.6, 0], [0.35, 2, 0.1], [0.1, 4.6, 0], [0, 7, 0]], 0.26, '#9c6547', 0, 8, 6); g.rod([0.1, 4.8, 0], [1.9, 6.7, 0.7], 0.12, '#9c6547', 0, 5, 0.07); g.rod([0.1, 4.6, 0], [-1.8, 6.8, -0.6], 0.12, '#9c6547', 0, 5, 0.07); }, n: 78, s: 0.8, c: ['#3f7d3f', '#4f8b3e', '#5d9440'] },
  olive: { b: [[0, 2.5, 0, 1.2, 0.85], [0.9, 2.2, 0.4, 0.85], [-0.8, 2.3, -0.4, 0.9]], t: (g) => { g.tube([[0, -0.4, 0], [0.2, 0.7, 0], [-0.1, 1.4, 0.1], [0, 2.2, 0]], 0.2, '#8d7a62', 0, 6, 6); }, n: 44, s: 0.58, c: ['#d6e3f0', '#e2ebf4', '#c8d8ea', '#dbe6f3'] },
  bush: { b: [[0, 0.55, 0, 0.85, 0.75], [0.7, 0.4, 0.2, 0.6, 0.8], [-0.65, 0.42, -0.1, 0.62, 0.8]], t: null, n: 24, s: 0.5, c: ['#d6e3f0', '#e2ebf4', '#c8d8ea', '#dbe6f3'] },
  vine: { b: [[-0.9, 0.95, 0, 0.42, 0.95], [-0.3, 1.1, 0.02, 0.46, 0.9], [0.35, 1, -0.02, 0.45, 0.95], [0.95, 1.08, 0, 0.42, 0.9]], t: (g) => { g.rod([0, -0.3, 0], [0, 1.5, 0], 0.045, '#a5855c', 0, 4); g.rod([-0.6, -0.3, 0], [-0.4, 0.9, 0], 0.05, BARK, 0, 4); g.rod([0.6, -0.3, 0], [0.5, 0.9, 0], 0.05, BARK, 0, 4);  }, n: 20, s: 0.4, c: ['#d6e3f0', '#e2ebf4', '#c8d8ea', '#dbe6f3'] },
  orange: { b: [[0, 2.3, 0, 1.15], [0.55, 1.9, 0.3, 0.8], [-0.5, 2, -0.25, 0.8]], t: (g) => { g.rod([0, -0.4, 0], [0, 1.9, 0], 0.12, BARK2, 0, 5); const r = rng(6); for (let i = 0; i < 16; i++) { const a = r() * TAU, y = r.r(-0.6, 0.7), q = Math.sqrt(1 - y * y); g.sph(0.115, Math.cos(a) * q * 1.32, 2.15 + y * 1.15, Math.sin(a) * q * 1.32, '#d8382c', 0, 1, 1, 1, 6, 5); } }, n: 40, s: 0.52, c: ['#d6e3f0', '#e2ebf4', '#c8d8ea', '#dbe6f3'] },
};
for (const k in kinds) { const q = kinds[k]; q.near = treeGeo(q.b, q.t, q.n, q.s, 11); q.far = treeGeo(q.b, q.t && k !== 'vine' ? (g) => g.rod([0, -0.6, 0], [0, q.b[0][1], 0], 0.2, BARK, 0, 4) : null, Math.max(6, Math.round(q.n * 0.24)), q.s * 1.85, 12); q.cols = q.c.map((h) => new THREE.Color(h)); }

export class Forest {
  constructor(scene) { this.scene = scene; this.cells = new Map(); this.list = []; this.shadeG = new Float32Array(1300 * 1100); }
  add(kind, x, z, s = 1, y = null) { if (!T.clearOf(x, z, 2.4)) return;
    if (kind !== 'vine') T.plant(x, z); if (y === null) y = T.heightAt(x, z); const k = `${kind}|${Math.floor(x / 200)}|${Math.floor(z / 200)}`; let c = this.cells.get(k); if (!c) this.cells.set(k, (c = { kind, a: [] })); c.a.push([x, y, z, s]);
    if (kind !== 'vine') { const R = (kind === 'bush' ? 1.2 : kind === 'cypress' ? 1.6 : 3.6) * s, n = Math.ceil(R / 4); const cx = Math.floor((x + 2400) / 4), cz = Math.floor((z + 3800) / 4); for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) { const i = cx + a, j = cz + b; if (i < 0 || j < 0 || i >= 1300 || j >= 1100) continue; const d = Math.hypot(a, b) * 4; this.shadeG[j * 1300 + i] = Math.min(1, this.shadeG[j * 1300 + i] + (1 - sstep(R * 0.4, R + 4, d)) * 0.8); } }
  }
  shade = (x, z) => { const u = clamp((x + 2400) / 4 - 0.5, 0, 1298), v = clamp((z + 3800) / 4 - 0.5, 0, 1098), a = Math.floor(u), b = Math.floor(v), k = b * 1300 + a, G = this.shadeG; return lerp(lerp(G[k], G[k + 1], u - a), lerp(G[k + 1300], G[k + 1301], u - a), v - b); };
  scatter() {
    const r = rng(2024), pc = {};
    for (let x = -2200; x < 2700; x += 8.5) for (let z = -3650; z < 420; z += 8.5) {
      const d0 = T.roadDist(x, z); if (d0 > 330) continue; const px = x + r.r(-4, 4), pz = z + r.r(-4, 4), q = T.nearest(px, pz); if (q.i < 0 || q.d < T.HW + 5) continue; const near = q.d < T.HW + 10.6; const s = q.s, w = T.zoneW(s), zn = T.zoneAt(s);
      if (Math.abs(s - T.BR.s) < T.BR.half + 6 && q.d < 16) continue; if (s > T.QUAY - 60 && q.lat > 0) continue; if (!T.isFree(px, pz)) continue; const n = fbm(px / 95, pz / 95, 3) * 1.3, u = r();
      const F = T.fieldness(px, pz, q.d); let kind = null, sc = r.r(0.8, 1.35);
      if (F > 0.5) { const t = T.parcel(px, pz, pc); if (t.type === 5 && u < 0.55) { kind = pc.rnd > 0.5 ? 'olive' : 'round'; sc *= 0.85; } else if (t.type === 0 && u < 0.05) kind = 'oak'; else if (Math.min(t.fu, 1 - t.fu) * 74 < 3.2 && u < 0.22) kind = r() < 0.3 ? 'cypress' : r() < 0.5 ? 'bush' : 'round'; }
      else {
        const dens = w[0] * 0.10 + w[1] * (0.32 + n * 0.75) + w[2] * (0.08 + n * 0.42) + w[3] * (0.06 + n * 0.35) + w[4] * (0.16 + n * 0.4) + w[5] * 0.16, nearK = sstep(T.HW + 4, 40, q.d) * 0.75 + 0.25; if (u > dens * nearK) continue; const v = r();
        kind = zn === 0 ? (v < 0.5 ? 'fir' : v < 0.75 ? 'bush' : 'round') : zn === 1 ? (v < 0.55 + n * 0.3 ? 'fir' : v < 0.8 ? 'oak' : 'bush') : zn === 2 ? (v < 0.4 ? 'oak' : v < 0.7 ? 'round' : v < 0.85 ? 'bush' : 'poplar') : zn === 3 ? (v < 0.35 ? 'oak' : v < 0.6 ? 'cypress' : v < 0.8 ? 'round' : 'bush') : (v < 0.36 ? 'pine' : v < 0.56 ? 'cypress' : v < 0.78 ? 'olive' : 'bush');
      }
      if (!kind) continue; if (near) { if (r() < 0.5) continue; kind = 'bush'; } if (kind === 'pine' && q.lat > 0 && zn === 4 && r() < 0.6) kind = 'bush';
      const h = T.heightAt(px, pz); if (h < 2.8) continue; const sl = T.slopeAt(px, pz); if (sl > (kind === 'fir' ? 1.05 : 0.85)) continue; this.add(kind, px, pz, sc * (q.d < 12 ? 0.8 : 1), h - 0.1);
    }
    for (let x = -2200; x < 2700; x += 21) for (let z = -3650; z < 420; z += 21) { // дальние рощи
      const d0 = T.roadDist(x, z); if (d0 < 330 || d0 > 1150) continue; const px = x + r.r(-9, 9), pz = z + r.r(-9, 9), n = fbm(px / 190, pz / 190, 3); if (r() > 0.28 + n * 1.2) continue; if (T.fieldness(px, pz, 300) > 0.5 && r() < 0.8) continue; const h = T.heightAt(px, pz); if (h < 3 || h > 430 || T.slopeAt(px, pz) > 1.05) continue; this.add(z < -1200 ? (r() < 0.62 ? 'fir' : 'oak') : z > -250 ? (r() < 0.5 ? 'pine' : 'oak') : 'oak', px, pz, r.r(1.5, 2.3), h - 0.3);
    }
    // виноградники: ряды вдоль лоскута
    const PA = 0.42, ca = Math.cos(PA), sa = Math.sin(PA);
    for (let x = -1100; x < 1700; x += 2.35) for (let z = -1150; z < -100; z += 1.0) { const d0 = T.roadDist(x, z); if (d0 > 165) continue; T.parcel(x, z, pc); if (pc.type !== 2) continue; const m = pc.fv * 47 / 3, fr = m - Math.floor(m); if (Math.abs(fr) > 1 / 3 * 0.99) continue; const F = T.fieldness(x, z, d0); if (F < 0.6 || pc.fu < 0.03 || pc.fu > 0.97 || pc.fv < 0.05 || pc.fv > 0.95) continue; const q = T.nearest(x, z); if (q.i < 0 || q.d < T.HW + 10.6 || !T.isFree(x, z)) continue; const off = (0 - fr) * 3 + 0.02; this.add('vine', x - sa * off, z + ca * off, 1); }
  }
  build() {
    const d = new THREE.Object3D(), r = rng(7), PA = 0.42;
    for (const { kind, a } of this.cells.values()) {
      const q = kinds[kind], m = new THREE.InstancedMesh(q.far, M.leafMat, a.length); let cx = 0, cy = 0, cz = 0;
      a.forEach((p, i) => { d.position.set(p[0], p[1], p[2]); d.rotation.set(0, kind === 'vine' ? -PA : r() * TAU, 0); d.scale.set(p[3] * r.r(0.92, 1.08), p[3] * r.r(0.88, 1.16), p[3]); if (kind === 'vine') d.scale.setScalar(1); d.updateMatrix(); m.setMatrixAt(i, d.matrix); const c = q.cols[r.i(q.cols.length)].clone(); c.multiplyScalar(r.r(0.88, 1.12)); m.setColorAt(i, c); cx += p[0]; cy += p[1]; cz += p[2]; });
      m.customDepthMaterial = M.leafDepth; m.castShadow = true; m.receiveShadow = true; m.computeBoundingSphere(); m.matrixAutoUpdate = false; this.scene.add(m); this.list.push({ m, q, c: m.boundingSphere.center, r: m.boundingSphere.radius, kind });
    }
  }
  update(cam) { for (const o of this.list) { const d = o.c.distanceTo(cam) - o.r; const g = d < 26 ? o.q.near : o.q.far; if (o.m.geometry !== g) o.m.geometry = g; o.m.castShadow = d < 48; o.m.visible = o.kind === 'vine' ? d < 330 : o.kind === 'bush' ? d < 700 : true; } }
}

// ---------- камни и скальные глыбы
export function makeRocks(scene) {
  const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + noise(x * 1.4 + 3, z * 1.4 + y) * 0.42 + noise(x * 3 + y * 2, z * 3) * 0.14; p.setXYZ(i, x * k, y * k * 0.78, z * k); } g.computeVertexNormals();
  const n = p.count, a = new Float32Array(n * 2), c = new Float32Array(n * 3).fill(1); for (let i = 0; i < n; i++) { a[i * 2] = 0; a[i * 2 + 1] = 1; } g.setAttribute('aK', new THREE.BufferAttribute(a, 2)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  const r = rng(55), cells = new Map(), d = new THREE.Object3D();
  for (let s = 40; s < T.LEN - 20; s += 5) { const z = T.zoneAt(s), dn = [0.12, 0.75, 0.3, 0.12, 0.5, 0][z]; for (let k = 0; k < 2; k++) { if (r() > dn) continue; const lat = r.sign() * (T.HW + 2.6 + r() ** 2 * 46), p2 = T.at(s, lat); if (!T.isFree(p2.x, p2.z) || Math.abs(s - T.BR.s) < T.BR.half + 4) continue; const q = T.nearest(p2.x, p2.z); if (q.d < T.HW + 2.2 || (T.fieldness(p2.x, p2.z, q.d) > 0.4)) continue; const far = q.d > T.HW + 11.5 ? sstep(8, 30, q.d) : 0, sc = r.r(0.2, 0.5) + far * r.r(0, 2.4) * (z === 1 || z === 4 ? 1 : 0.4); const key = Math.floor(s / 120); if (!cells.has(key)) cells.set(key, []); cells.get(key).push([p2.x, T.heightAt(p2.x, p2.z) + sc * 0.12, p2.z, sc, z]); } }
  for (const l of cells.values()) { const m = new THREE.InstancedMesh(g, M.worldMat, l.length); l.forEach((q, i) => { d.position.set(q[0], q[1], q[2]); d.rotation.set(r.r(-0.3, 0.3), r() * TAU, r.r(-0.3, 0.3)); d.scale.set(q[3] * r.r(0.8, 1.3), q[3] * r.r(0.7, 1.2), q[3]); d.updateMatrix(); m.setMatrixAt(i, d.matrix); m.setColorAt(i, new THREE.Color(q[4] >= 4 ? '#d8c6a4' : r.pick(['#a79884', '#b5a58f', '#9a9188']))); }); m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m); }
}
