// Маршрут, рельеф, зоны, береговая линия, поля
import * as THREE from 'three';
import { clamp, lerp, sstep, noise, fbm, ridge, rng, col, mixc } from './util.js';

export const HW = 5.2;             // половина ширины дороги
export const DS = 2;               // шаг выборки маршрута, м
// x (восток), z (юг), высота
const CP = [
  // шахтёрский городок и мост
  [-1010, -2790, 266], [-905, -2690, 263], [-800, -2575, 258], [-715, -2440, 252], [-676, -2325, 246], [-700, -2205, 242],
  // подъём серпантином на перевал и спуск
  [-775, -2120, 243], [-890, -2085, 249], [-968, -2052, 255], [-985, -2000, 258], [-940, -1968, 261], [-850, -1962, 266], [-770, -1950, 271], [-722, -1905, 273], [-752, -1858, 270],
  [-838, -1842, 262], [-905, -1822, 254], [-922, -1772, 248], [-876, -1738, 242], [-780, -1735, 233], [-680, -1722, 224], [-580, -1672, 214], [-510, -1585, 203],
  // деревня мельниц: петля через площадь
  [-490, -1480, 193], [-500, -1395, 184], [-545, -1338, 178], [-612, -1322, 174], [-645, -1282, 170], [-628, -1232, 167], [-572, -1196, 163], [-548, -1138, 158], [-535, -1062, 151],
  // увалы: зигзаг между полями
  [-470, -1005, 145], [-350, -985, 135], [-215, -950, 124], [-140, -890, 116], [-150, -828, 110], [-205, -780, 105], [-212, -712, 99], [-248, -620, 91], [-330, -555, 83], [-358, -480, 76], [-320, -420, 70], [-235, -392, 64], [-130, -372, 57], [-30, -352, 51],
  // спуск к морю двумя шпильками
  [62, -330, 46], [102, -288, 42], [72, -250, 39], [6, -232, 35], [-18, -186, 32], [22, -148, 29], [100, -122, 27], [195, -78, 26],
  // карниз над морем: бухты
  [320, -14, 25], [450, 8, 26], [560, -16, 28], [628, -76, 29], [700, -98, 28], [762, -52, 25], [842, 4, 22], [960, 12, 19], [1080, 30, 19], [1168, 4, 18], [1222, -58, 15], [1300, -86, 12],
  // порт: улица, поворот к морю, набережная
  [1400, -92, 9.5], [1500, -96, 7], [1562, -84, 6], [1592, -42, 5.4], [1604, 10, 5], [1640, 48, 4.7], [1712, 62, 4.5], [1820, 66, 4.4], [1950, 62, 4.4], [2080, 30, 4.6],
];
// границы зон и приметные места — ближайшие к этим точкам
const MARK = { z1: [-692, -2228], z2: [-498, -1530], z3: [-500, -1022], z4: [150, -100], z5: [1345, -90], v0: [-500, -1400], v1: [-556, -1170], bridge: [-679, -2350], quay: [1650, 51], finish: [1862, 66] };
export const ZONES = [
  { name: 'Верхний Штрек', sub: 'городок в гирляндах' },
  { name: 'Перевал Трёх Облаков', sub: 'снежный серпантин' },
  { name: 'Семь Ветров', sub: 'мельницы в огнях' },
  { name: 'Золотые Увалы', sub: 'поля под снегом' },
  { name: 'Лазурный Карниз', sub: 'северное сияние над морем' },
  { name: 'Порто-Сольве', sub: 'скоро полночь' },
];

