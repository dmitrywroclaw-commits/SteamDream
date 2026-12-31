// Рисованный свет и все материалы игры
import * as THREE from 'three';
import { noise, rng, TAU, clamp } from './util.js';
import { PARC, coastA, CX0, CSTEP, CN } from './track.js';

// ---------- текстуры
function dataTex(n, f, mip = true) {
  const d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const o = f(x / n, y / n); for (let k = 0; k < 4; k++) d[(y * n + x) * 4 + k] = clamp(o[k] * 255, 0, 255); }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.NearestFilter; t.magFilter = mip ? THREE.LinearFilter : THREE.NearestFilter; t.generateMipmaps = mip; t.anisotropy = 4; t.needsUpdate = true; return t;
}
const tn = (u, v, f, oct, off = 0) => { let s = 0, a = 0.5; for (let i = 0; i < oct; i++) { s += a * noise(u * f + off, v * f, f); f *= 2; a *= 0.5; } return s; };
export const noiseTex = dataTex(256, (u, v) => [
  0.5 + tn(u, v, 4, 5) * 0.95, 0.5 + tn(u, v, 16, 3, 0) * 0.95,
  0.5 + (noise(u * 6, v * 64, 64) * 0.55 + noise(u * 12, v * 128, 128) * 0.4), 0.5 + noise(u * 64, v * 64, 64) * 0.8,
]);
const parcTex = new THREE.DataTexture(PARC, 64, 64); parcTex.wrapS = parcTex.wrapT = THREE.RepeatWrapping; parcTex.needsUpdate = true;
const coastTex = (() => { const n = 1024, d = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const x = -3000 + (i / (n - 1)) * 7000, u = clamp((x - CX0) / CSTEP, 0, CN - 1.01), k = Math.floor(u); d[i * 4] = coastA[k] + (coastA[k + 1] - coastA[k]) * (u - k); } const t = new THREE.DataTexture(d, n, 1, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; })();

function canvasTex(w, h, draw, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
// гроздь листьев: R — яркость листа, A — форма
export const leafTex = canvasTex(256, 256, (g, w) => {
  const r = rng(5); g.translate(w / 2, w / 2);
  for (let i = 0; i < 120; i++) {
    const a = r() * TAU, d = Math.sqrt(r()) * w * 0.385, s = w * r.r(0.045, 0.085), v = Math.round(r.r(120, 255));
    g.save(); g.translate(Math.cos(a) * d, Math.sin(a) * d); g.rotate(a + r.r(-0.9, 0.9)); g.fillStyle = `rgb(${v},${v},${v})`;
    g.beginPath(); g.moveTo(-s, 0); g.quadraticCurveTo(0, -s * 0.8, s * 1.15, 0); g.quadraticCurveTo(0, s * 0.8, -s, 0); g.fill(); g.restore();
  }
}, false);
export const wheatTex = canvasTex(512, 256, (g, w, h) => {
  const r = rng(8);
  for (let i = 0; i < 74; i++) {
    const x = r.r(12, w - 12), top = r.r(14, 78), b = r.r(-22, 22), l = r.r(0.72, 1.08);
    g.strokeStyle = `rgb(${178 * l},${132 * l},${58 * l})`; g.lineWidth = r.r(3, 5); g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x, h * 0.5, x + b, top + 26); g.stroke();
    g.save(); g.translate(x + b, top + 28); g.rotate(b * 0.018);
    for (let k = 0; k < 6; k++) for (const sd of [-1, 1]) { g.fillStyle = `rgb(${Math.min(255, 232 * l)},${176 * l},${84 * l})`; g.beginPath(); g.ellipse(sd * 4.2, -k * 7.6, 3.8, 7, sd * 0.4, 0, TAU); g.fill(); }
    g.strokeStyle = `rgb(${236 * l},${192 * l},${112 * l})`; g.lineWidth = 1.4; for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(0, -40); g.lineTo(k * 6, -66); g.stroke(); }
    g.restore();
  }
});

// ---------- общие величины (меняются по ходу дня)
export const U = {
  uSunDir: { value: new THREE.Vector3(0.4, 0.6, 0.2).normalize() }, uSunCol: { value: new THREE.Color(1, 1, 1) }, uAmbSky: { value: new THREE.Color(0.5, 0.6, 0.8) }, uAmbGnd: { value: new THREE.Color(0.4, 0.4, 0.3) },
  uFogCol: { value: new THREE.Color(0.7, 0.8, 0.9) }, uFogSun: { value: new THREE.Color(1, 0.9, 0.7) }, uFogD: { value: 1 / 2200 }, uTime: { value: 0 }, uLamp: { value: 0 },
  uNoise: { value: noiseTex }, uShadowMap: { value: noiseTex }, uShadowMat: { value: new THREE.Matrix4() }, uShadowOn: { value: 0 }, uShadowPx: { value: 1 / 2048 },
  uZen: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uCloudLit: { value: new THREE.Color() }, uCloudSh: { value: new THREE.Color() }, uFocus: { value: new THREE.Vector3() }, uGust: { value: 0 }, uCheer: { value: 0 }, uNight: { value: 0 }, uTree: { value: 0 },
};
const COMMON = /* glsl */`
uniform vec3 uSunDir,uSunCol,uAmbSky,uAmbGnd,uFogCol,uFogSun,uFocus; uniform float uNight,uTree,uGust,uCheer,uFogD,uTime,uLamp,uShadowOn,uShadowPx;
uniform sampler2D uNoise,uShadowMap; uniform mat4 uShadowMat;
#define PI 3.14159265
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec4 nz(vec2 p){return texture2D(uNoise,p);}
// снег: мягкие сугробы, заструги от ветра, редкие искры вблизи
vec3 snowCol(vec2 p){float a=nz(p/47.).r,b=nz(p/11.).g,s=nz(vec2(p.x*.9+p.y*.4,p.y*.9-p.x*.4)/vec2(31.,7.)).b;vec3 c=mix(vec3(.80,.87,.97),vec3(.95,.95,.95),smoothstep(.36,.62,a*.6+b*.4));c*=1.-smoothstep(.56,.70,s)*.07;return c*(.97+.06*b);}
float snowTop(vec3 wp,float ny,float lo,float hi){return smoothstep(lo,hi,ny+(nz(wp.xz/4.7+wp.y*.13).g-.5)*.42+(nz(wp.xz/1.3).g-.5)*.16);}
float spark(vec3 wp,float D){vec2 q=wp.xz*9.;vec2 c=floor(q);float h=h12(c);vec2 f=fract(q)-.5;return step(.982,h)*smoothstep(.32,.05,length(f))*(.5+.5*sin(uTime*3.+h*400.+D*.7))*(1.-smoothstep(14.,46.,D));}`;
const LIGHT = /* glsl */`
#include <packing>
float smp(vec2 uv,float z){return step(z,unpackRGBAToDepth(texture2D(uShadowMap,uv)));}
float shadowAt(vec3 wp,vec3 N){
  if(uShadowOn<.5)return 1.;
  vec4 c=uShadowMat*vec4(wp+N*.09,1.);vec3 q=c.xyz/c.w;
  vec2 e=abs(q.xy-.5);float m=max(e.x,e.y);if(m>.495||q.z>1.)return 1.;
  float z=q.z-.0007;vec2 j=(nz(wp.xz*.12+wp.y*.07).rg-.5)*uShadowPx*3.;vec2 t=(q.xy+j)/uShadowPx-.5;vec2 b=floor(t),f=t-b;b=(b+.5)*uShadowPx;float P=uShadowPx;
  float a0=smp(b+vec2(-P,-P),z),a1=smp(b+vec2(0.,-P),z),a2=smp(b+vec2(P,-P),z),a3=smp(b+vec2(2.*P,-P),z),b0=smp(b+vec2(-P,0.),z),b1=smp(b,z),b2=smp(b+vec2(P,0.),z),b3=smp(b+vec2(2.*P,0.),z),c0=smp(b+vec2(-P,P),z),c1=smp(b+vec2(0.,P),z),c2=smp(b+vec2(P,P),z),c3=smp(b+vec2(2.*P,P),z),d0=smp(b+vec2(-P,2.*P),z),d1=smp(b+vec2(0.,2.*P),z),d2=smp(b+vec2(P,2.*P),z),d3=smp(b+vec2(2.*P,2.*P),z);
  vec4 r=vec4(mix(a0,a3,f.x)+a1+a2,mix(b0,b3,f.x)+b1+b2,mix(c0,c3,f.x)+c1+c2,mix(d0,d3,f.x)+d1+d2);float s=(mix(r.x,r.w,f.y)+r.y+r.z)/9.;s=smoothstep(.18,.82,s);
  return mix(s,1.,smoothstep(.43,.49,m));
}
float cloudShade(vec3 wp){float n=nz(wp.xz/1450.+vec2(uTime*.0016,uTime*.0007)).r*.7+nz(wp.zx/520.+uTime*.0011).r*.3;return mix(.5,1.,smoothstep(.40,.52,n));}
vec3 paintLight(vec3 alb,vec3 N,float sh,float wob){
  float n=dot(N,uSunDir)+wob;float l=(smoothstep(-.06,.16,n)*.76+smoothstep(.36,.72,n)*.24)*sh;
  vec3 amb=mix(uAmbGnd,uAmbSky,N.y*.5+.5);vec3 s=alb*amb;s=mix(vec3(dot(s,vec3(.3,.55,.15))),s,1.18);
  return s+alb*uSunCol*l;
}
vec3 fogIt(vec3 c,vec3 wp){
  vec3 d=wp-cameraPosition;float L=length(d);float f=1.-exp(-pow(L*uFogD,1.2));f*=mix(1.,.62,clamp(d.y/700.,0.,1.));
  vec3 fc=mix(uFogCol,uFogSun,pow(max(dot(d/L,uSunDir),0.),3.)*.75);return mix(c,fc,f*.97);
}
float paintMask(vec3 wp){return mix(.3,1.,smoothstep(6.,70.,length(wp-cameraPosition)));}`;
export const GRASS = /* glsl */`
vec3 grassTone(vec3 c,vec2 p){
  float a=nz(p/71.).r,b=nz(p/17.).g,s=nz(vec2(p.x+p.y*.35,p.y-p.x*.2)/vec2(23.,31.)).b;
  c*=1.+(a-.5)*.62; c=mix(c,c*vec3(1.26,1.12,.78),smoothstep(.5,.75,b)*.55); c=mix(c,c*vec3(.66,.82,.84),smoothstep(.54,.3,s)*.5);
  return c;}`;

