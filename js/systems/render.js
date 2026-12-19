// Rendering layer on top of the existing renderer/composer: planar floor reflections, a combined FXAA + grade + vignette
// output pass, half-resolution bloom and an adaptive-resolution governor. No second context, no second loop.
import * as THREE from "three";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";

/** Mirror camera maths follow three.js' own Reflector (MIT); blur and fresnel live in the floor material itself. */
export class FloorReflection {
  constructor(renderer, scene, floor, scale = 0.4) {
    const floorMat = floor.material; this.floor = floor;
    this.renderer = renderer; this.scene = scene; this.scale = scale; this.enabled = true; this.camera = new THREE.PerspectiveCamera(); this.hide = []; this.show = []; this.frame = 0; this.every = 2;
    this.target = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.u = { tMirror: { value: this.target.texture }, mMirror: { value: new THREE.Matrix4() }, uMirror: { value: 0 } };
    floorMat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader = "uniform mat4 mMirror; varying vec4 vMir; varying vec3 vMW;\n" + s.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\n vec4 mw = modelMatrix * vec4(transformed, 1.); vMW = mw.xyz; vMir = mMirror * mw;");
      s.fragmentShader = "uniform sampler2D tMirror; uniform float uMirror; varying vec4 vMir; varying vec3 vMW;\n" + s.fragmentShader.replace("#include <dithering_fragment>", `#include <dithering_fragment>
        gl_FragColor.rgb /= 1. + max(0., dot(gl_FragColor.rgb, vec3(.333)) - .25) * 2.2; // knee: no blown-out lamp puddles
        if (uMirror > 0.) {
          vec3 V = normalize(cameraPosition - vMW); float fr = 0.17 + 0.62 * pow(1. - max(V.y, 0.), 3.2);
          vec2 q = vMir.xy / vMir.w; vec2 id = floor(vMW.xz * 1.3333 + .5);
          q += (fract(sin(vec2(dot(id, vec2(12.9, 78.2)), dot(id, vec2(39.3, 11.1)))) * 43758.5) - .5) * .0022; // each tile sits a hair off level
          vec3 r = vec3(0.); for (int i = -3; i <= 3; i++) { float k = float(i); r += texture2D(tMirror, q + vec2(0., k * .0062), .9).rgb * (.25 - abs(k) * .0625 + .0357); } // glossy floors smear vertically
          float wear = .82 + .18 * sin(vMW.x * 1.7 + sin(vMW.z * 2.3) * 1.4);
          gl_FragColor.rgb += min(r, vec3(1.3)) * fr * uMirror * wear * smoothstep(.0, .012, dot(diffuseColor.rgb, vec3(.333)));
        }`);
    };
  }
  resize(w, h) { this.target.setSize(Math.max(64, Math.round(w * this.scale)), Math.max(64, Math.round(h * this.scale))); }
  render(cam) {
    this.u.uMirror.value = this.enabled ? 1 : 0; if (!this.enabled || this.frame++ % this.every) return;
    const c = this.camera, p = cam.position, e = cam.matrixWorld; cam.updateMatrixWorld();
    const look = new THREE.Vector3(0, 0, -1).transformDirection(e), up = new THREE.Vector3(0, 1, 0).transformDirection(e);
    c.position.set(p.x, -p.y, p.z); c.up.set(up.x, -up.y, up.z); c.lookAt(p.x + look.x, -(p.y + look.y), p.z + look.z);
    c.near = cam.near; c.far = 45; c.aspect = cam.aspect; c.fov = cam.fov; c.updateProjectionMatrix(); c.updateMatrixWorld(); c.matrixWorldInverse.copy(c.matrixWorld).invert();
    this.u.mMirror.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    const hid = this.hide.concat(this.floor).filter((o) => o.visible); hid.forEach((o) => { o.visible = false; }); this.show.forEach((o) => { o.visible = true; });
    const prev = this.renderer.getRenderTarget(); this.renderer.setRenderTarget(this.target); this.renderer.clear(); this.renderer.render(this.scene, c); this.renderer.setRenderTarget(prev);
    hid.forEach((o) => { o.visible = true; }); this.show.forEach((o) => { o.visible = false; });
  }
}