// ---------- кривая
const curve = new THREE.CatmullRomCurve3(CP.map((p) => new THREE.Vector3(p[0], p[2], p[1])), false, 'centripetal');
const raw = curve.getPoints(6000);
const S = [], pts = [];
{
  let acc = 0, next = 0;
  for (let i = 0; i < raw.length - 1; i++) {
    const a = raw[i], b = raw[i + 1], l = Math.hypot(b.x - a.x, b.z - a.z);
    while (next <= acc + l) { const t = (next - acc) / l; pts.push([lerp(a.x, b.x, t), lerp(a.y, b.y, t), lerp(a.z, b.z, t)]); next += DS; }
    acc += l;
  }
}
export const N = pts.length, LEN = (N - 1) * DS;
export const X = new Float32Array(N), Y = new Float32Array(N), Z = new Float32Array(N), TX = new Float32Array(N), TZ = new Float32Array(N), CUR = new Float32Array(N), COB = new Float32Array(N);
for (let i = 0; i < N; i++) { X[i] = pts[i][0]; Z[i] = pts[i][2]; }
{ // сглаженная высота с мягкими горбами
  const R = 14;
  for (let i = 0; i < N; i++) { let s = 0, w = 0; for (let j = -R; j <= R; j++) { const k = clamp(i + j, 0, N - 1), q = Math.exp(-(j * j) / 90); s += pts[k][1] * q; w += q; } Y[i] = s / w; }
}
for (let i = 0; i < N; i++) { const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1), dx = X[b] - X[a], dz = Z[b] - Z[a], l = Math.hypot(dx, dz); TX[i] = dx / l; TZ[i] = dz / l; }
for (let i = 4; i < N - 4; i++) { const c = TX[i - 4] * TZ[i + 4] - TZ[i - 4] * TX[i + 4]; CUR[i] = Math.asin(clamp(c, -1, 1)) / (8 * DS); } // >0 — поворот направо
const sOf = (p) => { let b = 0, bd = 1e9; for (let i = 0; i < N; i++) { const d = (X[i] - p[0]) ** 2 + (Z[i] - p[1]) ** 2; if (d < bd) { bd = d; b = i; } } return b * DS; };
export const ZS = [0, sOf(MARK.z1), sOf(MARK.z2), sOf(MARK.z3), sOf(MARK.z4), sOf(MARK.z5), LEN];
export const START = 96, FINISH = sOf(MARK.finish);
export const SHIP = { s: FINISH + 78, lat: HW + 18.6 }, CRANE_S = SHIP.s + 14.5, GANG_S = SHIP.s + 4.65, TREE = { s: CRANE_S + 11.4, lat: 11.6 }; // пароход у стенки, большой кран, сходни
export const VILLAGE = [sOf(MARK.v0), sOf(MARK.v1)], QUAY = sOf(MARK.quay);
// паровые станции: метр, сторона площадки (1 — справа), полоса под журавлём; мастерская с двумя боксами
export const STATIONS = [[296, -1], [860, 1], [1500, 1], [2060, -1], [3040, -1], [4080, 1], [4960, -1], [5600, -1], [6030, -1]].map(([s, sd]) => ({ s, sd, lat: sd * 2.35 }));
export const SHOP = { s: 2703, sd: 1, lat: 3.65, bays: [2697, 2710] };
export function zoneW(s) {
  const o = [0, 0, 0, 0, 0, 0]; let t = 0;
  for (let i = 0; i < 6; i++) { const a = i ? sstep(ZS[i] - 60, ZS[i] + 60, s) : 1, b = i < 5 ? 1 - sstep(ZS[i + 1] - 60, ZS[i + 1] + 60, s) : 1; o[i] = a * b; t += o[i]; }
  for (let i = 0; i < 6; i++) o[i] /= t; return o;
}
export const zoneAt = (s) => { let z = 0; for (let i = 0; i < 6; i++) if (s >= ZS[i]) z = i; return z; };
for (let i = 0; i < N; i++) {
  const s = i * DS;
  COB[i] = Math.max(1 - sstep(ZS[1] - 90, ZS[1] - 60, s), sstep(VILLAGE[0] - 12, VILLAGE[0] + 12, s) * (1 - sstep(VILLAGE[1] - 12, VILLAGE[1] + 12, s)), sstep(ZS[5] - 40, ZS[5] - 10, s));
  // лёгкие горбы на грунтовке
  Y[i] += (1 - COB[i]) * (noise(s / 34, 3.3) * 0.55 + noise(s / 90, 8.1) * 1.1) * sstep(0, 60, Math.min(Math.abs(s - ZS[1]), Math.abs(s - ZS[5])) + 30);
}

// ---------- ущелье и мост
export const BR = (() => { const s = sOf(MARK.bridge), i = Math.round(s / DS); return { s, half: 34, x: X[i], z: Z[i], tx: TX[i], tz: TZ[i], y: Y[i] }; })();
export function carve(x, z) {
  const dx = x - BR.x, dz = z - BR.z; let along = dx * BR.tx + dz * BR.tz; const lat = -dx * BR.tz + dz * BR.tx;
  along += Math.sin(lat / 75) * 26 * sstep(20, 140, Math.abs(lat));
  const w = 21 + Math.abs(lat) * 0.03; if (Math.abs(along) > w * 2) return 0;
  return Math.exp(-((along / w) ** 4)) * (1 - sstep(330, 560, Math.abs(lat)));
}
export const GORGE_D = 46;