const all = [];
function mat(o) {
  const m = new THREE.ShaderMaterial({ uniforms: { ...U, ...(o.uniforms || {}) }, vertexShader: COMMON + o.vs, fragmentShader: COMMON + LIGHT + (o.fs || ''), side: o.side ?? THREE.FrontSide, transparent: !!o.transparent, depthWrite: o.depthWrite ?? true, vertexColors: !!o.vc, defines: o.defines || {} });
  if (o.polygonOffset) { m.polygonOffset = true; m.polygonOffsetFactor = o.polygonOffset; m.polygonOffsetUnits = o.polygonOffset; }
  all.push(m); return m;
}
function depthMat(vs, uniforms = {}, frag = '', side = THREE.DoubleSide) {
  return new THREE.ShaderMaterial({ uniforms: { ...U, ...uniforms }, vertexShader: COMMON + vs, fragmentShader: `#include <packing>\nvarying vec2 vUv;varying float vLeaf;${uniforms.map ? 'uniform sampler2D map;' : ''}void main(){${frag} gl_FragColor=packDepthToRGBA(gl_FragCoord.z);}`, side });
}
const INST = `
#ifdef USE_INSTANCING
 mat4 im=instanceMatrix;
#else
 mat4 im=mat4(1.);
#endif
`;

// ---------- мир: дома, скалы, утварь
const worldVS = /* glsl */`
attribute vec2 aK; varying vec3 vW,vN,vC,vP,vPN; varying vec2 vU,vK; varying float vI;
void main(){${INST}
 vec3 p=position;vC=color;vI=0.;
 #ifdef USE_INSTANCING_COLOR
  if(aK.y>.5&&aK.x<.5||aK.x>7.5&&aK.x<8.5&&aK.y<.0) vC*=instanceColor;
 #endif
 #ifdef USE_INSTANCING
  vI=fract(im[3][0]*.37+im[3][2]*.73);
 #endif
 vec4 w=modelMatrix*im*vec4(p,1.);
 if(aK.x>7.5&&aK.x<8.5){float t=uTime*(2.6+uGust*0.)+w.x*.7+w.z*.6;float a=abs(aK.y)*(1.+uGust*1.5);w.x+=sin(t+w.y*1.9)*.07*a;w.z+=cos(t*.9+w.y*2.3)*.09*a;w.y+=sin(t*1.3+w.x)*.035*a;}
 vW=w.xyz;vP=position;vPN=normal;vN=normalize(mat3(modelMatrix)*mat3(im)*normal);vU=uv;vK=aK;
 gl_Position=projectionMatrix*viewMatrix*w;
}`;
const worldFS = /* glsl */`
varying vec3 vW,vN,vC,vP,vPN; varying vec2 vU,vK; varying float vI;
void main(){
 vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N; vec3 alb=vC;float k=floor(vK.x+.5);
 vec3 pn=normalize(vPN);float hl=length(pn.xz);vec3 T=hl>.08?normalize(vec3(pn.z,0.,-pn.x)):vec3(1.,0.,0.);
 float u=dot(vP,T),v=hl>.08?vP.y/max(hl,.35):vP.z;float D=length(vW-cameraPosition);float fd=1.-smoothstep(45.,150.,D);
 vec3 glow=vec3(0.);float gl=0.;
 vec4 n1=nz(vec2(u,v)/9.+vI),n2=nz(vec2(u,v)/2.3+vI);
 alb*=1.+(n1.r-.5)*.5+(n2.g-.5)*.16;
 if(k==2.){float r=floor(v/.34),f=fract(v/.34);float uu=u/.3+mod(r,2.)*.5;float id=h12(vec2(floor(uu),r));float e=abs(fract(uu)-.5)*2.;
   float edge=smoothstep(.0,.42,f+ (e*e)*.18-.05);alb*=mix(1.,mix(.58,1.08,edge)*(1.+(id-.5)*.5),fd*.85+.15*step(D,400.));alb=mix(alb,alb*vec3(1.16,1.02,.82),step(.82,id)*fd);
   alb=mix(alb,vec3(.2,.27,.1),smoothstep(.62,.78,n1.g)*.35);}
 else if(k==3.){float r=floor(v/.42);float uu=u/.68+h12(vec2(r,7.))*3.;float id=h12(vec2(floor(uu),r));vec2 f=vec2(fract(uu),fract(v/.42));
   float w=.07+n2.g*.07;float e=smoothstep(0.,w,f.x)*smoothstep(1.,1.-w,f.x)*smoothstep(0.,w*1.5,f.y)*smoothstep(1.,1.-w*1.5,f.y);
   alb*=mix(1.,mix(.6,1.05,e)*(1.+(id-.5)*.42),fd);}
 else if(k==7.){float r=floor(v/.2);float uu=u/.46+mod(r,2.)*.5;float id=h12(vec2(floor(uu),r));vec2 f=vec2(fract(uu),fract(v/.2));
   float e=smoothstep(0.,.09,f.x)*smoothstep(0.,.2,f.y);alb*=mix(1.,mix(1.16,1.,e)*(1.+(id-.5)*.46),fd);}
 else if(k==5.){float uu=u/.27;float id=h12(vec2(floor(uu),3.));float f=fract(uu);alb*=mix(1.,(1.+(id-.5)*.34)*mix(.66,1.,smoothstep(0.,.1,f)),fd);alb*=1.+(nz(vec2(v/6.,u/1.1)).b-.5)*.3;}
 else if(k==6.){float s=nz(vec2(v/5.,u/1.3)).b;alb*=.78+s*.46;float r=fract(v/.62+n2.g*.35);alb*=mix(.74,1.06,smoothstep(0.,.35,r));}
 else if(k==4.){vec2 q=vU;vec2 b=abs(q-.5)*2.;vec2 m=abs(fract(q*vec2(2.,3.)+.5)-.5);float fr=max(step(.86,b.x),step(.9,b.y));fr=max(fr,max(step(m.x,.05),step(m.y,.055))*(1.-smoothstep(70.,130.,D)*.6));
   float id=h12(floor(vW.xz*.8)+floor(vW.y*.5)+vK.y);vec3 g=mix(vec3(.05,.1,.15),vec3(.32,.5,.62),smoothstep(.2,.95,q.y+(q.x-.5)*.5+n2.g*.35-.1)*(.4+.6*id));
   float on=step(id,.25+.55*uLamp)*uLamp;gl=(1.-fr)*on;glow=vec3(1.5,.86,.34)*(.7+.5*q.y)*gl*1.15;alb=mix(g,alb,fr);}
 else if(k==9.){float tw=vK.y>.5?.62+.5*sin(uTime*(2.2+fract(vK.y*7.3)*2.)+vW.x*2.7+vW.z*3.1+vW.y):1.;glow=vC*mix(.62,2.0,min(uLamp,1.2))*tw;alb=vC;gl=1.;}
 else if(k==11.){float s=nz(vP.xz*.9+vP.y*.7).a;alb*=.62+s*.85;}
 if(k<8.&&k!=4.&&vK.y>-.5||k==11.){float th=k==2.||k==6.?snowTop(vW,N.y,.30,.46):snowTop(vW,N.y,.62,.80);alb=mix(alb,snowCol(vW.xz)*.985,th);if(th>.5&&k==1.)k=0.;}
 float sh=shadowAt(vW,N)*cloudShade(vW);
 vec3 c=paintLight(alb,N,sh,(n2.g-.5)*.3);
 if(k==1.){vec3 V=normalize(cameraPosition-vW);vec3 R=reflect(-V,N);float s=smoothstep(.5,.62,dot(R,uSunDir))*sh;c=mix(c,vC*1.7+.12,s*.75);c+=vC*smoothstep(.2,.9,R.y)*.18;}
 if(k==8.)c+=alb*uSunCol*max(0.,-dot(N,uSunDir))*.42*sh;
 c=mix(c,c*.35,gl*.6)+glow;
 gl_FragColor=vec4(fogIt(c,vW),paintMask(vW));
}`;
export const worldMat = mat({ vs: worldVS, fs: worldFS, vc: true, side: THREE.DoubleSide });

