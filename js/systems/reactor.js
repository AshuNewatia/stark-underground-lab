// Music-reactive hardware: chest arc reactor, spectrum ring around the platform, plasma sphere in the core tower,
// spectrogram terrain and beat-driven lighting. All of it idles flat when there is no real audio.
import * as THREE from "three";
import { Bars3DVisualizer, SphereVisualizer } from "../vendor/audiowave-visualizers.js";
import { TerrainVisualizer } from "../vendor/audio-terrain3d.js";

export function createReactor({ lab, suitRoot, suitMount, chest, coreTower, glowC, glow2C }) {
  // Chest: radial spectrum after PSCactux's RadialVisualizer (mirrored bands around a bass-pulsing ring), as geometry on the armor.
  const N = 48, quad = new THREE.PlaneGeometry(1, 1); quad.translate(0, 0.5, 0);
  const aux = new THREE.InstancedBufferGeometry(); aux.index = quad.index; aux.setAttribute("position", quad.attributes.position); aux.instanceCount = N;
  const lv = new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2); lv.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < N; i++) lv.setX(i, (i / N) * Math.PI * 2); aux.setAttribute("spoke", lv);
  const ru = { uA: { value: glowC }, uBass: { value: 0 }, uBeat: { value: 0 }, uTime: { value: 0 } };
  const spokes = new THREE.Mesh(aux, new THREE.ShaderMaterial({ uniforms: ru, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: "attribute vec2 spoke; uniform float uBass,uBeat,uTime; varying float h; varying float e; void main(){ float base=.098*(1.+uBass*.3+uBeat*.12); float a=spoke.x+uTime*.25; float l=.006+spoke.y*.15; vec2 p=vec2(position.x*.0075,base+position.y*l); h=position.y; e=spoke.y; vec2 q=vec2(p.x*cos(a)-p.y*sin(a),p.x*sin(a)+p.y*cos(a)); gl_Position=projectionMatrix*modelViewMatrix*vec4(q,0.,1.); }",
    fragmentShader: "uniform vec3 uA; varying float h; varying float e; void main(){ gl_FragColor=vec4(mix(uA,vec3(1.),e*.4)*(1.-h*.75)*(.3+e*1.4),1.); }" }));
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.ShaderMaterial({ uniforms: ru, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec2 p; void main(){ p=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: "uniform vec3 uA; uniform float uBass,uBeat,uTime; varying vec2 p; void main(){ float r=length(p); float g=exp(-r*7.)*(.35+uBass*1.1+uBeat*.6); float w=1.-uBeat; float ring=smoothstep(.05,.0,abs(r-.2-w*.75))*uBeat*.55; float a=atan(p.y,p.x); float ray=pow(.5+.5*cos(a*10.),6.)*exp(-r*5.)*uBass*.5; gl_FragColor=vec4(uA*(g+ring+ray)*smoothstep(1.,.75,r),1.); }" }));
  spokes.frustumCulled = false; const badge = new THREE.Group(); badge.position.copy(chest); badge.add(spokes, halo); suitMount.add(badge);

  const ring = new Bars3DVisualizer({ radius: 2.56, accent: glowC, accent2: glow2C }); ring.group.position.y = 0.02; suitRoot.add(ring.group);
  const sphere = new SphereVisualizer({ radius: 0.52, accent: glowC, accent2: glow2C }); sphere.group.position.y = 2.3; coreTower.add(sphere.group);
  const terrain = new TerrainVisualizer({ halfCols: 40, rows: 40, width: 6.2, depth: 2.9, height: 1.25, accent: glowC }); terrain.object.position.set(4.0, 0.32, -9.2); lab.add(terrain.object);

  return {
    ring, sphere, terrain, badge,
    setVisible(v) { ring.group.visible = terrain.object.visible = spokes.visible = v; },
    update(t, f) {
      for (let i = 0; i < N; i++) { const m = i < N / 2 ? i : N - 1 - i; lv.setY(i, Math.pow(f.bands[Math.floor((m / (N / 2)) * f.bands.length * 0.8)], 1.5)); } lv.needsUpdate = true;
      ru.uBass.value = f.bass; ru.uBeat.value = f.beatPulse; ru.uTime.value = t % 1000;
      if (ring.group.visible) { ring.update(f); terrain.render(f); }
      sphere.update(f); sphere.coreMat.color.copy(glowC); sphere.ringMat.color.copy(glowC);
    },
  };
}