// ---------- ближайшая точка дороги
const RX0 = -2400, RZ0 = -3800, CS = 8, GW = 650, GH = 550, near_ = new Int16Array(GW * GH).fill(-1), nd_ = new Float32Array(GW * GH).fill(1e9);
{
  const R = 430, rc = Math.ceil(R / CS);
  for (let i = 0; i < N; i += 4) {
    const cx = Math.floor((X[i] - RX0) / CS), cz = Math.floor((Z[i] - RZ0) / CS);
    for (let b = Math.max(0, cz - rc); b <= Math.min(GH - 1, cz + rc); b++) for (let a = Math.max(0, cx - rc); a <= Math.min(GW - 1, cx + rc); a++) {
      const dx = RX0 + (a + 0.5) * CS - X[i], dz = RZ0 + (b + 0.5) * CS - Z[i], d = dx * dx + dz * dz, k = b * GW + a;
      if (d < nd_[k]) { nd_[k] = d; near_[k] = i; }
    }
  }
}
export function project(x, z, i0, span, o) {
  let bi = i0, bd = 1e12;
  for (let i = Math.max(0, i0 - span); i <= Math.min(N - 1, i0 + span); i++) { const d = (X[i] - x) ** 2 + (Z[i] - z) ** 2; if (d < bd) { bd = d; bi = i; } }
  const i = clamp(bi, 1, N - 2), al = (x - X[i]) * TX[i] + (z - Z[i]) * TZ[i], j = al >= 0 ? i + 1 : i - 1, t = clamp(Math.abs(al) / DS, 0, 1);
  const px = lerp(X[i], X[j], t), pz = lerp(Z[i], Z[j], t), tx = lerp(TX[i], TX[j], t), tz = lerp(TZ[i], TZ[j], t);
  o.lat = -(x - px) * tz + (z - pz) * tx; o.d = Math.hypot(x - px, z - pz); o.i = i; o.s = (al >= 0 ? i + t : i - t) * DS; o.y = lerp(Y[i], Y[j], t); o.tx = tx; o.tz = tz;
  return o;
}
const Q = { d: 0, lat: 0, i: 0, s: 0, y: 0 };
export function nearest(x, z, o = Q) {
  const a = Math.floor((x - RX0) / CS), b = Math.floor((z - RZ0) / CS);
  if (a < 0 || b < 0 || a >= GW || b >= GH || near_[b * GW + a] < 0) { o.d = 1e3; o.i = -1; return o; }
  return project(x, z, near_[b * GW + a], 6, o);
}

// ---------- сглаженная высота местности (по Шепарду) и расстояние
const SG = 40, SW = 131, SH = 111, shp = new Float32Array(SW * SH), sdd = new Float32Array(SW * SH);
for (let b = 0; b < SH; b++) for (let a = 0; a < SW; a++) {
  const x = RX0 + a * SG, z = RZ0 + b * SG; let w = 0, y = 0, m = 1e9;
  for (let i = 0; i < N; i += 16) { const d = (X[i] - x) ** 2 + (Z[i] - z) ** 2, q = 1 / (d + 8000) ** 2; w += q; y += q * Y[i]; if (d < m) m = d; }
  shp[b * SW + a] = y / w; sdd[b * SW + a] = Math.sqrt(m);
}
function bil(g, x, z) {
  const u = clamp((x - RX0) / SG, 0, SW - 1.001), v = clamp((z - RZ0) / SG, 0, SH - 1.001), a = Math.floor(u), b = Math.floor(v), fu = u - a, fv = v - b, k = b * SW + a;
  return lerp(lerp(g[k], g[k + 1], fu), lerp(g[k + SW], g[k + SW + 1], fu), fv);
}
export const roadDist = (x, z) => bil(sdd, x, z) + Math.max(0, RX0 - x, x - 2840, RZ0 - z, z - 640);