// ---------- герои и машины: чистая заливка, контур, блики металла
export const celMat = mat({ vc: true, side: THREE.DoubleSide, vs: /* glsl */`
attribute vec2 aK;varying vec3 vW,vN,vC;varying vec2 vK,vU;
void main(){${INST} vC=color;vec4 w=modelMatrix*im*vec4(position,1.);
 if(aK.x>7.5&&aK.x<8.5){float a=aK.y;float t=uTime*13.;w.y+=sin(t+position.z*7.)*.05*a;w.x+=cos(t*.8+position.z*6.)*.05*a;}
 vW=w.xyz;vN=normalize(mat3(modelMatrix)*mat3(im)*normal);vK=aK;vU=uv;gl_Position=projectionMatrix*viewMatrix*w;}`, fs: /* glsl */`
varying vec3 vW,vN,vC;varying vec2 vK,vU;
void main(){vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;float k=floor(vK.x+.5);vec3 V=normalize(cameraPosition-vW);vec3 alb=vC;
 float sh=shadowAt(vW,N)*mix(1.,cloudShade(vW),.6);float n=dot(N,uSunDir);float l=smoothstep(-.02,.05,n)*sh;
 vec3 amb=mix(uAmbGnd,uAmbSky,N.y*.5+.5);vec3 s=alb*(amb*.86+.07);s=mix(vec3(dot(s,vec3(.3,.55,.15))),s,1.2);
 vec3 c=s+alb*uSunCol*l*(.72+.14*smoothstep(.55,.62,n));
 float fr=1.-max(dot(N,V),0.);vec3 R=reflect(-V,N);
 if(k==1.){float a=smoothstep(.02,.08,R.y)*(1.-smoothstep(.34,.42,R.y));c=mix(c,c*vec3(.72,.56,.55),a*.62);c+=alb*uAmbSky*smoothstep(.5,.56,R.y)*.75;
   float h=smoothstep(.84,.88,dot(R,uSunDir))*sh;c=mix(c,vec3(1.35,1.25,1.02)*(alb*.35+.75),h);c+=alb*uSunCol*smoothstep(.55,.62,dot(R,uSunDir))*.45*sh;}
 else if(k==10.){c=mix(c,uAmbSky*1.5,.25+fr*.5);c=mix(c,vec3(1.5),smoothstep(.86,.9,dot(R,uSunDir)));}
 else if(k==12.){c+=alb*smoothstep(.55,.68,dot(R,uSunDir))*.6*sh;}
 else if(k==9.){c=vC*(1.1+.25*sin(uTime*17.+vW.x*3.));}
 else c+=alb*uAmbSky*smoothstep(.62,.74,fr)*.5*max(0.,N.y*.5+.6);
 gl_FragColor=vec4(fogIt(c,vW),0.);}` });
export const outlineMat = mat({ side: THREE.BackSide, uniforms: { uW: { value: 1 } }, vs: /* glsl */`
attribute vec3 aON;attribute vec2 aK;varying vec3 vW;uniform float uW;void main(){${INST} vec4 w=modelMatrix*im*vec4(position,1.);
 if(aK.x>7.5&&aK.x<8.5){float a=aK.y;float t=uTime*13.;w.y+=sin(t+position.z*7.)*.05*a;w.x+=cos(t*.8+position.z*6.)*.05*a;}
 vec3 n=normalize(mat3(modelMatrix)*mat3(im)*aON);float d=length(w.xyz-cameraPosition);
 w.xyz+=n*clamp(d*.00135,.0035,.03)*uW;vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`, fs: /* glsl */`
varying vec3 vW;void main(){gl_FragColor=vec4(fogIt(vec3(.055,.032,.035)+uAmbSky*.03,vW),0.);}` });
export function faceMat(tex) {
  return mat({ vc: false, uniforms: { map: { value: tex } }, vs: /* glsl */`varying vec3 vW,vN,vL;void main(){vL=position;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`, fs: /* glsl */`
  uniform sampler2D map;varying vec3 vW,vN,vL;void main(){vec2 q=vL.xy*vec2(.5,.5)+.5;vec3 a=texture2D(map,vL.z>0.02?q:vec2(.02,.02)).rgb;vec3 N=normalize(vN);float n=dot(N,uSunDir);
  float sh=mix(.35,1.,shadowAt(vW,N));float l=smoothstep(-.12,-.02,n)*sh;vec3 c=a*(uAmbSky*.5+.27)+a*uSunCol*l*.6;c=mix(c,c*vec3(1.08,.93,.9),(1.-l)*.5);gl_FragColor=vec4(fogIt(c,vW),0.);}` });
}

