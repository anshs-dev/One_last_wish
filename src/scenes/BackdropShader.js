import * as THREE from 'three';

/**
 * BackdropShader — Ultra-lightweight single-quad nocturnal atmospheric sky.
 * Creates rich volumetric-feeling rose, plum, and champagne depth with ZERO
 * post-processing cost, complete with anti-banding micro-dither.
 */
export function createBackdrop() {
  const geo = new THREE.PlaneGeometry(2, 2);
  const mat = new THREE.ShaderMaterial({
    depthWrite: false,
    depthTest: false,
    uniforms: {
      uTime: { value: 0 },
      uBloomMix: { value: 0 },   // 0 in Scene 1, 1 in Scene 2 garden
      uHandsMix: { value: 0 },   // 1 when heart hands & Anshu glow
      uWishMix: { value: 0 },    // 1 in Scene 4 serene finale
      uEnergy: { value: 0.2 },
      uMouse: { value: new THREE.Vector2(0, 0) },
      uAspect: { value: 1.77 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.9999, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision mediump float;
      varying vec2 vUv;
      uniform float uTime;
      uniform float uBloomMix;
      uniform float uHandsMix;
      uniform float uWishMix;
      uniform float uEnergy;
      uniform vec2 uMouse;
      uniform float uAspect;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      void main() {
        vec2 p = (vUv - 0.5);
        p.x *= uAspect;

        // Parallax drift on background aura
        vec2 mp = p - uMouse * vec2(0.08 * uAspect, 0.06);

        // Base velvety plum-black sky (richer & warmer than plain black)
        vec3 baseDark = vec3(0.032, 0.016, 0.042);
        vec3 zenith   = vec3(0.018, 0.010, 0.028);
        vec3 col = mix(baseDark, zenith, smoothstep(-0.6, 0.65, p.y));

        // Scene 1 subtle mysterious rose-amber halo behind invitation
        float inviteGlow = exp(-dot(mp * vec2(0.95, 1.25), mp * vec2(0.95, 1.25)) * 2.2);
        col += vec3(0.075, 0.028, 0.058) * inviteGlow * (1.0 - 0.6 * uHandsMix);

        // Scene 2 moonlit conservatory rose-mulberry warmth cradling the blooming vines
        float leftBloom  = exp(-dot(mp - vec2(-0.58 * uAspect * 0.65, -0.05), mp - vec2(-0.58 * uAspect * 0.65, -0.05)) * 1.45);
        float rightBloom = exp(-dot(mp - vec2( 0.58 * uAspect * 0.65,  0.12), mp - vec2( 0.58 * uAspect * 0.65,  0.12)) * 1.35);
        float breathe = 0.92 + 0.08 * sin(uTime * 0.45);
        vec3 bloomCol = vec3(0.16, 0.038, 0.095) * (leftBloom + rightBloom * 0.92) * uBloomMix * breathe;
        // Soft champagne moonlight from top-center
        float moon = exp(-dot(mp - vec2(0.0, 0.38), mp - vec2(0.0, 0.38)) * 2.6);
        bloomCol += vec3(0.09, 0.062, 0.068) * moon * uBloomMix;
        col += bloomCol;

        // Scene 3 & 4 warm incandescent rose-gold halo BEHIND the heart-hands formation
        vec2 handCenter = vec2(0.0, mix(0.02, 0.14, uWishMix));
        vec2 hp = (mp - handCenter) * vec2(0.92, 1.15);
        float hDist = dot(hp, hp);
        float hOuter = exp(-hDist * 1.65);
        float hInner = exp(-hDist * 5.8);
        float pulse = 1.0 + uEnergy * 0.22 + 0.05 * sin(uTime * 1.15);
        vec3 handAura =
          vec3(0.145, 0.048, 0.072) * hOuter +
          vec3(0.095, 0.046, 0.048) * hInner;
        // Subtle darker velvet well right inside the heart for crisp 'Anshu' readability
        float heartWell = exp(-hDist * 14.0) * 0.038;
        col += (handAura * pulse - vec3(heartWell)) * uHandsMix;

        // Subtle cinematic vignette (keeps edges intimate & theatrical)
        float vig = smoothstep(1.38, 0.32, length((vUv - 0.5) * vec2(1.18, 1.08)));
        col *= mix(0.56, 1.0, vig);

        // Micro-dither eliminates 8-bit gradient banding cleanly
        col += (hash(gl_FragCoord.xy + fract(uTime * 0.17)) - 0.5) * (1.2 / 255.0);

        gl_FragColor = vec4(max(col, 0.0), 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;

  return {
    mesh,
    material: mat,
    update({ time, bloomMix, handsMix, wishMix, energy, mouseX, mouseY, aspect }) {
      const u = mat.uniforms;
      u.uTime.value = time;
      u.uBloomMix.value = bloomMix;
      u.uHandsMix.value = handsMix;
      u.uWishMix.value = wishMix;
      u.uEnergy.value = energy;
      u.uMouse.value.set(mouseX, mouseY);
      u.uAspect.value = aspect;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}