// ---------- береговая линия z = coast(x)
export const CX0 = -8000, CSTEP = 10, CN = 1800;
export const coastA = new Float32Array(CN);
{
  const t = new Float32Array(CN), mn = new Float32Array(CN).fill(-1e9);
  for (let i = 0; i < N; i++) if (Z[i] > -330 && X[i] > 150) { const k = Math.round((X[i] - CX0) / CSTEP); for (let j = -3; j <= 3; j++) mn[k + j] = Math.max(mn[k + j], Z[i]); }
  for (let k = 0; k < CN; k++) {
    const x = CX0 + k * CSTEP, wob = fbm(x / 420, 2.2, 4) * 190 + 60;
    if (mn[k] > -1e8) t[k] = Math.max(mn[k], -112) + 40 + noise(x / 75, 7) * 9; else t[k] = x < 300 ? 95 + wob * sstep(200, -200, x) : 40 + wob * sstep(2150, 2600, x) - 120 * sstep(2100, 2500, x);
  }
  for (let k = 0; k < CN; k++) { let s = 0, w = 0; for (let j = -8; j <= 8; j++) { const q = Math.exp(-(j * j) / 14); s += t[clamp(k + j, 0, CN - 1)] * q; w += q; } coastA[k] = s / w; }
  // набережная: море у самой стенки
  for (let i = 0; i < N; i++) { const s = i * DS; if (s > QUAY - 90) { const k = Math.round((X[i] - CX0) / CSTEP), q = sstep(QUAY - 60, QUAY, s); coastA[k] = lerp(coastA[k], Z[i] + HW + 9.5, q); } }
}
export function coast(x) { const u = clamp((x - CX0) / CSTEP, 0, CN - 1.001), i = Math.floor(u); return lerp(coastA[i], coastA[i + 1], u - i); }

export const ISLES = [[930, 1180, 190, 78], [1330, 1420, 120, 46], [2500, 1000, 330, 150], [-700, 1500, 260, 90], [300, 2300, 420, 160], [3900, 1700, 700, 320], [-2600, 1900, 500, 170]];
export function land(x, z, d) {
  const m = sstep(-650, -1900, z), e = sstep(1900, 2700, x) * sstep(-40, -500, z), w = sstep(-900, -2000, x) * sstep(200, -700, z);
  let h = bil(shp, x, z);
  const c = coast(x) - z;
  h += fbm(x / 270, z / 270, 4) * 62 * sstep(10, 140, d) * (0.55 + 0.6 * m);
  h += noise(x / 62, z / 62) * 4.5 * sstep(8, 60, d);
  h += (1 - sstep(-2530, -2410, z)) * sstep(-1500, -1150, x) * 52 * sstep(16, 165, d); // городок в чаше гор
  h += sstep(1400, 1500, x) * (1 - sstep(2020, 2160, x)) * 36 * sstep(14, 135, d) * sstep(30, 95, coast(x) - z); // порт карабкается на холм
  h += (ridge(x / 310 + 7, z / 310, 3) - 0.3) * 95 * m * (1 - e) * sstep(20, 170, d) * sstep(-2560, -2300, z);
  const big = Math.max(m, e * 0.7, w * 0.8);
  if (big > 0.01) { const r = ridge(x / 980 + 3.1, z / 980 - 1.7, 5); h += (r * r * 720 - 60) * big * sstep(60, 520, d); }
  h += (ridge(x / 520, z / 520, 3) - 0.35) * 85 * (1 - m) * sstep(170, 700, d) * sstep(40, 420, c);
  h += sstep(1300, 5200, -z) * ridge(x / 2300, z / 2300, 4) * 900 * sstep(500, 1600, d);
  if (c < 160) { // обрыв к морю
    const k = sstep(-7, 22, c + noise(x / 24, z / 24) * 4); h = lerp(Math.min(h, 4), Math.max(h, 2 + c * 0.05), sstep(-10, 60, c));
    h = lerp(-7 - Math.min(18, Math.max(0, -c) * 0.12), h, k);
  }
  if (c < -200) for (const q of ISLES) { const dx = (x - q[0]) / q[2], dz = (z - q[1]) / (q[2] * 0.62), r = dx * dx + dz * dz; if (r < 3) h = Math.max(h, -9 + (q[3] + 9) * Math.exp(-r * 1.7) * (0.8 + 0.5 * fbm(x / 120, z / 120, 3) + 0.25 * noise(x / 40, z / 40))); }
  const g = carve(x, z); if (g > 0) h -= g * GORGE_D * (0.92 + 0.12 * noise(x / 18, z / 18) * (1 - g));
  return h;
}
export function heightAt(x, z) {
  const q = nearest(x, z), d = q.i < 0 ? roadDist(x, z) : q.d;
  let h = land(x, z, d);
  if (q.i >= 0 && d < 46) {
    const s = q.s, port = sstep(ZS[5] - 60, ZS[5] + 20, s), mine = 1 - sstep(ZS[1] - 60, ZS[1], s), vil = sstep(VILLAGE[0] - 30, VILLAGE[0], s) * (1 - sstep(VILLAGE[1], VILLAGE[1] + 30, s));
    const coastal = sstep(ZS[4], ZS[4] + 60, s);
    let w = lerp(26, 13, coastal * (1 - port)); w = lerp(w, 30, Math.max(port, mine, vil));
    let t = sstep(HW + 2.4, HW + w, d);
    if (port > 0 && q.lat > 0 && s > QUAY - 70) { const cc = coast(x) - z; t = cc > 1 ? t * 0.3 * sstep(1, 6, cc) : 1; }
    const br = 1 - sstep(BR.half - 8, BR.half, Math.abs(s - BR.s)); t = Math.max(t, br);
    h = lerp(q.y - 0.26 * (1 - sstep(HW + 0.8, HW + 2.8, d)), h, t);
  }
  return h;
}
const _h = 1.2;
export function slopeAt(x, z) { const a = heightAt(x + _h, z) - heightAt(x - _h, z), b = heightAt(x, z + _h) - heightAt(x, z - _h); return Math.hypot(a, b) / (2 * _h); }
// точка у дороги: s — вдоль, lat>0 — справа
export function at(s, lat = 0) {
  const u = clamp(s / DS, 0, N - 1.001), i = Math.floor(u), t = u - i, tx = lerp(TX[i], TX[i + 1], t), tz = lerp(TZ[i], TZ[i + 1], t);
  return { x: lerp(X[i], X[i + 1], t) - tz * lat, z: lerp(Z[i], Z[i + 1], t) + tx * lat, y: lerp(Y[i], Y[i + 1], t), tx, tz, ry: Math.atan2(tx, tz) };
}

