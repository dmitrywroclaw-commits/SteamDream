// Общие помощники: числа, шум, сборщик геометрии с раскраской по вершинам
import * as THREE from 'three';

export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const TAU = Math.PI * 2;

export function rng(seed) {
  let a = seed >>> 0;
  const f = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.r = (a, b) => a + (b - a) * f();
  f.i = (n) => Math.floor(f() * n);
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  f.sign = () => (f() < 0.5 ? -1 : 1);
  return f;
}

// --- градиентный шум -1..1
const PERM = new Uint8Array(512), GX = new Float32Array(256), GZ = new Float32Array(256);
{
  const r = rng(77);
  const p = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = r.i(i + 1); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) PERM[i] = p[i & 255];
  for (let i = 0; i < 256; i++) { const a = (i / 256) * TAU; GX[i] = Math.cos(a); GZ[i] = Math.sin(a); }
}
export function noise(x, z, per = 256) {
  const xf = Math.floor(x), zf = Math.floor(z);
  const fx = x - xf, fz = z - zf;
  const m = (v) => ((v % per) + per) % per & 255;
  const x0 = m(xf), x1 = m(xf + 1), z0 = m(zf), z1 = m(zf + 1);
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
  const a = PERM[PERM[x0] + z0], b = PERM[PERM[x1] + z0], c = PERM[PERM[x0] + z1], d = PERM[PERM[x1] + z1];
  const n0 = GX[a] * fx + GZ[a] * fz, n1 = GX[b] * (fx - 1) + GZ[b] * fz;
  const n2 = GX[c] * fx + GZ[c] * (fz - 1), n3 = GX[d] * (fx - 1) + GZ[d] * (fz - 1);
  return 1.5 * (n0 + u * (n1 - n0) + v * (n2 + u * (n3 - n2) - (n0 + u * (n1 - n0))));
}
export function fbm(x, z, o = 4) {
  let s = 0, a = 0.5;
  for (let i = 0; i < o; i++) { s += a * noise(x, z); x = x * 2.03 + 17.1; z = z * 2.03 - 9.7; a *= 0.5; }
  return s;
}
export function ridge(x, z, o = 4) {
  let s = 0, a = 0.5, w = 1;
  for (let i = 0; i < o; i++) {
    let n = 1 - Math.abs(noise(x, z)); n *= n; s += a * n * w; w = clamp(n * 1.6, 0, 1);
    x = x * 2.07 + 31.7; z = z * 2.07 + 11.3; a *= 0.5;
  }
  return s;
}

// --- цвет
const ccache = new Map();
export function col(c) {
  if (Array.isArray(c)) return c;
  let v = ccache.get(c);
  if (!v) { const k = new THREE.Color(c); v = [k.r, k.g, k.b]; ccache.set(c, v); }
  return v;
}
export const mixc = (a, b, t) => { a = col(a); b = col(b); return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; };
export const mulc = (a, k) => { a = col(a); return [a[0] * k, a[1] * k, a[2] * k]; };

// --- виды поверхностей (понимает шейдер)
export const K = { MATTE: 0, METAL: 1, TILES: 2, STONE: 3, WINDOW: 4, PLANK: 5, THATCH: 6, BRICK: 7, CLOTH: 8, GLOW: 9, GLASS: 10, LEAF: 11, LEATHER: 12 };

const gcache = new Map();
const cached = (key, f) => { let g = gcache.get(key); if (!g) { g = f(); gcache.set(key, g); } return g; };
const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
const _m = new THREE.Matrix4(), _l = new THREE.Matrix4(), _nm = new THREE.Matrix3();

