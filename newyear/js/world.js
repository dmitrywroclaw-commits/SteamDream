// Земля, дорога, трава, вода, небо, время суток
import * as THREE from 'three';
import { clamp, lerp, sstep, noise, fbm, rng, TAU, tick, col } from './util.js';
import * as T from './track.js';
import * as M from './materials.js';
const { U } = M;

// ---------- время суток по ходу гонки
const c = (h) => new THREE.Color(h);
const KEY = [
  { p: 0, zen: '#3b80c8', mid: '#a3cde8', hor: '#ffe6c8', sun: '#ffdcae', si: 1.05, amb: '#93abe0', ai: 0.62, gnd: '#a9b2cc', gi: 0.46, fog: '#c9dcea', fs: '#ffe6c4', d: 2500, az: -38, el: 22, lit: '#fff4e4', sh: '#a9bce0', lamp: 0.6, night: 0 },
  { p: 0.2, zen: '#3a78c4', mid: '#a6c8ea', hor: '#ffe0c4', sun: '#ffd6a4', si: 1.06, amb: '#8fa6e2', ai: 0.62, gnd: '#a6aece', gi: 0.46, fog: '#c6d6ea', fs: '#ffe0bc', d: 2900, az: -8, el: 21, lit: '#fff0de', sh: '#a4b6e0', lamp: 0.3, night: 0 },
  { p: 0.38, zen: '#3d62b4', mid: '#c0a8d6', hor: '#ffc294', sun: '#ffb276', si: 1.12, amb: '#8f98dc', ai: 0.62, gnd: '#b09cc0', gi: 0.46, fog: '#d2c2d8', fs: '#ffc79a', d: 2700, az: 22, el: 13, lit: '#ffdcc0', sh: '#9c94cc', lamp: 0.8, night: 0 },
  { p: 0.52, zen: '#2f4794', mid: '#a67fbe', hor: '#ff9f86', sun: '#ff8c62', si: 0.86, amb: '#7c84d2', ai: 0.64, gnd: '#8a7cb4', gi: 0.46, fog: '#b49cc6', fs: '#ff9f86', d: 2500, az: 48, el: 7, lit: '#ffb8a0', sh: '#6f66ac', lamp: 1.0, night: 0.12 },
  { p: 0.64, zen: '#16286a', mid: '#4a5cb0', hor: '#b98cbc', sun: '#a8a4f0', si: 0.34, amb: '#6476cc', ai: 0.74, gnd: '#5c64a4', gi: 0.5, fog: '#7c88c4', fs: '#a090c8', d: 2300, az: 74, el: 24, lit: '#8f94d0', sh: '#3f4a8c', lamp: 1.1, night: 0.6 },
  { p: 0.78, zen: '#0b1a4c', mid: '#24458e', hor: '#6a86cc', sun: '#a9c2ff', si: 0.62, amb: '#5a74cc', ai: 0.76, gnd: '#4a5a9c', gi: 0.5, fog: '#5870b4', fs: '#7c94d4', d: 2300, az: 104, el: 34, lit: '#7488cc', sh: '#2a3a7c', lamp: 1.15, night: 1 },
  { p: 1, zen: '#081440', mid: '#1c3878', hor: '#5670b8', sun: '#a6c0ff', si: 0.6, amb: '#566ec4', ai: 0.76, gnd: '#4c5796', gi: 0.52, fog: '#4c62a4', fs: '#7088cc', d: 2200, az: 132, el: 33, lit: '#6a7ec4', sh: '#243270', lamp: 1.25, night: 1 },
].map((k) => ({ ...k, zen: c(k.zen), mid: c(k.mid), hor: c(k.hor), sun: c(k.sun).multiplyScalar(k.si), amb: c(k.amb).multiplyScalar(k.ai * 1.5), gnd: c(k.gnd).multiplyScalar(k.gi * 1.8), fog: c(k.fog), fs: c(k.fs), lit: c(k.lit), sh: c(k.sh) }));
export function setDay(p) {
  p = clamp(p, 0, 1); let i = 0; while (i < KEY.length - 2 && p > KEY[i + 1].p) i++; const a = KEY[i], b = KEY[i + 1], t = sstep(a.p, b.p, p);
  const L = (u, k) => u.value.copy(a[k]).lerp(b[k], t); L(U.uZen, 'zen'); L(U.uMid, 'mid'); L(U.uHor, 'hor'); L(U.uSunCol, 'sun'); L(U.uAmbSky, 'amb'); L(U.uAmbGnd, 'gnd'); L(U.uFogCol, 'fog'); L(U.uFogSun, 'fs'); L(U.uCloudLit, 'lit'); L(U.uCloudSh, 'sh');
  U.uFogD.value = 1 / lerp(a.d, b.d, t); U.uLamp.value = lerp(a.lamp, b.lamp, t); U.uNight.value = lerp(a.night, b.night, t);
  const az = (lerp(a.az, b.az, t) * Math.PI) / 180, el = (lerp(a.el, b.el, t) * Math.PI) / 180; U.uSunDir.value.set(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));
}