// ---------- земля
export const terrainMat = mat({ vc: true, uniforms: { uParc: { value: parcTex } }, vs: /* glsl */`
attribute vec2 aT;varying vec3 vW,vN,vC;varying vec2 vT;void main(){vC=color;vT=aT;vW=position;vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`, fs: GRASS + /* glsl */`
uniform sampler2D uParc;varying vec3 vW,vN,vC;varying vec2 vT;
void main(){vec3 N=normalize(vN);float D=length(vW-cameraPosition);float rk=vT.y;
 vec3 g=grassTone(vC,vW.xz);
 float t=nz(vW.xz/3.1).g;g*=1.+(t-.5)*.34*(1.-smoothstep(60.,240.,D));
 g=mix(g,g*vec3(.62,.8,.74),smoothstep(.56,.72,nz(vW.xz/37.).g)*.35*(1.-smoothstep(300.,900.,D)));
 float F=vT.x+(nz(vW.xz/29.).g-.5)*.35;
 if(F>.5){vec2 p=vW.xz;float ca=.91309,sa=.40776;vec2 q=vec2((p.x*ca+p.y*sa)/74.+.16*sin(p.y/95.),(-p.x*sa+p.y*ca)/47.+.14*sin(p.x/120.));
  vec2 f=fract(q);vec4 pt=texture2D(uParc,(floor(q)+.5)/64.);float ty=floor(pt.r*255./30.+.01);float fade=1.-smoothstep(160.,520.,D);vec3 c=g;
  float st=nz(vec2(p.x*.7+p.y*.5,p.y*.7-p.x*.5)/vec2(9.,13.)).b;
  if(ty==1.){c=mix(vec3(.62,.37,.10),vec3(.82,.55,.20),st);c*=.86+.3*nz(p/33.).r+(pt.g-.5)*.16;c*=mix(1.,.86+.22*sin(f.y*47.*2.1),fade*.5);}
  else if(ty==2.){float r=abs(fract(f.y*47./3.)-.5)*2.;vec3 so=vec3(.52,.36,.2),vi=mix(vec3(.16,.33,.07),vec3(.36,.52,.12),nz(p/1.9).g);c=mix(mix(so,g,.35),vi,smoothstep(.42,.62,r)*mix(.8,1.,fade));if(fade<.01)c=mix(so,vi,.68);}
  else if(ty==3.){float r=abs(fract(f.y*47./1.4)-.5)*2.;c=mix(vec3(.33,.54,.12),vec3(.55,.72,.2),mix(.5,smoothstep(.3,.7,r),fade))*(.9+pt.g*.2);}
  else if(ty==4.){float r=abs(fract(f.x*74./1.6)-.5)*2.;vec3 so=vec3(.44,.28,.16);vec3 la=vec3(.42,.32,.62);c=pt.g>.45?mix(so*1.1,la,mix(.7,smoothstep(.25,.6,r),fade)):so*mix(1.,.8+.4*smoothstep(.2,.8,r),fade);}
  vec2 b=min(f,1.-f)*vec2(74.,47.);float bd=min(b.x,b.y)+(nz(p/7.).g-.5)*1.4;
  c=mix(mix(vec3(.17,.31,.08),g,.45),c,smoothstep(.9,1.7,bd));g=mix(g,c,smoothstep(.5,.54,F)*(1.-rk));}
 if(rk>.02){float a=nz(vec2(vW.x+vW.z,vW.y*3.2)/21.).b,b=nz(vec2(vW.x-vW.z,vW.y*1.4)/7.).g;vec3 r=vC*(.62+a*.5+b*.34);r=mix(r,r*vec3(.7,.72,.84),smoothstep(.5,.32,b)*.6);{float k1=nz(vec2(vW.x*.9+vW.z*.5,vW.y*.35)/58.).r,k2=nz(vec2(vW.z*.8-vW.x*.6,vW.y*.5)/23.).r;float cr=smoothstep(.045,.0,abs(k1-.5))*.55+smoothstep(.035,.0,abs(k2-.47))*.35;r*=1.-cr*.55;float pl=step(.5,fract(k1*5.+N.x*1.6));r*=mix(.88,1.08,pl);r=mix(r,vec3(.86,.9,.98),smoothstep(430.,520.,vW.y+k2*120.)*smoothstep(.45,.75,N.y)*.8);}
  g=mix(g,r,smoothstep(.12,.6,rk+(b-.5)*.7));}
 // снежный покров: сквозь него чуть видны борозды полей, на скалах он лежит полками
 {vec3 sn=snowCol(vW.xz);float cov=snowTop(vW,N.y,mix(.50,.72,rk),mix(.70,.90,rk));cov=max(cov,smoothstep(330.,470.,vW.y+(t-.5)*90.)*smoothstep(.34,.6,N.y));float br=smoothstep(.60,.72,nz(vW.xz/8.3).g)*smoothstep(.5,.62,nz(vW.xz/43.).r)*.35;g=mix(g*vec3(.74,.72,.78),mix(sn,sn*mix(vec3(1.),g/max(.2,dot(g,vec3(.333))),.16),smoothstep(.45,.6,F)*(1.-rk)),cov*(1.-br*(1.-rk)));}
 float sh=shadowAt(vW,N)*cloudShade(vW);vec3 c=paintLight(g,N,sh,(t-.5)*.16);c+=vec3(1.,.98,.92)*spark(vW,D)*(.4+uSunCol*.8);
 gl_FragColor=vec4(fogIt(c,vW),paintMask(vW));}` });

// ---------- дорога
export const roadMat = mat({ vc: true, polygonOffset: -1, vs: /* glsl */`
attribute vec3 aR;varying vec3 vW,vN,vC,vR;void main(){vC=color;vR=aR;vW=position;vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`, fs: GRASS + /* glsl */`
varying vec3 vW,vN,vC,vR;
void main(){vec3 N=normalize(vN);float x=vR.x,s=vR.y,ax=abs(x);vec2 p=vW.xz;float D=length(vW-cameraPosition);vec4 a=nz(p/5.3),b=nz(p/1.7),big=nz(p/41.);
 vec3 g=grassTone(vC,p)*(1.+(b.g-.5)*.3);
 // грунт с колеями
 float wv=(nz(vec2(s/70.,.3)).r-.5)*1.6;float tr=min(min(abs(x-1.15-wv),abs(x-2.75-wv)),min(abs(x+1.15-wv),abs(x+2.75-wv)));
 vec3 d=mix(vec3(.62,.46,.27),vec3(.80,.64,.42),smoothstep(.2,.8,a.g*.6+big.r*.5));d*=1.+(b.a-.5)*.2;float rut=smoothstep(.55,.12,tr+(b.g-.5)*.35);d=mix(d,d*vec3(.80,.76,.76),rut*.75);
 d=mix(d,vec3(.90,.78,.56),smoothstep(.62,.72,nz(vec2(x/3.,s/9.)).g)*.45);
 float peb=nz(p/.9).a;d*=mix(1.,1.18,smoothstep(.72,.8,peb)*(1.-smoothstep(20.,60.,D)));
 g=snowCol(p);vec3 pk=mix(vec3(.80,.84,.90),vec3(.92,.93,.95),a.g);float ru=smoothstep(.62,.14,tr+(b.g-.5)*.4);d=mix(pk,mix(d*vec3(.80,.80,.86),pk,.52+.2*big.r),ru*.9);d*=1.-smoothstep(.10,.0,abs(fract(s/.55+b.g*.4)-.5)-.38)*ru*.05;
 float gm=smoothstep(.40,.62,a.g+ smoothstep(.95,0.,abs(x-wv))*.42-.18)*smoothstep(1.05,.55,abs(x-wv))*.85;d=mix(d,g,gm);
 float edge=ax+(a.g-.5)*2.2+(b.g-.5)*.8;d=mix(d,g,smoothstep(4.5,5.1,edge));
 // мостовая
 float r=floor(s/.34),arc=x*x*.02;r=floor((s+arc*6.)/.34);float fy=fract((s+arc*6.)/.34);float uu=x/.42+h12(vec2(r,1.))*2.;float id=h12(vec2(floor(uu),r));float fx=fract(uu);
 float w=.1+b.g*.1;float e=smoothstep(0.,w,fx)*smoothstep(1.,1.-w,fx)*smoothstep(0.,w*1.2,fy)*smoothstep(1.,1.-w*1.2,fy);float fd=1.-smoothstep(35.,110.,D);
 vec3 st=mix(vec3(.50,.44,.40),vec3(.74,.66,.56),id);st=mix(st,vec3(.46,.48,.56),step(.8,id)*.6);st=mix(vec3(.60,.53,.47),st,fd);float worn=smoothstep(1.5,.2,abs(abs(x)-2.1))*.5;vec3 cb=mix(st,vec3(.66,.59,.52),worn*.7)*mix(1.,mix(.66+worn*.2,1.05,e),fd);cb*=.84+a.g*.18+big.r*.18;
 cb=mix(cb,vec3(.78,.70,.58)*(.85+a.g*.3),smoothstep(4.55,4.65,ax)*(1.-smoothstep(5.1,5.2,ax)));
 cb=mix(cb,g,smoothstep(5.25,5.6,edge)*(1.-smoothstep(.98,1.,vR.z)));
 {float cs=smoothstep(.40,.66,nz(p/3.4).g*.55+b.g*.25+smoothstep(2.6,4.6,ax)*.34+smoothstep(1.1,.0,ax)*.16)*(1.-worn*.75);cs=max(cs,(1.-e)*.72*fd);cb=mix(cb*vec3(.92,.93,1.),g*.97,cs*.88);}
 vec3 alb=mix(d,cb,smoothstep(.4,.6,vR.z+(a.g-.5)*.5));
 float sh=shadowAt(vW,N)*cloudShade(vW);vec3 c=paintLight(alb,N,sh,(b.g-.5)*.1);c+=vec3(1.,.98,.92)*spark(vW,D)*.6*(.4+uSunCol*.8);
 gl_FragColor=vec4(fogIt(c,vW),paintMask(vW)*.8);}` });

