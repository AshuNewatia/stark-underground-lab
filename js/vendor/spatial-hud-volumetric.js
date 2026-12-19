// Source: https://github.com/nitishhansa1/spatial-hud @ e9985e6 (src/components/VolumetricData.tsx, GridEnvironment.tsx)
// License: MIT, (c) 2026 Nitish - see licenses/THIRD_PARTY.md
// Changes: React/fiber removed; same onBeforeCompile GPU animation; tetrahedra instead of 6x6 spheres, 700 instead of 4000 instances; accent hue; cylinder volume option
import * as THREE from "three";

/** GPU-animated volumetric particle field: animation lives in the vertex shader, nothing is uploaded per frame. */
export class VolumetricData {
  constructor({ count = 700, radius = 1, height = null, size = 0.012, accent }) {
    this.uniforms = { uTime: { value: 0 }, uScan: { value: 0 }, uActiveLimit: { value: count }, uAccent: { value: accent }, uR: { value: radius } };
    const geo = new THREE.TetrahedronGeometry(1, 0), offsets = new Float32Array(count), indices = new Float32Array(count);
    this.mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), count);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / count), theta = Math.PI * (1 + Math.sqrt(5)) * i, r = radius * (0.4 + 0.6 * Math.random());
      if (height) dummy.position.set(r * Math.cos(theta), (Math.random() - 0.5) * height, r * Math.sin(theta));
      else dummy.position.set(r * Math.sin(phi) * Math.cos(theta), r * Math.sin(phi) * Math.sin(theta), r * Math.cos(phi));
      dummy.scale.setScalar(size); dummy.updateMatrix(); this.mesh.setMatrixAt(i, dummy.matrix);
      offsets[i] = Math.random() * Math.PI * 2; indices[i] = i;
    }
    geo.setAttribute("aOffset", new THREE.InstancedBufferAttribute(offsets, 1)); geo.setAttribute("aIndex", new THREE.InstancedBufferAttribute(indices, 1));
    this.mesh.frustumCulled = false;
    this.mesh.material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = `
        uniform float uTime, uScan, uActiveLimit, uR; attribute float aOffset, aIndex;
        varying float vActive, vNormalizedY, vOffset;
        ${shader.vertexShader}`.replace("#include <begin_vertex>", `
        #include <begin_vertex>
        vActive = aIndex < uActiveLimit ? 1.0 : 0.0; vOffset = aOffset;
        vec3 basePos = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        vNormalizedY = (basePos.y / uR + 1.0) * 0.5;
        float scanPulse = 1.0 + uScan * (sin(uTime * 4.0) * 0.06 + 0.05);
        vec3 drift = vec3(sin(uTime * 0.8 + aOffset), cos(uTime * 0.6 + aOffset * 1.3), sin(uTime * 0.7 + aOffset * 0.7)) * 0.05 * uR;
        float vScanDistort = uScan * sin(uTime * 6.0 + aOffset * 2.0) * 0.04 * uR;
        vec3 animatedPos = (basePos + drift + vScanDistort) * scanPulse;
        float currentScale = (1.0 + sin(uTime + aOffset) * 0.4) * (1.0 + uScan * 0.6) * vActive;
        transformed = (instanceMatrix * vec4(transformed * currentScale, 0.0)).xyz + animatedPos;`)
        .replace("#include <project_vertex>", `
        vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
        gl_Position = projectionMatrix * mvPosition;`);
      shader.fragmentShader = `uniform float uTime, uScan; uniform vec3 uAccent; varying float vActive, vNormalizedY, vOffset;
        ${shader.fragmentShader}`.replace("#include <color_fragment>", `
        #include <color_fragment>
        if (vActive < 0.5) discard;
        diffuseColor = vec4(uAccent * (0.55 + sin(uTime + vOffset) * 0.3 + uScan * 0.4) + vNormalizedY * 0.08, 1.0);`);
    };
  }
  update(t, scan) { this.uniforms.uTime.value = t; this.uniforms.uScan.value += (scan - this.uniforms.uScan.value) * 0.1; }
}
