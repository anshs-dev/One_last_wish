import * as THREE from 'three';

/**
 * Scene1Invitation — Living ambient starlight / warm golden-rose dust motes
 * that shimmer gently on the invitation screen and stay subtly alive as
 * atmospheric depth throughout every subsequent chapter.
 */
export function createAmbientStars(count = 240, sparkleMultiplier = 1.0) {
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const tints = new Float32Array(count * 3);

  const palette = [
    new THREE.Color('#FFF6EC'), // star ivory
    new THREE.Color('#F6E2B8'), // champagne
    new THREE.Color('#F6B6CC'), // petal blush
    new THREE.Color('#E7A99A'), // rose gold
  ];

  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < count; i++) {
    positions[i * 3] = (rand() - 0.5) * 14.0;
    positions[i * 3 + 1] = (rand() - 0.5) * 9.0;
    positions[i * 3 + 2] = -0.5 - rand() * 7.5;

    const bokehChance = rand();
    sizes[i] =
      (bokehChance > 0.88 ? 22 + rand() * 28 : 4.5 + rand() * 11.5) *
      sparkleMultiplier;
    phases[i] = rand() * Math.PI * 2;

    const c = palette[Math.floor(rand() * palette.length)];
    tints[i * 3] = c.r;
    tints[i * 3 + 1] = c.g;
    tints[i * 3 + 2] = c.b;
  }

  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  geo.setAttribute('aTint', new THREE.BufferAttribute(tints, 3));

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: 1 },
      uOpacity: { value: 0.78 },
      uEnergy: { value: 0.2 },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aPhase;
      attribute vec3 aTint;
      varying vec3 vColor;
      varying float vAlpha;
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uEnergy;

      void main() {
        vec3 pos = position;
        pos.y += sin(uTime * 0.28 + aPhase) * 0.22;
        pos.x += cos(uTime * 0.20 + aPhase * 1.3) * 0.16;

        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mv;

        float twinkle = 0.55 + 0.45 * sin(uTime * (0.9 + fract(aPhase) * 1.4) + aPhase * 3.0);
        float distAtt = clamp(7.5 / max(-mv.z, 1.5), 0.45, 2.2);
        gl_PointSize = aSize * uPixelRatio * distAtt * (0.88 + 0.18 * twinkle + uEnergy * 0.18);

        vColor = aTint;
        vAlpha = mix(0.28, 0.92, twinkle) * (aSize > 20.0 ? 0.24 : 0.78);
      }
    `,
    fragmentShader: /* glsl */ `
      precision mediump float;
      varying vec3 vColor;
      varying float vAlpha;
      uniform float uOpacity;

      void main() {
        vec2 d = gl_PointCoord - 0.5;
        float r = length(d) * 2.0;
        if (r > 1.0) discard;
        // Soft optical airy glow without hard circle edge
        float core = exp(-r * r * 7.5);
        float halo = pow(1.0 - r, 2.4) * 0.48;
        float strength = core + halo;
        gl_FragColor = vec4(vColor * strength, strength * vAlpha * uOpacity);
      }
    `,
  });

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 1;

  return {
    mesh: points,
    update({ time, pixelRatio, opacity, energy }) {
      mat.uniforms.uTime.value = time;
      mat.uniforms.uPixelRatio.value = pixelRatio;
      mat.uniforms.uOpacity.value = opacity;
      mat.uniforms.uEnergy.value = energy;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}
