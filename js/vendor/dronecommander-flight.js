// Source: https://github.com/vroby65/DroneCommander @ a0e7b6f (js/drone-commands.js computeArcControls, smoke trail)
// License: MIT, (c) 2025 vroby65 - see licenses/THIRD_PARTY.md
// Changes: computeArcControls verbatim; smoke trail turned into a fading ring buffer class with accent colour
import * as THREE from "three";

// Build a cubic arc in the plane defined by the three path points. Computing
// the circle in 3D keeps vertical and tilted curves circular too, instead of
// reducing them to a parabolic fallback when their X/Z projection is a line.
export const computeArcControls = (startPoint, viaPoint, targetPoint) => {
    const startToVia = viaPoint.clone().sub(startPoint);
    const startToTarget = targetPoint.clone().sub(startPoint);
    const normal = new THREE.Vector3().crossVectors(startToVia, startToTarget);
    const normalLengthSq = normal.lengthSq();
    const pointScale = startToVia.lengthSq() * startToTarget.lengthSq();
    if (pointScale === 0 || normalLengthSq <= pointScale * 1e-12) return null;

    const centerOffset = new THREE.Vector3()
        .crossVectors(startToTarget, normal)
        .multiplyScalar(startToVia.lengthSq())
        .add(
            new THREE.Vector3()
                .crossVectors(normal, startToVia)
                .multiplyScalar(startToTarget.lengthSq())
        )
        .multiplyScalar(1 / (2 * normalLengthSq));
    const center = startPoint.clone().add(centerOffset);
    const tangentAt = point => {
        const radius = point.clone().sub(center);
        if (radius.lengthSq() < 1e-12) return null;
        return new THREE.Vector3().crossVectors(normal, radius).normalize();
    };
    const startTangent = tangentAt(startPoint);
    const endTangent = tangentAt(targetPoint);
    if (!startTangent || !endTangent) return null;

    // A cubic Bezier is at 1/8 P0 + 3/8 P1 + 3/8 P2 + 1/8 P3
    // halfway through. Solve the two tangent lengths so it crosses viaPoint.
    const desired = viaPoint.clone()
        .sub(startPoint.clone().add(targetPoint).multiplyScalar(0.5))
        .multiplyScalar(1 / 0.375);
    const reverseEndTangent = endTangent.clone().multiplyScalar(-1);
    const tangentDot = startTangent.dot(reverseEndTangent);
    const determinant = 1 - tangentDot * tangentDot;
    let startLength;
    let endLength;

    if (Math.abs(determinant) > 1e-6) {
        const startProjection = startTangent.dot(desired);
        const endProjection = reverseEndTangent.dot(desired);
        startLength = (startProjection - tangentDot * endProjection) / determinant;
        endLength = (endProjection - tangentDot * startProjection) / determinant;
    } else {
        const combined = startTangent.clone().add(reverseEndTangent);
        const combinedLengthSq = combined.lengthSq();
        if (combinedLengthSq < 1e-6) return null;
        startLength = desired.dot(combined) / combinedLengthSq;
        endLength = startLength;
    }

    if (!Number.isFinite(startLength) || !Number.isFinite(endLength) || startLength <= 0 || endLength <= 0) {
        return null;
    }

    return {
        controlPoint1: startPoint.clone().add(startTangent.multiplyScalar(startLength)),
        controlPoint2: targetPoint.clone().sub(endTangent.multiplyScalar(endLength))
    };
};

/** Instanced billboard puffs (one draw call for every drone) that age out in the shader. */
export class ExhaustTrail {
  constructor(max, color) {
    this.max = max; this.head = 0;
    const quad = new THREE.PlaneGeometry(2, 2), geo = new THREE.InstancedBufferGeometry();
    geo.index = quad.index; geo.setAttribute("position", quad.attributes.position);
    this.centers = new THREE.InstancedBufferAttribute(new Float32Array(max * 4).fill(-99), 4); // xyz + birth time
    this.centers.setUsage(THREE.DynamicDrawUsage); geo.setAttribute("puffCenter", this.centers); geo.instanceCount = max;
    this.uniforms = { uTime: { value: 0 }, uColor: { value: color } };
    this.mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute vec4 puffCenter; uniform float uTime; varying vec2 cloudUV; varying float seed; varying float life;
        void main() {
          cloudUV = position.xy;
          seed = fract(sin(dot(puffCenter.xyz, vec3(12.9898, 41.473, 78.233))) * 43758.5453);
          life = clamp((uTime - puffCenter.w) / 1.6, 0.0, 1.0);
          vec4 center = modelViewMatrix * vec4(puffCenter.xyz - vec3(0.0, life * 0.25, 0.0), 1.0);
          center.xy += position.xy * (0.035 + life * 0.11) * (0.82 + seed * 0.30) * step(life, 0.999);
          gl_Position = projectionMatrix * center;
        }`,
      fragmentShader: `
        uniform vec3 uColor; varying vec2 cloudUV; varying float seed; varying float life;
        void main() {
          vec2 uv = cloudUV;
          float mottle = sin(uv.x * 13.0 + uv.y * 8.0 + seed * 15.0) * sin(uv.x * 4.0 - uv.y * 14.0 - seed * 9.0);
          float r = length(uv) + 0.11 * mottle;
          float density = (1.0 - smoothstep(0.24, 0.97, r)) * (0.49 + 0.17 * mottle);
          gl_FragColor = vec4(uColor * density * (1.0 - life) * 0.42, 1.0);
        }`,
    }));
    this.mesh.frustumCulled = false;
  }
  emit(x, y, z, t) { this.centers.setXYZW(this.head, x, y, z, t); this.head = (this.head + 1) % this.max; this.centers.needsUpdate = true; }
}