// ---------- поля-лоскуты
const PA = 0.42, ca = Math.cos(PA), sa = Math.sin(PA), pr = rng(4242);
export const PARC = new Uint8Array(64 * 64 * 4);
for (let i = 0; i < 4096; i++) { const r = pr(); const t = r < 0.36 ? 1 : r < 0.6 ? 2 : r < 0.72 ? 3 : r < 0.8 ? 4 : r < 0.88 ? 5 : 0; PARC[i * 4] = t * 30 + 5; PARC[i * 4 + 1] = pr() * 255; PARC[i * 4 + 2] = pr() * 255; PARC[i * 4 + 3] = 255; }
export function parcel(x, z, o = {}) {
  o.u = (x * ca + z * sa) / 74 + 0.16 * Math.sin(z / 95); o.v = (-x * sa + z * ca) / 47 + 0.14 * Math.sin(x / 120);
  const a = ((Math.floor(o.u) % 64) + 64) % 64, b = ((Math.floor(o.v) % 64) + 64) % 64; o.type = Math.floor(PARC[(b * 64 + a) * 4] / 30); o.fu = o.u - Math.floor(o.u); o.fv = o.v - Math.floor(o.v); o.rnd = PARC[(b * 64 + a) * 4 + 1] / 255; return o;
}
export function fieldness(x, z, d) {
  const a = sstep(-1090, -1000, z) * sstep(-150, -230, z + Math.max(0, x) * 0.2) * (1 - sstep(620, 900, Math.abs(x + 160))), b = sstep(140, 260, x) * sstep(-120, -170, z) * sstep(-820, -640, z) * (1 - sstep(1500, 1800, x));
  return Math.max(a, b * 0.9) * sstep(HW + 5, HW + 8, d);
}
// ---------- раскраска земли
const ZC = [['#75904d', '#929f5a'], ['#639548', '#8fae58'], ['#699f49', '#9cba5c'], ['#84a64c', '#b2bd62'], ['#86a350', '#b6b76a'], ['#7d9b4e', '#a8b062']].map((p) => p.map(col));
const PAVE = col('#c2ad8d'), MUD = col('#94806a'), MUD2 = col('#c4a983');
const ROCK = [col('#a3927f'), col('#b7a68e')], SCLIFF = [col('#cdbb9b'), col('#e2d2b0')], SAND = col('#ead7a6'), SOOT = col('#7a6a58'), DRY = col('#c9bd6c'), SEAB = col('#6fa79a'), HIGH = col('#8fa86a');
export function groundCol(x, z, h, sl, d, s, o) {
  const w = s >= 0 ? zoneW(s) : (z < -1500 ? [0, 1, 0, 0, 0, 0] : z < -1000 ? [0, 0.3, 0.7, 0, 0, 0] : z < -200 ? [0, 0, 0, 1, 0, 0] : [0, 0, 0, 0, 1, 0]);
  const n = clamp(fbm(x / 85, z / 85, 3) * 1.1 + 0.5, 0, 1); let r = 0, g = 0, b = 0;
  for (let i = 0; i < 6; i++) if (w[i] > 0.001) { const a = ZC[i][0], c = ZC[i][1]; r += w[i] * lerp(a[0], c[0], n); g += w[i] * lerp(a[1], c[1], n); b += w[i] * lerp(a[2], c[2], n); }
  const mix = (c, t) => { r = lerp(r, c[0], t); g = lerp(g, c[1], t); b = lerp(b, c[2], t); };
  mix(DRY, sstep(0.15, 0.5, noise(x / 38 + 9, z / 38)) * 0.32 * (1 - w[1] * 0.6));
  mix(HIGH, sstep(260, 420, h) * 0.5);
  mix(SOOT, w[0] * 0.42 * (1 - sstep(20, 130, d)) * (0.6 + 0.4 * noise(x / 13, z / 13)));
  mix(PAVE, w[5] * (1 - sstep(34, 80, d)) * 0.92); mix(MUD, w[0] * (1 - sstep(8, 24, d)) * 0.85); { const v = sstep(VILLAGE[0] - 6, VILLAGE[0] + 6, s) * (1 - sstep(VILLAGE[1] - 6, VILLAGE[1] + 6, s)); if (v > 0) mix(MUD2, v * (1 - sstep(7, 12, d)) * 0.8); }
  const sea = coast(x) - z, rk = sea < 90 ? SCLIFF : ROCK, k = sstep(sea < 90 ? 0.75 : 0.72, sea < 90 ? 1.15 : 1.15, sl + noise(x / 9, z / 9) * 0.16); const rn = clamp(noise(x / 21, h / 5) * 0.7 + 0.5, 0, 1);
  if (k > 0) mix([lerp(rk[0][0], rk[1][0], rn), lerp(rk[0][1], rk[1][1], rn), lerp(rk[0][2], rk[1][2], rn)], k);
  if (h < 3.2 && sea < 120) mix(SAND, sstep(3.2, 1.4, h)); if (h < -0.6) mix(SEAB, sstep(-0.6, -5, h));
  if (h > 470) mix([0.93, 0.95, 1], sstep(470, 620, h + noise(x / 60, z / 60) * 90) * (1 - sstep(1.3, 2.2, sl)));
  o[0] = r; o[1] = g; o[2] = b; o[3] = k; return o;
}