// ---------- небо
export function makeSky(scene, renderer) {
  const dome = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), M.skyMat); dome.frustumCulled = false; dome.renderOrder = -10; scene.add(dome);
  const tex = M.bakeClouds(renderer), r = rng(12), g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(2, 1); q.translate(0, 0.5, 0); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
  const P = [], Q = [], put = (a, y, w, h, v, sp) => { P.push(a, y, w, h); Q.push(r() < 0.5 ? -1 : 1, v, 0, sp); };
  const L = [];
  for (let i = 0; i < 15; i++) L.push([(i / 15) * TAU + r.r(-0.15, 0.15), r.r(-60, 20), r.r(620, 950), r.r(420, 700), [1, 3, 5][i % 3], 0.0009]);
  for (let i = 0; i < 9; i++) L.push([(i / 9) * TAU + r.r(-0.25, 0.25), r.r(-60, 60), r.r(900, 1350), r.r(1150, 1900), [0, 4, 2][i % 3], 0.0006]);
  for (let i = 0; i < 12; i++) L.push([r() * TAU, r.r(900, 2100), r.r(260, 560), r.r(170, 330), [3, 1, 5][i % 3], 0.0018]);
  L.sort((a, b) => b[3] - a[3]).forEach((l) => put(...l));
  g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(P), 4)); g.setAttribute('aQ', new THREE.InstancedBufferAttribute(new Float32Array(Q), 4)); g.instanceCount = P.length / 4;
  const m = M.cloudMat(tex); m.side = THREE.DoubleSide; const cl = new THREE.Mesh(g, m); cl.frustumCulled = false; cl.renderOrder = -9; scene.add(cl);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(24000, 24000).rotateX(-Math.PI / 2), M.seaMat); sea.position.set(0, 0, 8000); scene.add(sea);
}