export function createOutputPass() {
  return new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uPx: { value: new THREE.Vector2(1 / 1920, 1 / 1080) }, uTime: { value: 0 }, uBeat: { value: 0 } },
    vertexShader: "varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 uPx; uniform float uTime,uBeat; varying vec2 vUv;
      float L(vec3 c){ return dot(min(c,vec3(1.)),vec3(.299,.587,.114)); }
      void main(){
        vec3 m=texture2D(tDiffuse,vUv).rgb; // FXAA (Lottes, console variant)
        float nw=L(texture2D(tDiffuse,vUv+vec2(-.5,-.5)*uPx).rgb),ne=L(texture2D(tDiffuse,vUv+vec2(.5,-.5)*uPx).rgb),sw=L(texture2D(tDiffuse,vUv+vec2(-.5,.5)*uPx).rgb),se=L(texture2D(tDiffuse,vUv+vec2(.5,.5)*uPx).rgb),lm=L(m);
        float lo=min(lm,min(min(nw,ne),min(sw,se))),hi=max(lm,max(max(nw,ne),max(sw,se))); vec3 c=m;
        if(hi-lo>max(.035,hi*.1)){ vec2 d=vec2(-((nw+ne)-(sw+se)),(nw+sw)-(ne+se)); float rd=max((nw+ne+sw+se)*.03125,.0078); d=clamp(d/(min(abs(d.x),abs(d.y))+rd),-8.,8.)*uPx;
          vec3 a=.5*(texture2D(tDiffuse,vUv+d*(1./3.-.5)).rgb+texture2D(tDiffuse,vUv+d*(2./3.-.5)).rgb); vec3 b=a*.5+.25*(texture2D(tDiffuse,vUv-d*.5).rgb+texture2D(tDiffuse,vUv+d*.5).rgb); float lb=L(b); c=(lb<lo||lb>hi)?a:b; }
        c=pow(max(c,0.),vec3(.86)); c=mix(vec3(L(c)),c,1.08);              // lift the crushed shadows, keep the palette
        vec2 q=vUv-.5; c*=1.-smoothstep(.36,.86,length(q*vec2(1.,.92)))*(.62-uBeat*.05);
        c+=(fract(sin(dot(gl_FragCoord.xy+mod(uTime,7.)*61.,vec2(12.9898,78.233)))*43758.5453)-.5)*.012; // dither/grain, hides banding
        gl_FragColor=vec4(c,1.);
      }`,
  });
}

/** Keeps the frame budget by trading reflections and resolution; climbs back when there is headroom again. */
export class Governor {
  // level 0 = best
  static TABLE = [{ px: 1, refl: 0.5, every: 1 }, { px: 1, refl: 0.4, every: 2 }, { px: 0.88, refl: 0.35, every: 2 }, { px: 0.78, refl: 0.3, every: 3 }, { px: 0.68, refl: 0.25, every: 3 }, { px: 0.6, refl: 0, every: 9 }];
  constructor(apply) { this.apply = apply; this.mode = "auto"; this.level = 1; this.live = false; this.good = 0; this.patience = 12; this.gaps = []; this.skip = 0; this.bad = 0; this.climbed = false; }
  go(level) { this.level = level; this.good = 0; this.gaps.length = 0; this.skip = 15; this.apply(Governor.TABLE[level]); }
  set(mode) { this.mode = mode; this.patience = 12; this.go({ auto: 1, high: 0, balanced: 2, eco: 4 }[mode] ?? 1); }
  frame(gap, budget) { // gap = real time between presented frames (ms); judged by a trimmed mean so single hitches do not count
    if (!this.live || this.mode !== "auto" || gap > 400) return; if (this.skip > 0) { this.skip--; return; }
    if (this.gaps.push(gap) < 61) return;
    const mid = this.gaps.sort((a, b) => a - b).slice(0, 56).reduce((a, b) => a + b) / 56; this.gaps.length = 0;
    if (mid > budget * 1.12) { this.good = 0; if (++this.bad >= 2 && this.level < 5) { if (this.climbed) { this.patience = Math.min(400, this.patience * 4); this.climbed = false; } this.bad = 0; this.go(this.level + 1); } }
    else { this.bad = 0; if (mid < budget * 1.06 && ++this.good >= this.patience && this.level > 1) { this.climbed = true; this.go(this.level - 1); } }
  }
}