// ---------- трава, цветы, пшеница
const windFn = /* glsl */`vec2 wind(vec2 p){float t=uTime*1.5;float g=nz(p/95.-uTime*vec2(.045,.02)).r;float k=1.+uGust*1.7;return vec2(sin(t*k+p.x*.3+p.y*.2)*.35+g*2.-.8+uGust*1.1,cos(t*.8*k+p.y*.3)*.25+g*.9-.35+uGust*.45);}`;
export const grassMat = mat({ side: THREE.DoubleSide, vs: windFn + GRASS + /* glsl */`
attribute vec4 aI;attribute vec4 aG;varying vec3 vW,vC;varying float vH;
void main(){float D=distance(aI.xyz,cameraPosition);float sc=aG.w*(1.-smoothstep(75.,130.,D));float a=aI.w;vec3 p=position;p.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz;p*=vec3(sc,sc,sc);vec2 w=wind(aI.xz)*.26*position.y*position.y;p.xz+=w*sc;
 vec3 q=aI.xyz+p;vH=position.y;vW=q;vec3 g=grassTone(aG.rgb,aI.xz);vC=mix(g*vec3(.62,.74,.7),g*vec3(1.5,1.36,.95),vH*(.5+.5*fract(a*3.7)));gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}`, fs: /* glsl */`
varying vec3 vW,vC;varying float vH;void main(){vec3 N=vec3(0.,1.,0.);float sh=shadowAt(vW,N)*cloudShade(vW);vec3 c=paintLight(vC,N,sh,0.);c+=vC*uSunCol*.16*vH*sh;gl_FragColor=vec4(fogIt(c,vW),paintMask(vW));}` });
export const flowerMat = mat({ side: THREE.DoubleSide, vs: windFn + /* glsl */`
attribute vec4 aI;attribute vec4 aG;varying vec3 vW,vC;varying vec2 vQ;varying float vS;
void main(){float D=distance(aI.xyz,cameraPosition);float sc=aG.w*(1.-smoothstep(110.,190.,D));vec3 c=aI.xyz;vS=position.z;vec2 w=wind(aI.xz)*.1;vec3 q;
 if(position.z<.5){q=c+vec3(w.x,0.,w.y)*uv.y+vec3(0.,uv.y*.42*sc,0.);q+=(vec4(position.x,0.,0.,0.)*viewMatrix).xyz*.02;}
 else{c+=vec3(w.x,.44*sc,w.y);q=c+(vec4(position.xy*.085*sc*(1.+D*.014),0.,0.)*viewMatrix).xyz;}
 vQ=position.xy;vC=aG.rgb;vW=q;gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}`, fs: /* glsl */`
varying vec3 vW,vC;varying vec2 vQ;varying float vS;void main(){vec3 a=vec3(.22,.4,.1);if(vS>.5){float r=length(vQ),t=atan(vQ.y,vQ.x);if(r>.72+.26*cos(t*5.))discard;a=r<.26?vec3(1.,.72,.12):vC*(.82+.25*r);}
 vec3 N=vec3(0.,1.,0.);float sh=shadowAt(vW,N)*cloudShade(vW);gl_FragColor=vec4(fogIt(paintLight(a,N,sh,0.)+a*.08,vW),paintMask(vW));}` });
export const wheatMat = mat({ side: THREE.DoubleSide, uniforms: { map: { value: wheatTex } }, vs: windFn + /* glsl */`
attribute vec4 aI;varying vec3 vW;varying vec2 vQ;varying float vR,vD;
void main(){float a=aI.w;vec3 p=position;p.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz;vec2 w=wind(aI.xz);p.xz+=w*.34*position.y*position.y;p.y-=abs(w.x)*.1*position.y;vec3 q=aI.xyz+p;vR=fract(a*5.3);vD=w.x;vW=q;vQ=uv;gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}`, fs: /* glsl */`
uniform sampler2D map;varying vec3 vW;varying vec2 vQ;varying float vR,vD;void main(){vec4 t=texture2D(map,vec2(vQ.x*.5+floor(vR*2.)*.5,vQ.y));if(t.a<.42)discard;vec3 a=t.rgb*mix(.62,1.12,vQ.y)*(.92+.2*vR);a*=1.+smoothstep(.2,1.,vD)*.16;
 vec3 N=vec3(0.,1.,0.);float sh=shadowAt(vW,N)*cloudShade(vW);vec3 c=paintLight(a,N,sh,0.)+a*uSunCol*.14*vQ.y*sh;gl_FragColor=vec4(fogIt(c,vW),paintMask(vW));}` });

// ---------- листва: облачка карточек, повёрнутых к камере
const leafVS = (depth) => windFn + /* glsl */`
attribute vec4 aC;attribute float aB;attribute vec3 aCol;varying vec3 vW,vN,vC;varying vec2 vUv;varying float vLeaf,vB;
void main(){${INST}
 vec4 w=modelMatrix*im*vec4(position,1.);float s=length(im[1].xyz);vLeaf=aC.w;vB=aB;vN=normalize(mat3(im)*normal);vUv=vec2(0.);
 if(aC.w>.5){vec2 wd=wind(w.xz+w.y*.6);w.xyz+=vec3(wd.x,0.,wd.y)*.07*aC.z;float r=aB*40.+wd.x*.08;vec2 c=mat2(cos(r),-sin(r),sin(r),cos(r))*aC.xy;w.xyz+=(vec4(c*aC.z*s,0.,0.)*viewMatrix).xyz;vUv=aC.xy*.5+.5;}
 #ifdef USE_INSTANCING_COLOR
  vC=aC.w>.5?instanceColor:aCol;
 #else
  vC=aCol;
 #endif
 vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;${depth ? '' : ''}}`;
export const leafMat = mat({ vc: true, side: THREE.DoubleSide, uniforms: { map: { value: leafTex } }, vs: leafVS(false), fs: /* glsl */`
uniform sampler2D map;varying vec3 vW,vN,vC;varying vec2 vUv;varying float vLeaf,vB;
void main(){vec3 N=normalize(vN);float sh=shadowAt(vW,N)*cloudShade(vW);vec3 c;
 if(vLeaf>.5){vec4 t=texture2D(map,vUv);if(t.a<.45)discard;float n=dot(N,uSunDir)*.62+N.y*.3+(t.r-.72)*.55+(vB-.5)*.22;float l1=smoothstep(-.02,.12,n),l2=smoothstep(.42,.56,n);sh=mix(.55,1.,sh);
  float fz=smoothstep(.55,.75,dot(vC,vec3(.333)));vec3 dk=vC*mix(vec3(.50,.62,.66),vec3(.66,.74,.88),fz),hi=vC*mix(vec3(1.30,1.30,1.05),vec3(1.22,1.18,1.12),fz);vec3 a=mix(dk,vC,l1);a=mix(a,hi,l2*sh);{float w=smoothstep(.10,.55,N.y*.8+(t.r-.62)*.9+(vB-.5)*.7);a=mix(a,mix(vec3(.66,.75,.92),vec3(.97),l1),w*.86);}c=a*(uAmbSky*.72+uAmbGnd*.12)+a*uSunCol*(.22+.62*l1)*sh;}
 else c=paintLight(vC*(.8+.4*nz(vec2(vW.x+vW.z,vW.y*.3)/2.).g),N,sh,0.);
 gl_FragColor=vec4(fogIt(c,vW),paintMask(vW));}` });
export const leafDepth = depthMat(leafVS(true), { map: { value: leafTex } }, 'if(vLeaf>.5&&texture2D(map,vUv).a<.45)discard;');