export class Geo {
  constructor() { this.P = []; this.N = []; this.C = []; this.K = []; this.U = []; this.I = []; this.m = new THREE.Matrix4(); this.st = []; }
  save() { this.st.push(this.m.clone()); return this; }
  restore() { this.m.copy(this.st.pop()); return this; }
  at(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) {
    _e.set(rx, ry, rz, 'YXZ'); _q.setFromEuler(_e);
    if (Array.isArray(s)) _s.set(s[0], s[1], s[2]); else _s.set(s, s, s);
    _l.compose(_p.set(x, y, z), _q, _s); this.m.multiply(_l); return this;
  }
  add(g, c, kind = 0, par = 0, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) {
    _e.set(rx, ry, rz, 'YXZ'); _q.setFromEuler(_e);
    if (Array.isArray(s)) _s.set(s[0], s[1], s[2]); else _s.set(s, s, s);
    _l.compose(_p.set(x, y, z), _q, _s); _m.multiplyMatrices(this.m, _l); _nm.getNormalMatrix(_m);
    const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, off = this.P.length / 3;
    const k = col(c);
    for (let i = 0; i < p.count; i++) {
      _v.fromBufferAttribute(p, i).applyMatrix4(_m); _n.fromBufferAttribute(n, i).applyMatrix3(_nm).normalize();
      this.P.push(_v.x, _v.y, _v.z); this.N.push(_n.x, _n.y, _n.z); this.C.push(k[0], k[1], k[2]); this.K.push(kind, par);
      if (u) this.U.push(u.getX(i), u.getY(i)); else this.U.push(0, 0);
    }
    if (g.index) { const a = g.index.array; for (let i = 0; i < a.length; i++) this.I.push(a[i] + off); }
    else for (let i = 0; i < p.count; i++) this.I.push(i + off);
    return this;
  }
  box(w, h, d, x, y, z, c, kind = 0, rx = 0, ry = 0, rz = 0, par = 0) {
    return this.add(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), c, kind, par, x, y, z, rx, ry, rz, [w, h, d]);
  }
  cyl(rt, rb, h, x, y, z, c, kind = 0, rx = 0, ry = 0, rz = 0, seg = 14, par = 0, open = false) {
    const k = rb > 0 ? rt / rb : 1e3;
    if (rb <= 0) return this.add(cached(`cn${seg}`, () => new THREE.CylinderGeometry(1, 0.0001, 1, seg)), c, kind, par, x, y, z, rx, ry, rz, [rt, h, rt]);
    return this.add(cached(`cy${k.toFixed(3)}_${seg}_${open}`, () => new THREE.CylinderGeometry(k, 1, 1, seg, 1, open)), c, kind, par, x, y, z, rx, ry, rz, [rb, h, rb]);
  }
  sph(r, x, y, z, c, kind = 0, sx = 1, sy = 1, sz = 1, ws = 14, hs = 10, par = 0, rx = 0, ry = 0, rz = 0) {
    return this.add(cached(`sp${ws}_${hs}`, () => new THREE.SphereGeometry(1, ws, hs)), c, kind, par, x, y, z, rx, ry, rz, [r * sx, r * sy, r * sz]);
  }
  dome(r, x, y, z, c, kind = 0, sy = 1, ws = 16, rx = 0, ry = 0, rz = 0) {
    return this.add(cached(`dm${ws}`, () => new THREE.SphereGeometry(1, ws, 7, 0, TAU, 0, Math.PI / 2)), c, kind, 0, x, y, z, rx, ry, rz, [r, r * sy, r]);
  }
  tor(R, r, x, y, z, c, kind = 0, rx = 0, ry = 0, rz = 0, seg = 24, tub = 7, arc = TAU) {
    const k = r / R;
    return this.add(cached(`to${k.toFixed(4)}_${seg}_${tub}_${arc.toFixed(3)}`, () => new THREE.TorusGeometry(1, k, tub, seg, arc)), c, kind, 0, x, y, z, rx, ry, rz, R);
  }
  lathe(pts, x, y, z, c, kind = 0, rx = 0, ry = 0, rz = 0, seg = 18) {
    return this.add(new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), seg), c, kind, 0, x, y, z, rx, ry, rz);
  }
  tube(pts, r, c, kind = 0, seg = 24, rad = 7) {
    const cv = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])), false, 'centripetal');
    return this.add(new THREE.TubeGeometry(cv, seg, r, rad), c, kind);
  }
  // сужающаяся изогнутая прядь или рукав: r0 у начала, r1 у конца, bulge — утолщение в середине, flat — сплющивание
  taper(pts, r0, r1, c, kind = 0, seg = 8, rad = 7, bulge = 0, flat = 1, par = 0) {
    const cv = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])), false, 'centripetal'), F = cv.computeFrenetFrames(seg, false), P = [], N = [], U = [], I = [];
    for (let i = 0; i <= seg; i++) { const t = i / seg, p = cv.getPointAt(t), r = lerp(r0, r1, t) + bulge * Math.sin(t * Math.PI); for (let k = 0; k <= rad; k++) { const a = (k / rad) * TAU, x = Math.cos(a), y = Math.sin(a) * flat, n = F.normals[i], b = F.binormals[i]; P.push(p.x + (n.x * x + b.x * y) * r, p.y + (n.y * x + b.y * y) * r, p.z + (n.z * x + b.z * y) * r); const y2 = Math.sin(a) / flat, l = Math.hypot(x, y2); N.push((n.x * x + b.x * y2) / l, (n.y * x + b.y * y2) / l, (n.z * x + b.z * y2) / l); U.push(k / rad, t); } }
    for (let i = 0; i < seg; i++) for (let k = 0; k < rad; k++) { const a = i * (rad + 1) + k, b = a + rad + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
    for (const e of [0, seg]) { const p = cv.getPointAt(e / seg), t = F.tangents[e], s = e ? 1 : -1, o = P.length / 3, q = e * (rad + 1); P.push(p.x + t.x * s * (e ? r1 : r0) * 0.5, p.y + t.y * s * (e ? r1 : r0) * 0.5, p.z + t.z * s * (e ? r1 : r0) * 0.5); N.push(t.x * s, t.y * s, t.z * s); U.push(0, e / seg); for (let k = 0; k < rad; k++) e ? I.push(q + k, q + k + 1, o) : I.push(q + k + 1, q + k, o); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return this.add(g, c, kind, par);
  }
  // стержень между двумя точками
  rod(a, b, r, c, kind = 0, seg = 8, r2 = r) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length();
    const g = cached(`cy${(r2 / r).toFixed(3)}_${seg}_false`, () => new THREE.CylinderGeometry(r2 / r, 1, 1, seg, 1, false));
    this.save();
    _q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    _l.compose(_p.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), _q, _s.set(1, 1, 1)); this.m.multiply(_l);
    this.add(g, c, kind, 0, 0, 0, 0, 0, 0, 0, [r, L, r]);
    return this.restore();
  }
  // плоские многоугольники: нормаль по обходу против часовой стрелки
  poly(pts, c, kind = 0, par = 0, uv = null) {
    const off = this.P.length / 3, k = col(c), q = pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]).applyMatrix4(this.m));
    const n = new THREE.Vector3().subVectors(q[1], q[0]).cross(new THREE.Vector3().subVectors(q[2], q[0]));
    if (n.lengthSq() < 1e-12 && q[3]) n.subVectors(q[2], q[0]).cross(new THREE.Vector3().subVectors(q[3], q[0]));
    n.normalize();
    q.forEach((p, i) => {
      this.P.push(p.x, p.y, p.z); this.N.push(n.x, n.y, n.z); this.C.push(k[0], k[1], k[2]); this.K.push(kind, par);
      const u = uv ? uv[i] : [[0, 0], [1, 0], [1, 1], [0, 1]][i] || [0, 0]; this.U.push(u[0], u[1]);
    });
    for (let i = 1; i < pts.length - 1; i++) this.I.push(off, off + i, off + i + 1);
    return this;
  }
  gear(r, w, teeth, c, x, y, z, rx = 0, ry = 0, rz = 0, holes = 5, kind = 1) {
    const g = cached(`g${r}_${w}_${teeth}_${holes}`, () => {
      const s = new THREE.Shape(), t = (r * TAU) / teeth / 2, d = Math.min(t * 1.1, r * 0.16);
      for (let i = 0; i < teeth; i++) {
        const a = (i / teeth) * TAU, b = TAU / teeth;
        const pt = (rr, aa) => [Math.cos(aa) * rr, Math.sin(aa) * rr];
        const q = [pt(r - d, a), pt(r - d, a + b * 0.45), pt(r, a + b * 0.57), pt(r, a + b * 0.88)];
        q.forEach((p, j) => (i === 0 && j === 0 ? s.moveTo(p[0], p[1]) : s.lineTo(p[0], p[1])));
      }
      s.closePath();
      if (holes) for (let i = 0; i < holes; i++) {
        const a = (i / holes) * TAU, h = new THREE.Path(), rr = r * 0.5, hr = Math.min(r * 0.2, (rr * Math.sin(Math.PI / holes)) * 0.78);
        h.absarc(Math.cos(a) * rr, Math.sin(a) * rr, hr, 0, TAU, true); s.holes.push(h);
      }
      const e = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false, curveSegments: 6 }); e.translate(0, 0, -w / 2);
      return e;
    });
    this.add(g, c, kind, 0, x, y, z, rx, ry, rz);
    this.save().at(x, y, z, rx, ry, rz).cyl(r * 0.2, r * 0.2, w * 1.7, 0, 0, 0, c, kind, Math.PI / 2, 0, 0, 10).restore();
    return this;
  }
  // лёгкая «рукотворная» кривизна всех вершин
  wobble(amp, f = 0.35) {
    for (let i = 0; i < this.P.length; i += 3) {
      const x = this.P[i], y = this.P[i + 1], z = this.P[i + 2];
      this.P[i] += noise(y * f + z * 0.13, z * f + 5) * amp; this.P[i + 2] += noise(x * f + 9, y * f - z * 0.11) * amp; this.P[i + 1] += noise(x * f, z * f + 31) * amp * 0.7;
    }
    return this;
  }
  get empty() { return !this.I.length; }
  build(outline = false) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3));
    g.setAttribute('aK', new THREE.Float32BufferAttribute(this.K, 2));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.U, 2));
    g.setIndex(this.I);
    if (outline) smoothNormals(g);
    g.computeBoundingSphere();
    return g;
  }
}
// усреднённые нормали для контура «вывернутой оболочкой»
export function smoothNormals(g) {
  const p = g.attributes.position, n = g.attributes.normal, m = new Map(), keys = new Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const k = `${Math.round(p.getX(i) * 500)},${Math.round(p.getY(i) * 500)},${Math.round(p.getZ(i) * 500)}`; keys[i] = k;
    let a = m.get(k); if (!a) m.set(k, (a = [0, 0, 0])); a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i);
  }
  const o = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const a = m.get(keys[i]), l = Math.hypot(a[0], a[1], a[2]) || 1; o[i * 3] = a[0] / l; o[i * 3 + 1] = a[1] / l; o[i * 3 + 2] = a[2] / l;
  }
  g.setAttribute('aON', new THREE.BufferAttribute(o, 3));
}
export const tick = () => new Promise((r) => setTimeout(r, 0));