// ---------- земля
const o4 = [0, 0, 0, 0];
function chunk(x0, z0, size, n, shade) {
  const st = size / n, w = n + 3, H = new Float32Array(w * w);
  for (let b = 0; b < w; b++) for (let a = 0; a < w; a++) H[b * w + a] = T.heightAt(x0 + (a - 1) * st, z0 + (b - 1) * st);
  const nv = (n + 1) * (n + 1), P = new Float32Array((nv + 4 * (n + 1)) * 3), Nn = new Float32Array(P.length), C = new Float32Array(P.length), A = new Float32Array((P.length / 3) * 2), I = []; let mx = -1e9;
  for (let b = 0; b <= n; b++) for (let a = 0; a <= n; a++) {
    const k = b * (n + 1) + a, h = (b + 1) * w + a + 1, x = x0 + a * st, z = z0 + b * st, y = H[h], dx = (H[h - 1] - H[h + 1]) / (2 * st), dz = (H[h - w] - H[h + w]) / (2 * st), l = Math.hypot(dx, 1, dz);
    P[k * 3] = x; P[k * 3 + 1] = y; P[k * 3 + 2] = z; Nn[k * 3] = dx / l; Nn[k * 3 + 1] = 1 / l; Nn[k * 3 + 2] = dz / l; mx = Math.max(mx, y);
    const q = T.nearest(x, z), d = q.i < 0 ? T.roadDist(x, z) : q.d, s = q.i < 0 ? -1 : q.s; T.groundCol(x, z, y, Math.hypot(dx, dz), d, s, o4); const sd = 1 - 0.42 * shade(x, z);
    C[k * 3] = o4[0] * sd; C[k * 3 + 1] = o4[1] * (sd * 0.92 + 0.08); C[k * 3 + 2] = o4[2] * (sd * 0.85 + 0.15); A[k * 2] = T.fieldness(x, z, d) * (1 - o4[3]); A[k * 2 + 1] = o4[3];
  }
  if (mx < -6) return null;
  for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) { const k = b * (n + 1) + a; if ((a + b) & 1) I.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2); else I.push(k, k + n + 1, k + n + 2, k, k + n + 2, k + 1); }
  let v = nv; const E = [(i) => i, (i) => n * (n + 1) + i, (i) => i * (n + 1), (i) => i * (n + 1) + n];
  E.forEach((f, e) => { for (let i = 0; i <= n; i++) { const s = f(i), t = v + i; for (let k = 0; k < 3; k++) { P[t * 3 + k] = P[s * 3 + k]; Nn[t * 3 + k] = Nn[s * 3 + k]; C[t * 3 + k] = C[s * 3 + k]; } P[t * 3 + 1] -= st * 0.5; A[t * 2] = A[s * 2]; A[t * 2 + 1] = A[s * 2 + 1]; if (i < n) { const s2 = f(i + 1); if (e === 0 || e === 3) I.push(s, s2, t, s2, t + 1, t); else I.push(s, t, s2, s2, t, t + 1); } } v += n + 1; });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Nn, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('aT', new THREE.BufferAttribute(A, 2)); g.setIndex(I); g.computeBoundingSphere(); return g;
}
export async function makeTerrain(scene, shade, progress) {
  const S = 160, X0 = -2240, Z0 = -3680, NX = 32, NZ = 27; let k = 0;
  for (let b = 0; b < NZ; b++) {
    for (let a = 0; a < NX; a++) {
      const x = X0 + a * S, z = Z0 + b * S, d = T.roadDist(x + S / 2, z + S / 2), n = d < 150 ? 48 : d < 330 ? 26 : d < 700 ? 13 : 7, g = chunk(x, z, S, n, shade); if (!g) continue;
      const m = new THREE.Mesh(g, M.terrainMat); m.receiveShadow = true; m.castShadow = d < 150; m.matrixAutoUpdate = false; scene.add(m);
    }
    progress(++k / NZ); await tick();
  }
  // дальние земли
  const F = 220, no = () => 0; for (let b = -26; b < 30; b++) for (let a = -34; a < 42; a++) { /* крупные плитки 4x4 */ if (((a % 4) + 4) % 4 || ((b % 4) + 4) % 4) continue; const x = a * F, z = -1500 + b * F, s = F * 4; if (x >= X0 && x + s <= X0 + NX * S && z >= Z0 && z + s <= Z0 + NZ * S) continue; const g = farTile(x, z, s, 9, [X0 + 60, X0 + NX * S - 60, Z0 + 60, Z0 + NZ * S - 60], no); if (g) { const m = new THREE.Mesh(g, M.terrainMat); m.matrixAutoUpdate = false; scene.add(m); } }
}
function farTile(x0, z0, size, n, hole) {
  const g = chunk(x0, z0, size, n, () => 0); if (!g) return null; const p = g.attributes.position, I = [...g.index.array], J = [];
  const inH = (i) => p.getX(i) > hole[0] && p.getX(i) < hole[1] && p.getZ(i) > hole[2] && p.getZ(i) < hole[3];
  for (let i = 0; i < I.length; i += 3) if (!(inH(I[i]) && inH(I[i + 1]) && inH(I[i + 2]))) J.push(I[i], I[i + 1], I[i + 2]); if (!J.length) return null;
  for (let i = 0; i < p.count; i++) if (p.getX(i) > hole[0] - 60 && p.getX(i) < hole[1] + 60 && p.getZ(i) > hole[2] - 60 && p.getZ(i) < hole[3] + 60) p.setY(i, p.getY(i) - 14);
  g.setIndex(J); return g;
}