// ---------- вода
export const seaMat = mat({ uniforms: { uCoast: { value: coastTex }, uHor: U.uHor, uZen: U.uZen, uMid: U.uMid }, vs: /* glsl */`varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`, fs: /* glsl */`
uniform sampler2D uCoast;uniform vec3 uHor,uZen,uMid;varying vec3 vW;
float cz(float x){float u=clamp((x+3000.)/7000.,0.,1.)*1023.;float i=floor(u);return mix(texture2D(uCoast,vec2((i+.5)/1024.,.5)).r,texture2D(uCoast,vec2((i+1.5)/1024.,.5)).r,u-i);}
void main(){vec2 p=vW.xz;float D=length(vW-cameraPosition);vec3 V=(cameraPosition-vW)/D;float c=p.y-cz(p.x);
 float n=nz(p/83.+uTime*.004).r,n2=nz(p/19.+vec2(uTime*.012,0.)).g;float dp=c+(n-.5)*70.;
 vec3 a=mix(vec3(.34,.60,.66),vec3(.09,.37,.52),smoothstep(5.,80.,dp));a=mix(a,vec3(.035,.24,.48),smoothstep(70.,420.,dp));a=mix(a,a*vec3(.8,1.1,1.12),smoothstep(.5,.62,n)*.35);
 float hf=1.-smoothstep(120.,1500.,D);
 float w1=nz(vec2(p.x/46.+uTime*.006,p.y/9.-uTime*.022)).b,w2=nz(vec2(p.x/17.-uTime*.012,p.y/4.2-uTime*.05)).b;
 a=mix(a,a*1.35+vec3(.03,.07,.08),smoothstep(.56,.66,w1)*.5);a=mix(a,a*.76,smoothstep(.45,.34,w2)*.45*hf);
 float fr=pow(1.-max(V.y,0.),5.);vec3 refl=mix(uHor,uMid,.55);vec3 col=a*(uAmbSky*.75+uSunCol*.52)*cloudShade(vW);col=mix(col,refl,fr*.5);
 col=mix(col,vec3(1.)*(uAmbSky*.55+uSunCol*.62),smoothstep(.68,.72,w2+(n2-.5)*.2)*hf*.75);
 vec3 H=normalize(V+uSunDir);float sp=pow(max(H.y,0.),90.);float gl=smoothstep(.55,.8,sp*.62+w2*.35+w1*.22);col+=uSunCol*gl*1.1*smoothstep(0.,.1,sp);
 float fo=sin(c*.34-uTime*.8+n2*7.)*.5+.5;float fm=(1.-smoothstep(0.,13.,c))*smoothstep(.62,.8,fo*.7+n2*.5)+(1.-smoothstep(-2.,3.5,c+(n2-.5)*8.));col=mix(col,vec3(.96,.98,1.)*(uAmbSky*.6+uSunCol*.55),clamp(fm,0.,1.)*.9*step(D,1500.));
 {vec2 q=p/vec2(17.,13.)+vec2(uTime*.0006,0.);float f1=nz(q).g,f2=nz(q*2.3+.3).g;float ic=smoothstep(.55,.58,f1*.72+f2*.34)*(1.-smoothstep(18.,95.,c+(n-.5)*70.))*step(D,1700.);float rim=smoothstep(.55,.60,f1*.72+f2*.34)-smoothstep(.58,.64,f1*.72+f2*.34);vec3 ice=mix(vec3(.72,.84,.95),vec3(.93,.96,1.),smoothstep(.58,.66,f1*.72+f2*.34));col=mix(col,ice*(uAmbSky*.62+uSunCol*.52),ic*.94);col*=1.-rim*ic*.18;}
 gl_FragColor=vec4(fogIt(col,vW),1.);}` });
export const streamMat = mat({ vs: `varying vec3 vW;varying vec2 vQ;void main(){vQ=uv;vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`, fs: /* glsl */`
varying vec3 vW;varying vec2 vQ;void main(){float a=nz(vec2(vQ.x*.35,vQ.y*2.)*vec2(1.,.12)).b,b=nz(vec2(vQ.x,vQ.y*.5)).g;vec3 c=mix(vec3(.52,.72,.86),vec3(.80,.90,.97),a);c=mix(c,vec3(.95),smoothstep(.62,.72,a*.6+b*.5));c*=uAmbSky*.6+uSunCol*.5;gl_FragColor=vec4(fogIt(c,vW),1.);}` });

// ---------- небо
export const skyMat = mat({ depthWrite: false, side: THREE.BackSide, uniforms: { uZen: U.uZen, uMid: U.uMid, uHor: U.uHor }, vs: `varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}`, fs: /* glsl */`
uniform vec3 uZen,uMid,uHor;varying vec3 vD;void main(){vec3 d=normalize(vD);float y=max(d.y,0.);float br=(nz(vec2(atan(d.x,d.z)*1.3,y*3.)).b-.5)*.05+(nz(d.xz*.6/(y+.35)).r-.5)*.07;float t=y+br*smoothstep(0.,.2,y);
 vec3 c=mix(uHor,uMid,smoothstep(.0,.20,t));c=mix(c,uZen,smoothstep(.14,.72,t));
 vec2 q=d.xz/(d.y+.16);float ci=nz(vec2(q.x*.07+q.y*.04,q.y*.26-q.x*.08)+uTime*.0006).r*.72+nz(vec2(q.x*.12+q.y*.1,q.y*.6-q.x*.2)).r*.28;c=mix(c,mix(uHor,vec3(1.),.55),smoothstep(.54,.74,ci)*.36*smoothstep(.12,.4,y));
 if(uNight>.01){vec2 u=vec2(atan(d.x,d.z)*34.,d.y*46.);vec2 ce=floor(u);float h=h12(ce),h2=h12(ce+17.);vec2 f=fract(u)-vec2(.2+.6*h2,.2+.6*fract(h*91.));float st=step(.62,h)*smoothstep(.13*(.4+h2),.0,length(f))*(.6+.4*sin(uTime*(1.+h2*3.)+h*60.));c+=vec3(.95,.97,1.1)*st*uNight*smoothstep(.04,.3,y)*1.5;
  float az=atan(d.x,d.z);float cu=0.;vec3 ac=vec3(0.);for(int i=0;i<3;i++){float fi=float(i);float w=nz(vec2(az*.16+fi*.31+uTime*.0011,fi*.27)).r;float ln=y-(.20+fi*.10+(w-.5)*.62);float ray=.45+.55*nz(vec2(az*2.2+fi+w*2.,uTime*.006)).b;float b=smoothstep(-.012,.02,ln)*exp(-max(ln,0.)*8.5)*ray;ac+=mix(vec3(.16,.95,.62),vec3(.62,.36,.98),smoothstep(.0,.24,ln))*b;cu+=b;}c+=ac*uNight*.42*smoothstep(.02,.16,y);}
 float s=max(dot(d,uSunDir),0.);c+=uSunCol*(pow(s,9.)*.16+pow(s,90.)*.3)*(1.-uNight*.45);float ds=mix(.99925,.99860,uNight);vec3 mo=mix(vec3(1.5,1.42,1.2),vec3(1.32,1.36,1.42)*(.86+.2*nz(d.xy*9.).g),uNight);c=mix(c,mo,smoothstep(ds,ds+.00028,s));gl_FragColor=vec4(c,1.);}` });
