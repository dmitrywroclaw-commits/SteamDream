// Постобработка: «гуашь» на фоне, чёткие герои, мягкое сияние, бумага
import * as THREE from 'three';
import { U, noiseTex } from './materials.js';
const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
export class Post {
  constructor(r) {
    this.r = r; this.scene = new THREE.Scene(); this.cam = new THREE.Camera(); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene.add(this.quad);
    const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.a = new THREE.WebGLRenderTarget(4, 4, { ...o, samples: 4 }); this.b = new THREE.WebGLRenderTarget(4, 4, { ...o, depthBuffer: false });
    this.c = new THREE.WebGLRenderTarget(4, 4, { ...o, depthBuffer: false }); this.d = new THREE.WebGLRenderTarget(4, 4, { ...o, depthBuffer: false });
    const sm = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false });
    this.paint = sm(/* glsl */`varying vec2 v;uniform sampler2D t,nzT;uniform vec2 px;uniform float R;
void main(){vec4 c0=texture2D(t,v);float k=c0.a;if(k<.06){gl_FragColor=c0;return;}
 float an=texture2D(nzT,v*vec2(3.1,2.)).r*6.283;float ca=cos(an),sa=sin(an);mat2 M=mat2(ca,-sa,sa,ca);vec2 st=px*R*k*.3334;
 vec3 best=c0.rgb;float bv=1e9;
 for(int q=0;q<4;q++){vec2 sg=vec2(q==0||q==3?1.:-1.,q<2?1.:-1.);vec3 m=vec3(0.),s=vec3(0.);float w=0.;
  for(int j=0;j<4;j++)for(int i=0;i<4;i++){vec2 o=M*(vec2(float(i),float(j))*sg*vec2(1.25,.85));vec4 e=texture2D(t,v+o*st);float ww=e.a>.05?1.:.002;vec3 x=min(e.rgb,vec3(2.));m+=x*ww;s+=x*x*ww;w+=ww;}
  m/=w;s=abs(s/w-m*m);float vr=s.r+s.g+s.b;if(vr<bv){bv=vr;best=m;}}
 gl_FragColor=vec4(mix(c0.rgb,best,.92),k);}`, { t: { value: null }, nzT: { value: noiseTex }, px: { value: new THREE.Vector2() }, R: { value: 3 } });
    this.bright = sm(`varying vec2 v;uniform sampler2D t;uniform vec2 px;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i==0||i==2?-1.:1.,i<2?-1.:1.)*px;c+=min(texture2D(t,v+o).rgb,vec3(3.));}c*=.25;float l=dot(c,vec3(.3,.6,.1));gl_FragColor=vec4(c*smoothstep(.72,1.25,l),1.);}`, { t: { value: null }, px: { value: new THREE.Vector2() } });
    this.blur = sm(`varying vec2 v;uniform sampler2D t;uniform vec2 d;void main(){vec3 c=texture2D(t,v).rgb*.16;float w=.16;for(int i=1;i<9;i++){float f=float(i);float g=.15*exp(-f*f/26.);c+=(texture2D(t,v+d*f).rgb+texture2D(t,v-d*f).rgb)*g;w+=2.*g;}gl_FragColor=vec4(c/w,1.);}`, { t: { value: null }, d: { value: new THREE.Vector2() } });
    this.final = sm(/* glsl */`varying vec2 v;uniform sampler2D t,bl,nzT;uniform vec2 res;uniform float sp,time,fade;uniform vec3 tint;
void main(){vec2 q=v-.5;vec4 s=texture2D(t,v);vec3 c=s.rgb;
 if(sp>.01){vec3 a=vec3(0.);float w=0.;for(int i=1;i<6;i++){vec4 e=texture2D(t,v-q*float(i)*.011*sp*smoothstep(.18,.6,length(q)));float ww=step(.05,e.a);a+=e.rgb*ww;w+=ww;}if(w>0.&&s.a>.05)c=mix(c,a/w,.75*smoothstep(.18,.5,length(q)));}
 vec3 b=texture2D(bl,v).rgb;c+=b*.42;
 vec4 e1=texture2D(t,v+vec2(1.5,0.)/res),e2=texture2D(t,v+vec2(0.,1.5)/res),e3=texture2D(t,v-vec2(1.5,0.)/res),e4=texture2D(t,v-vec2(0.,1.5)/res);vec3 av=(e1.rgb+e2.rgb+e3.rgb+e4.rgb)*.25;c+=clamp((s.rgb-av)*.55,-.09,.09)*step(.05,s.a);
 c*=tint;c=max(c,0.);c*=.97;vec3 x=max(c-.58,0.);c=min(c,vec3(.58))+.42*(1.-exp(-x/.52));
 float l=dot(c,vec3(.25,.62,.13));c=mix(vec3(l),c,1.07);c=mix(c,c*c*(3.-2.*c),.16);
 float g=texture2D(nzT,v*res/300.).a*.6+texture2D(nzT,v*res/190.+.3).b*.4;c*=1.+(g-.5)*.055;
 c*=1.-dot(q,q)*.34;c=pow(max(c,0.),vec3(1./2.2));c=mix(vec3(.96,.93,.86),c,fade);gl_FragColor=vec4(c,1.);}`, { t: { value: null }, bl: { value: null }, nzT: { value: noiseTex }, res: { value: new THREE.Vector2() }, sp: { value: 0 }, time: U.uTime, fade: { value: 1 }, tint: { value: new THREE.Color(1, 1, 1) } });
  }
  size(w, h, samples = 4) { this.w = w; this.h = h; this.a.samples = samples; this.a.setSize(w, h); this.b.setSize(w, h); const q = [Math.max(2, w >> 2), Math.max(2, h >> 2)]; this.c.setSize(...q); this.d.setSize(...q); this.q = q; }
  pass(m, t) { this.quad.material = m; this.r.setRenderTarget(t); this.r.render(this.scene, this.cam); }
  render(scene, cam, low) {
    const r = this.r; r.setRenderTarget(this.a); r.render(scene, cam); this.info = { calls: r.info.render.calls, tris: r.info.render.triangles };
    const sa = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
    let src = this.a.texture;
    if (!low) { this.paint.uniforms.t.value = src; this.paint.uniforms.px.value.set(1 / this.w, 1 / this.h); this.paint.uniforms.R.value = Math.max(2.2, (this.h / 1080) * 4.2); this.pass(this.paint, this.b); src = this.b.texture; }
    this.bright.uniforms.t.value = src; this.bright.uniforms.px.value.set(1 / this.w, 1 / this.h); this.pass(this.bright, this.c);
    const bu = this.blur.uniforms; bu.t.value = this.c.texture; bu.d.value.set(1.4 / this.q[0], 0); this.pass(this.blur, this.d); bu.t.value = this.d.texture; bu.d.value.set(0, 1.4 / this.q[1]); this.pass(this.blur, this.c);
    const f = this.final.uniforms; f.t.value = src; f.bl.value = this.c.texture; f.res.value.set(this.w, this.h); this.pass(this.final, null); r.shadowMap.autoUpdate = sa;
  }
}