// ---------- лента дороги
export function makeRoad(scene) {
  const { HW, DS, N } = T, L = [-HW - 3.4, -HW - 1.7, -HW - 0.6, -HW + 0.6, -2.2, 0, 2.2, HW - 0.6, HW + 0.6, HW + 1.7, HW + 3.4], m = L.length, seg = 60;
  for (let s0 = 0; s0 < N - 1; s0 += seg) {
    const e = Math.min(N - 1, s0 + seg), P = [], Nn = [], C = [], R = [], I = [];
    for (let i = s0; i <= e; i++) {
      const s = i * DS, onB = Math.abs(s - T.BR.s) < T.BR.half - 3, dy = (T.Y[Math.min(N - 1, i + 1)] - T.Y[Math.max(0, i - 1)]) / (2 * DS), port = s > T.QUAY - 30;
      for (let k = 0; k < m; k++) {
        const l = L[k], a = Math.abs(l), x = T.X[i] - T.TZ[i] * l, z = T.Z[i] + T.TX[i] * l; let y = T.Y[i] + 0.05 * (1 - (a / HW) ** 2);
        if (a > HW + 1) y = a > HW + 3 ? T.Y[i] - 0.75 : T.Y[i] + 0.005; if (onB && a > HW + 0.7) y = T.Y[i];
        P.push(x, y, z); const n = 1 / Math.hypot(1, dy); Nn.push(-dy * T.TX[i] * n, n, -dy * T.TZ[i] * n); T.groundCol(x, z, T.Y[i], 0, a, s, o4); C.push(o4[0], o4[1], o4[2]); R.push(l, s, onB || port ? 1 : T.COB[i] * 0.97);
        if (i < e && k < m - 1) { const q = (i - s0) * m + k; I.push(q, q + 1, q + m, q + 1, q + m + 1, q + m); }
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('aR', new THREE.Float32BufferAttribute(R, 3)); g.setIndex(I); g.computeBoundingSphere();
    // лента видна сверху при любом обходе
    const q = I, a = new THREE.Vector3(P[q[0] * 3], P[q[0] * 3 + 1], P[q[0] * 3 + 2]), b = new THREE.Vector3(P[q[1] * 3], P[q[1] * 3 + 1], P[q[1] * 3 + 2]), d = new THREE.Vector3(P[q[2] * 3], P[q[2] * 3 + 1], P[q[2] * 3 + 2]); if (b.sub(a).cross(d.sub(a)).y < 0) for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; g.setIndex(I);
    const me = new THREE.Mesh(g, M.roadMat); me.receiveShadow = true; me.matrixAutoUpdate = false; me.renderOrder = 1; scene.add(me);
  }
  // ручей в ущелье
  const B = T.BR, P = [], UV = [], I = []; for (let i = 0; i <= 60; i++) { const lat = (i / 60 - 0.5) * 900, al = -Math.sin(lat / 75) * 26 * sstep(20, 140, Math.abs(lat)); for (const w of [-6, 6]) { const x = B.x + B.tx * (al + w) - B.tz * lat, z = B.z + B.tz * (al + w) + B.tx * lat; P.push(x, 0, z); UV.push(w / 6, lat / 6); } const k = i * 6; const cx = (P[k] + P[k + 3]) / 2, cz = (P[k + 2] + P[k + 5]) / 2, y = T.heightAt(cx, cz) + 1.1; P[k + 1] = P[k + 4] = y; if (i < 60) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I); g.computeBoundingSphere(); const m2 = M.streamMat; m2.side = THREE.DoubleSide; scene.add(new THREE.Mesh(g, m2));
}

// ---------- трава, цветы и пшеница у дороги, порциями по 60 м
export function makeMeadow(scene) {
  const { HW } = T, list = [], r = rng(99);
  const tuft = (() => { const P = [], q = rng(3); for (let i = 0; i < 6; i++) { const a = q() * TAU, d = q.r(0.02, 0.2), h = q.r(0.55, 1), w = q.r(0.035, 0.06), b = q.r(0.05, 0.3), cx = Math.cos(a), sx = Math.sin(a); P.push(cx * d - sx * w, 0, sx * d + cx * w, cx * d + sx * w, 0, sx * d - cx * w, cx * (d + b), h, sx * (d + b)); } return new THREE.Float32BufferAttribute(P, 3); })();
  const fl = (() => { const P = [], V = [], I = []; P.push(-1, 0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0); V.push(0, 0, 0, 0, 0, 1, 0, 1); I.push(0, 1, 2, 0, 2, 3); P.push(-1, -1, 1, 1, -1, 1, 1, 1, 1, -1, 1, 1); V.push(0, 0, 1, 0, 1, 1, 0, 1); I.push(4, 5, 6, 4, 6, 7); return [P, V, I]; })();
  const wh = (() => { const P = [], V = [], I = []; [0, 1.9].forEach((a, k) => { const cx = Math.cos(a), sx = Math.sin(a), w = 1.05, h = 1.18; P.push(-cx * w, -0.08, -sx * w, cx * w, -0.08, sx * w, cx * w, h, sx * w, -cx * w, h, -sx * w); V.push(0, 0, 1, 0, 1, 1, 0, 1); const b = k * 4; I.push(b, b + 1, b + 2, b, b + 2, b + 3); }); return [P, V, I]; })();
  const inst = (base, A, B, mat, cen, rad, vis, cast) => { const g = new THREE.InstancedBufferGeometry(); if (Array.isArray(base)) { g.setAttribute('position', new THREE.Float32BufferAttribute(base[0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(base[1], 2)); g.setIndex(base[2]); } else g.setAttribute('position', base); g.setAttribute('aI', new THREE.InstancedBufferAttribute(new Float32Array(A), 4)); if (B) g.setAttribute('aG', new THREE.InstancedBufferAttribute(new Float32Array(B), 4)); g.instanceCount = A.length / 4; g.boundingSphere = new THREE.Sphere(cen, rad); const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; m.userData.vis = vis; scene.add(m); list.push({ m, c: cen, vis: vis + rad }); };
  const FC = ['#ffffff', '#f3473a', '#f7c531', '#6f7fe8', '#f59ac0', '#fff3c4'].map(col), pc = {};
  for (let s0 = 0; s0 < T.LEN; s0 += 60) {
    const A = [], B = [], FA = [], FB = [], WA = [], ce = T.at(s0 + 30), cen = new THREE.Vector3(ce.x, ce.y, ce.z), z = T.zoneAt(s0 + 30), w = T.zoneW(s0 + 30), dens = [120, 420, 420, 520, 460, 0][z] * (0.8 + 0.2 * w[z]);
    for (let i = 0; i < dens; i++) {
      const s = s0 + r() * 60, sd = r.sign(), lat = sd * (HW - 0.35 + r() ** 1.7 * 21), p = T.at(s, lat); if (!T.isFree(p.x, p.z) || Math.abs(s - T.BR.s) < T.BR.half + 2) continue;
      if (T.COB[clamp(Math.round(s / 2), 0, T.N - 1)] > 0.5 && Math.abs(lat) < HW + (z === 5 ? 30 : z === 0 ? 3.4 : 1.8)) continue;
      const h = T.heightAt(p.x, p.z), sl = T.slopeAt(p.x, p.z); if (sl > 1 || h < 2.6) continue; const q = T.nearest(p.x, p.z); if (q.d < HW - 0.5) continue;
      if (T.fieldness(p.x, p.z, q.d) > 0.55) { const t = T.parcel(p.x, p.z, pc).type; if (t && t !== 5) continue; }
      T.groundCol(p.x, p.z, h, sl, q.d, s, o4); if (o4[3] > 0.4) continue; const big = 0.4 + noise(p.x / 9, p.z / 9) * 0.3 + r() * 0.26; A.push(p.x, h - 0.12, p.z, r() * 6.28); { const k = r.r(0.75, 1.1); B.push(0.56 * k, 0.44 * k, 0.26 * k, Math.max(0.3, big * 0.95)); } // сухие былинки из-под снега
      const fn = noise(p.x / 15 + 3, p.z / 15); if (fn > 9) { const k = FC[Math.floor((noise(p.x / 34, p.z / 34 + 7) * 0.5 + 0.5) * 5.99 + r.r(-0.4, 0.4) + 6) % 6]; FA.push(p.x + r.r(-0.4, 0.4), h, p.z + r.r(-0.4, 0.4), 0); FB.push(k[0], k[1], k[2], r.r(0.75, 1.35)); }
    }
    if (z > 9) for (let i = 0; i < 5200; i++) { const s = s0 + r() * 60, lat = r.sign() * (HW + 5 + r() ** 1.35 * 78), p = T.at(s, lat), q = T.nearest(p.x, p.z); if (q.i < 0 || Math.abs(q.s - s) > 14) continue; if (T.fieldness(p.x, p.z, q.d) < 0.62) continue; T.parcel(p.x, p.z, pc); if (pc.type !== 1 || pc.fu < 0.03 || pc.fu > 0.97 || pc.fv < 0.045 || pc.fv > 0.955 || !T.isFree(p.x, p.z)) continue; WA.push(p.x, T.heightAt(p.x, p.z), p.z, r() * 6.28); }
    if (A.length) inst(tuft, A, B, M.grassMat, cen, 42, 95); if (FA.length) inst(fl, FA, FB, M.flowerMat, cen, 42, 150); if (WA.length) inst(wh, WA, null, M.wheatMat, cen, 90, 260);
  }
  return (cam) => { for (const o of list) o.m.visible = o.c.distanceToSquared(cam) < o.vis * o.vis; };
}

// ---------- снегопад вокруг камеры: не густой, в метель на перевале сильнее
export function makeSnow(scene, low) {
  const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(2, 2), r = rng(2027), A = []; g.index = q.index; g.setAttribute('position', q.attributes.position); const n = low ? 500 : 1100; for (let i = 0; i < n; i++) A.push(r(), r(), r(), r()); g.setAttribute('aI', new THREE.InstancedBufferAttribute(new Float32Array(A), 4)); g.instanceCount = n; const m = new THREE.Mesh(g, M.snowMat); m.frustumCulled = false; m.renderOrder = 7; scene.add(m); const o = M.snowMat.uniforms.uSnow.value;
  return (dt, gust) => { o.x += dt * (0.5 + gust * 13); o.z += dt * (0.2 + gust * 5.2); o.y -= dt * (0.95 + gust * 1.6); };
}