export const cloudMat = (tex) => mat({ transparent: true, depthWrite: false, uniforms: { map: { value: tex }, uLit: U.uCloudLit, uSh: U.uCloudSh, uHor: U.uHor }, vs: /* glsl */`
attribute vec4 aP;attribute vec4 aQ;varying vec2 vUv;varying float vY;void main(){float a=aP.x+uTime*aQ.w;vec3 d=vec3(sin(a),0.,cos(a));vec3 r=vec3(d.z,0.,-d.x);vec3 p=d*3000.+r*position.x*aP.z*aQ.x+vec3(0.,aP.y+position.y*aP.w,0.);vY=p.y;vUv=(vec2(uv.x,uv.y)+vec2(mod(aQ.y,3.),floor(aQ.y/3.)))/vec2(3.,2.);
 vec4 q=projectionMatrix*mat4(mat3(viewMatrix))*vec4(p,1.);gl_Position=q.xyww;}`, fs: /* glsl */`
uniform sampler2D map;uniform vec3 uLit,uSh,uHor;varying vec2 vUv;varying float vY;void main(){vec4 t=texture2D(map,vUv);if(t.a<.01)discard;vec3 c=mix(uSh,uLit,t.r);c=mix(c,uLit*1.06,t.g*.6);c=mix(c,uHor,(1.-smoothstep(0.,520.,vY))*.62);gl_FragColor=vec4(c,t.a*smoothstep(-40.,120.,vY));}` });
// Запекание кучевых облаков на видеокарте
export function bakeClouds(renderer) {
  const cw = 1024, ch = 512, rt = new THREE.WebGLRenderTarget(cw * 3, ch * 2, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false });
  const NP = 56, puffs = Array.from({ length: NP }, () => new THREE.Vector3());
  const m = new THREE.ShaderMaterial({ uniforms: { uNoise: U.uNoise, p: { value: puffs }, o: { value: 0 } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: /* glsl */`
varying vec2 v;uniform sampler2D uNoise;uniform vec3 p[${NP}];uniform float o;vec4 nz(vec2 q){return texture2D(uNoise,q);}
void main(){vec2 q=vec2(v.x*2.,v.y);vec2 w=(vec2(nz(q*.55+o).r,nz(q*.55+o+.37).r)-.5)*.16+(vec2(nz(q*1.5+o).r,nz(q*1.5-o).r)-.5)*.075+(vec2(nz(q*3.4+o).g,nz(q.yx*3.4).g)-.5)*.022;q+=w;
 float ws=0.,hm=-1.;vec3 ns=vec3(0.);float edge=-1.;
 for(int i=0;i<${NP};i++){vec2 d=q-p[i].xy;float r=p[i].z;if(r<=0.)continue;float k=1.-length(d)/r;edge=max(edge,k*r);if(k>0.){float h=sqrt(max(0.,r*r-dot(d,d)));float z=h+float(i)*.0016;float W=exp(z*34.);ws+=W;ns+=vec3(d/r,h/r)*W;hm=max(hm,z);}}
 float base=smoothstep(.055,.14,q.y+ (nz(vec2(q.x*.8,o)).r-.5)*.06);
 float a=smoothstep(.0,.012,edge)*base;vec3 n=ws>0.?normalize(ns/ws+vec3(0.,0.,.12)):vec3(0.,0.,1.);
 vec3 L=normalize(vec3(-.52,.74,.42));float g=dot(n,L)+(nz(q*2.2+o).r-.5)*.5;
 float l=smoothstep(-.25,.05,g)*.42+smoothstep(.12,.34,g)*.38+smoothstep(.5,.66,g)*.2;l*=mix(.58,1.,smoothstep(.06,.42,q.y));
 gl_FragColor=vec4(l,smoothstep(.62,.9,g),0.,a);}` });
  const sc = new THREE.Scene(), cam = new THREE.Camera(); sc.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m)); const r = rng(31);
  const old = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.setClearColor(0, 0); renderer.clear(); const ac = renderer.autoClear; renderer.autoClear = false;
  for (let c = 0; c < 6; c++) {
    puffs.forEach((p) => p.set(0, 0, 0)); let k = 0; const tall = [0.9, 0.45, 0.72, 0.3, 0.95, 0.5][c], wid = [0.52, 0.8, 0.66, 0.86, 0.62, 0.72][c], peaks = [];
    for (let j = 0; j < 4; j++) peaks.push([1 + r.r(-wid, wid) * 0.62, r.r(0.45, 1) * tall]); peaks[0][1] = tall;
    const env = (x) => { let h = 0.12; for (const q of peaks) h = Math.max(h, q[1] * Math.exp(-(((x - q[0]) / (0.2 + tall * 0.12)) ** 2))); return h * (1 - (Math.abs(x - 1) / (wid + 0.12)) ** 4); };
    while (k < NP) { const x = 1 + r.r(-wid, wid), e = env(x); if (e < 0.05) continue; const y = 0.1 + r() ** 0.7 * e * 0.72, rad = Math.min(r.r(0.05, 0.13) * (1.25 - (y / 0.9) * 0.5), y - 0.0 + 0.04, 0.97 - y, x - 0.03, 1.97 - x); if (rad < 0.03) continue; puffs[k++].set(x, y, rad); }
    puffs.sort((a, b) => b.y - a.y); m.uniforms.o.value = c * 0.171;
    rt.viewport.set((c % 3) * cw, Math.floor(c / 3) * ch, cw, ch); renderer.setRenderTarget(rt); renderer.render(sc, cam);
  }
  renderer.autoClear = ac; renderer.setRenderTarget(old); m.dispose(); return rt.texture;
}

// ---------- клубы пара и пыли
export const puffMat = mat({ transparent: true, depthWrite: false, vs: /* glsl */`
attribute vec4 aI;attribute vec4 aG;varying vec2 vQ;varying vec4 vG;varying vec3 vW;varying float vS;void main(){vG=aG;vQ=position.xy;vS=fract(aI.x*3.1+aI.z*1.7+aG.w*.0);float r=vS*6.;vec3 q=aI.xyz+(vec4(position.xy*aI.w,0.,0.)*viewMatrix).xyz;vW=q;gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}`, fs: /* glsl */`
varying vec2 vQ;varying vec4 vG;varying vec3 vW;varying float vS;void main(){float n=nz(vQ*.16+vG.w*.11+vec2(vG.r*3.,vG.b)).g*.6+nz(vQ*.33+vG.w*.07).g*.4;float r=length(vQ)+(n-.5)*.72;float a=(1.-smoothstep(.56,.8,r));float er=smoothstep(vG.w-.15,vG.w+.1,n+ (1.-length(vQ))*.55);a*=mix(1.,er,step(.01,vG.w));a*=mix(.16,1.,smoothstep(2.5,10.,length(vW-cameraPosition)))*mix(.5,1.,smoothstep(1.5,6.5,distance(vW,uFocus+vec3(0.,1.4,0.))));if(a<.02)discard;
 vec3 S=(viewMatrix*vec4(uSunDir,0.)).xyz;float l=dot(vec3(vQ,sqrt(max(0.,1.-dot(vQ,vQ)))),S)+(n-.5)*.9;l=smoothstep(-.1,.15,l)*.6+smoothstep(.35,.6,l)*.4;vec3 c=vG.rgb*(uAmbSky*.55+.3+uSunCol*(.14+.42*l));gl_FragColor=vec4(fogIt(c,vW),a*.9*(1.-smoothstep(.5,1.,vG.w)));}` });
export const chimneyMat = mat({ transparent: true, depthWrite: false, vs: /* glsl */`
attribute vec4 aI;attribute vec4 aG;varying vec2 vQ;varying vec4 vG;varying vec3 vW;void main(){float t=fract(uTime*aG.y+aI.w);float s=aG.x*(.5+t*3.4);float wd=(t*t*9.+t*3.)*(1.+uGust*.8);vec3 c=aI.xyz+vec3(wd*.93,t*10.*(1.-t*.3),wd*.37)*aG.z;c.x+=sin(t*7.+aI.w*20.)*.5*t*aG.x;vG=vec4(vec3(aG.w),t);vQ=position.xy;vec3 q=c+(vec4(position.xy*s,0.,0.)*viewMatrix).xyz;vW=q;gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}`, fs: puffMat.fragmentShader.replace(COMMON + LIGHT, '').replace('varying float vS;', '') });

// ---------- птицы
export const birdMat = mat({ side: THREE.DoubleSide, vs: /* glsl */`
attribute vec4 aI;attribute vec4 aG;varying vec3 vW;varying float vL;void main(){float a=uTime*aG.x+aI.w;vec3 c=aI.xyz+vec3(cos(a)*aG.y,sin(uTime*.4+aI.w*3.)*3.,sin(a)*aG.y);vec2 f=vec2(-sin(a),cos(a))*sign(aG.x);vec3 p=position*aG.z;float fl=sin(uTime*(7.+fract(aI.w)*3.)+aI.w*9.)*smoothstep(-.2,.6,sin(uTime*.5+aI.w*5.));p.y+=abs(p.x)*(fl*.55+.18);vec3 q=c+vec3(f.x*p.z-f.y*p.x,p.y,f.y*p.z+f.x*p.x);vL=abs(position.x);vW=q;gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}`, fs: /* glsl */`
varying vec3 vW;varying float vL;void main(){vec3 c=mix(vec3(.97),vec3(.45,.48,.55),smoothstep(.75,.95,vL));c*=uAmbSky*.7+uSunCol*.45;gl_FragColor=vec4(fogIt(c,vW),.4);}` });