// ---------- занятые места (дома, мельницы)
const occ = new Set(); const ok = (x, z) => `${Math.round(x / 4)},${Math.round(z / 4)}`;
export const SM = []; // мелкие предметы на обочине: фонари, лотки, мачты
export const nearSM = (x, z, r) => SM.some((u) => (u[0] - x) ** 2 + (u[1] - z) ** 2 < (u[2] + r) ** 2);
export const FUN = []; // где стоят снеговики, санки и олени: для проверочных снимков
export const WORK = []; // работники: у лотков, сетей и кранов [x, z, поворот, типаж]
export function occupy(x, z, r) { if (r <= 2.6) SM.push([x, z, r]); for (let a = -r; a <= r; a += 3) for (let b = -r; b <= r; b += 3) if (a * a + b * b <= r * r) occ.add(ok(x + a, z + b)); }
// стволы деревьев: чтобы олени не вставали в дерево
const trunks = new Set(); export const plant = (x, z) => trunks.add(ok(x, z)); export const noTrunk = (x, z) => { for (let a = -4; a <= 4; a += 4) for (let b = -4; b <= 4; b += 4) if (trunks.has(ok(x + a, z + b))) return false; return true; };
export const isFree = (x, z) => !occ.has(ok(x, z));
export const freeR = (x, z, r) => { for (let a = -r; a <= r; a += 3) for (let b = -r; b <= r; b += 3) if (a * a + b * b <= r * r + 1 && occ.has(ok(x + a, z + b))) return false; return true; };
// дальность, на которую объект помещается, не задевая ни одну ветку дороги
export const clearOf = (x, z, r) => { const q = nearest(x, z, {}); return q.i < 0 || q.d > HW + r; };
// боковые пределы: где стена или парапет — жёсткие
export const LIM = { L: new Float32Array(N).fill(HW + 9.5), R: new Float32Array(N).fill(HW + 9.5) };
export function wall(side, s0, s1, lim) { const A = side > 0 ? LIM.R : LIM.L; for (let i = Math.max(0, Math.floor(s0 / DS)); i <= Math.min(N - 1, Math.ceil(s1 / DS)); i++) A[i] = Math.min(A[i], lim); }