// ---------- зрители: инстансы с машущими руками
export const crowdMat = mat({ vc: true, side: THREE.DoubleSide, vs: /* glsl */`
attribute vec2 aK;attribute vec4 aS;varying vec3 vW,vN,vC;varying float vG;
vec3 cloth2(float k){k=floor(k*6.);return k<1.?vec3(.52,.13,.10):k<2.?vec3(.10,.25,.31):k<3.?vec3(.62,.36,.08):k<4.?vec3(.20,.28,.12):k<5.?vec3(.26,.14,.30):vec3(.60,.48,.33);}
void main(){${INST} vec3 p=position,n=normal;vec3 o=(modelMatrix*im[3]).xyz;float h=fract(im[3].x*.713+im[3].z*.391),id=h*6.28;float t=uTime*(5.5+h*2.)+id*7.;vec3 f=uFocus-o;float D=length(f);float near=max(1.-smoothstep(12.,70.,D),uCheer*(1.-smoothstep(60.,170.,D)));
 if(aS.z>.5){mat3 mm=mat3(modelMatrix);vec3 l=vec3(dot(f,mm*im[0].xyz),0.,dot(f,mm*im[2].xyz));float a=clamp(atan(l.x,l.z),-1.15,1.15)*smoothstep(75.,30.,D)+sin(uTime*.7+id)*.12*(1.-near);float c=cos(a),s=sin(a);p.xz=vec2(p.x*c+p.z*s,p.z*c-p.x*s);n.xz=vec2(n.x*c+n.z*s,n.z*c-n.x*s);}
 else if(aS.w>.5&&aS.w<2.5){float up=smoothstep(.2,.9,near*1.2-fract(id*3.7)*.5+aS.w*.12);float a=(2.45+sin(t)*.36)*up+(1.-up)*.07;a*=sign(aS.x)*(aS.w>1.5?step(.45,fract(id*5.1)):1.);float c=cos(a),s=sin(a);mat2 R=mat2(c,s,-s,c);p.xy=aS.xy+R*(p.xy-aS.xy);n.xy=R*n.xy;}
 p.y+=abs(sin(t*.5))*.09*near*step(.2,fract(aK.x));p.x+=sin(uTime*1.3+id)*.012*p.y;
 vC=color;
 #ifdef USE_INSTANCING_COLOR
  if(aK.y>.5)vC*=instanceColor;else if(aK.y>.25)vC*=cloth2(fract(id*1.9))*1.15;else if(aK.y>.1)vC*=mix(vec3(1.04,1.02,1.),vec3(.62,.50,.42),smoothstep(.35,1.,fract(id*4.3)));
 #endif
 vG=step(8.5,aK.x)*step(aK.x,9.5);vec4 w=modelMatrix*im*vec4(p,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*mat3(im)*n);gl_Position=projectionMatrix*viewMatrix*w;}`, fs: /* glsl */`
varying vec3 vW,vN,vC;varying float vG;void main(){vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;float sh=shadowAt(vW,N)*cloudShade(vW);float n=dot(N,uSunDir);float l=smoothstep(-.02,.06,n)*sh;vec3 a=mix(uAmbGnd,uAmbSky,N.y*.5+.5)*.92+.05;vec3 V=normalize(cameraPosition-vW);float fr=1.-max(dot(N,V),0.);vec3 c=vC*(a+uSunCol*l*.85);c+=vC*uAmbSky*smoothstep(.62,.74,fr)*.4*max(0.,N.y*.5+.6);c=mix(c,vC*(.8+.8*uLamp),vG);gl_FragColor=vec4(fogIt(c,vW),mix(.0,.6,smoothstep(12.,60.,length(vW-cameraPosition))));}` });
// обычный материал контактной тени
export const blobMat = mat({ transparent: true, depthWrite: false, polygonOffset: -4, vs: `varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}`, fs: `varying vec2 v;void main(){vec2 q=abs(v);float a=(1.-smoothstep(.45,1.,q.x))*(1.-smoothstep(.5,1.,q.y));gl_FragColor=vec4(uAmbSky*.10,a*.55);}` });

// ---------- снегопад: лёгкие хлопья в коробке вокруг камеры
export const snowMat = mat({ transparent: true, depthWrite: false, vs: /* glsl */`
attribute vec4 aI;varying vec2 vQ;varying float vA;varying vec3 vW;
void main(){vec3 B=vec3(46.,24.,46.);float g=1.+uGust*5.;vec3 v=vec3(.93*(.5+uGust*11.),-(1.05+aI.w*.7+uGust*1.4),.37*(.5+uGust*11.));vec3 q=aI.xyz*B+v*uTime*.0+vec3(sin(uTime*(.6+aI.w)+aI.x*40.),0.,cos(uTime*(.5+aI.w)+aI.z*40.))*.45;q+=uSnow;q.y-=aI.w*.7*uTime;q=mod(q-cameraPosition,B)-B*.5+cameraPosition;float D=length(q-cameraPosition);float s=mix(.022,.05,aI.w*aI.w);s*=1.+D*.022;vec2 dir=vec2(1.,1.+uGust*2.2);vA=(1.-smoothstep(15.,22.,D))*smoothstep(.9,2.6,D);vQ=position.xy;vW=q;gl_Position=projectionMatrix*viewMatrix*vec4(q+(vec4(position.xy*s*dir,0.,0.)*viewMatrix).xyz,1.);}`.replace('void main(){', 'uniform vec3 uSnow;void main(){'), uniforms: { uSnow: { value: new THREE.Vector3() } }, fs: /* glsl */`
varying vec2 vQ;varying float vA;varying vec3 vW;void main(){float r=length(vQ);float a=(1.-smoothstep(.45,1.,r))*vA*.9;if(a<.02)discard;gl_FragColor=vec4(vec3(1.02)*(uAmbSky*.75+uSunCol*.45+.12),a);}` });
// ---------- салют: частицы считает видеокарта
export const fireMat = (() => { const m = mat({ transparent: true, depthWrite: false, vs: /* glsl */`
attribute vec4 aO;attribute vec4 aV;attribute vec3 aC;varying vec2 vQ;varying vec3 vC;varying float vA;
void main(){float t=uTime-aO.w;float L=aV.w;if(t<0.||t>L){gl_Position=vec4(2.,2.,2.,1.);return;}float k=1.5;vec3 p=aO.xyz+aV.xyz*(1.-exp(-k*t))/k;p.y-=1.6*t*t;float f=t/L;vA=(1.-smoothstep(.55,1.,f))*(f>.5?.65+.35*sin(uTime*34.+aV.x*9.):1.);vQ=position.xy;vC=aC;float s=mix(.62,.3,f)*(1.+distance(p,cameraPosition)*.011);gl_Position=projectionMatrix*viewMatrix*vec4(p+(vec4(position.xy*s,0.,0.)*viewMatrix).xyz,1.);}`, fs: /* glsl */`
varying vec2 vQ;varying vec3 vC;varying float vA;void main(){float r=length(vQ);float a=exp(-r*r*4.)*vA;if(a<.01)discard;gl_FragColor=vec4(mix(vC*vC*1.3,vec3(1.),exp(-r*r*22.)*.35)*2.9,a);}` }); m.blending = THREE.AdditiveBlending; return m; })();
// лампочки большой ёлки: загораются снизу вверх по uTree
export const bulbMat = mat({ vs: /* glsl */`
attribute vec4 aI;attribute vec4 aG;varying vec3 vC,vN,vW;varying float vL;void main(){float on=smoothstep(aG.w-.02,aG.w+.03,uTree);vL=on*(.72+.4*sin(uTime*2.6+aI.w*50.));vC=aG.rgb;vec4 w=modelMatrix*vec4(aI.xyz+position*(.085+.05*fract(aI.w*7.)),1.);vN=normal;vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`, fs: /* glsl */`
varying vec3 vC,vN,vW;varying float vL;void main(){vec3 N=normalize(vN);vec3 c=vC*(uAmbSky*.6+uSunCol*.4*max(dot(N,uSunDir),0.));c+=vC*vL*2.7;gl_FragColor=vec4(fogIt(c,vW),.2);}` });
