import * as THREE from 'three';

/**
 * Scene3HeartHands — The visual spectacle of Phase 1.
 *
 * Loads the anatomically sculpted 3D two-hand heart gesture (🫶) drone-light
 * point cloud (`heart-hands.bin`) and seamlessly morphs real blooming flowers
 * from Scene 2 into thousands of swirling rose-gold, champagne, blush, and
 * warm-ivory lights that assemble into BOTH recognizable human hands!
 *
 * Inside the heart-shaped negative space, "Anshu" writes itself stroke-by-stroke
 * in glowing calligraphic light-ink + shimmering stardust particles.
 *
 * Total draw calls: 3 (drone cloud + calligraphy ribbon + calligraphy sparks)
 */

function makeRng(seed = 202703) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export async function loadHeartHandsAssets() {
  const [packMod, scriptRes] = await Promise.all([
    import('../assets/heartHandsPack.js'),
    fetch('./assets/anshu-script.json'),
  ]);
  if (!scriptRes.ok) throw new Error(`anshu-script.json failed: ${scriptRes.status}`);

  const b64 = packMod.HEART_HANDS_B64;
  const binaryStr = atob(b64);
  const bytes = new Uint8Array(binaryStr.length);
  for (let i = 0; i < binaryStr.length; i++) {
    bytes[i] = binaryStr.charCodeAt(i);
  }
  const buf = bytes.buffer;
  const magic = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  if (magic !== 'HND1') throw new Error(`Invalid heart-hands binary header: ${magic}`);
  const count = new DataView(buf).getUint32(4, true);
  const floats = new Float32Array(buf, 8, count * 6);
  const scriptJson = await scriptRes.json();

  return {
    count,
    data: floats,
    strokes: scriptJson.strokes || [],
  };
}

export function createHeartHandsScene({ assets, flowerOrigins, flowerColors, preset }) {
  const rng = makeRng(20271231);
  const group = new THREE.Group();

  const maxCount = Math.min(assets.count, preset.handParticles);
  const src = assets.data;
  const fCount = Math.max(1, Math.floor(flowerOrigins.length / 3));

  const targetPos = new Float32Array(maxCount * 3);
  const originPos = new Float32Array(maxCount * 3);
  const originCol = new Float32Array(maxCount * 3);
  const targetCol = new Float32Array(maxCount * 3);
  const meta = new Float32Array(maxCount * 4); // rim, alpha, delay, phase

  // Curated luminous drone-show palette:
  // warm white core, champagne gold, rose gold, soft blush pink
  const cIvory = new THREE.Color('#FFF6EC');
  const cChampagne = new THREE.Color('#F6E0B4');
  const cRoseGold = new THREE.Color('#E8A69B');
  const cSoftPink = new THREE.Color('#F5AFC5');
  const cWarmBlush = new THREE.Color('#FBE0E6');
  const tmp = new THREE.Color();

  for (let i = 0; i < maxCount; i++) {
    const s = i * 6;
    const tx = src[s];
    const ty = src[s + 1];
    const tz = src[s + 2];
    const rim = src[s + 3];
    const role = src[s + 4];
    const alpha = src[s + 5];

    targetPos[i * 3] = tx;
    targetPos[i * 3 + 1] = ty;
    targetPos[i * 3 + 2] = tz;

    // Origin from real blooming flower clusters (creates authentic flower->spark morph!)
    const fi = Math.floor(rng() * fCount) * 3;
    const ox = flowerOrigins[fi] + (rng() - 0.5) * 0.55;
    const oy = flowerOrigins[fi + 1] + (rng() - 0.5) * 0.55;
    const oz = flowerOrigins[fi + 2] + (rng() - 0.5) * 0.65;
    originPos[i * 3] = ox;
    originPos[i * 3 + 1] = oy;
    originPos[i * 3 + 2] = oz;

    originCol[i * 3] = flowerColors[fi] ?? 0.92;
    originCol[i * 3 + 1] = flowerColors[fi + 1] ?? 0.52;
    originCol[i * 3 + 2] = flowerColors[fi + 2] ?? 0.68;

    // Assign rich drone color gradient based on anatomical role & silhouette rim!
    if (role === 5.0) {
      // Sparse atmospheric halo dust around hands
      tmp.copy(cChampagne).lerp(cSoftPink, rng() * 0.5);
    } else if (role === 1.0 || role === 3.0) {
      // Hero index fingers & thumbs outlining the heart negative space!
      // Luminous champagne-ivory highlights along the heart inner edge
      tmp.copy(cRoseGold).lerp(cIvory, 0.35 + rim * 0.55);
      if (rng() > 0.72) tmp.lerp(cChampagne, 0.55);
    } else if (role === 2.0) {
      // Middle, ring, pinky fingers — delicate rose-gold & soft pink harmony
      tmp.copy(cSoftPink).lerp(cRoseGold, 0.42 + rng() * 0.25);
      tmp.lerp(cWarmBlush, rim * 0.42);
    } else {
      // Palms & wrists — warm rose gold fading to soft twilight blush
      tmp.copy(cRoseGold).lerp(cChampagne, rng() * 0.28);
      tmp.lerp(cWarmBlush, rim * 0.34);
    }

    targetCol[i * 3] = tmp.r;
    targetCol[i * 3 + 1] = tmp.g;
    targetCol[i * 3 + 2] = tmp.b;

    // Stagger arrival naturally: heart-rim fingers/thumbs lock slightly earlier,
    // palms & outer wrists swirl gracefully in right behind them!
    const distFromCenter = Math.hypot(tx, ty);
    const delay = Math.min(
      0.42,
      Math.max(0.0, (role === 1.0 || role === 3.0 ? 0.0 : 0.08) + distFromCenter * 0.052 + rng() * 0.14)
    );
    meta[i * 4] = rim;
    meta[i * 4 + 1] = alpha;
    meta[i * 4 + 2] = delay;
    meta[i * 4 + 3] = rng() * Math.PI * 2;
  }

  const handGeo = new THREE.BufferGeometry();
  handGeo.setAttribute('position', new THREE.BufferAttribute(targetPos, 3));
  handGeo.setAttribute('aOrigin', new THREE.BufferAttribute(originPos, 3));
  handGeo.setAttribute('aOriginCol', new THREE.BufferAttribute(originCol, 3));
  handGeo.setAttribute('aTargetCol', new THREE.BufferAttribute(targetCol, 3));
  handGeo.setAttribute('aMeta', new THREE.BufferAttribute(meta, 4));

  const handMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uAssemble: { value: 0 },    // 0 = flowers/origin, 1 = complete hands formation
      uVisibility: { value: 0 },  // smooth fade in right as flowers begin releasing
      uPixelRatio: { value: 1 },
      uScaleMult: { value: preset.sparkleMultiplier || 1.0 },
      uEnergy: { value: 0.2 },
      uSwell: { value: 0.0 },
      uPulseWave: { value: 0.0 }, // subtle ripple radiating from touching fingertips!
      uPointer: { value: new THREE.Vector2(0, 0) },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aOrigin;
      attribute vec3 aOriginCol;
      attribute vec3 aTargetCol;
      attribute vec4 aMeta; // x=rim, y=alpha, z=delay, w=phase

      varying vec3 vColor;
      varying float vAlpha;
      varying float vTwinkle;
      varying float vRim;

      uniform float uTime;
      uniform float uAssemble;
      uniform float uVisibility;
      uniform float uPixelRatio;
      uniform float uScaleMult;
      uniform float uEnergy;
      uniform float uSwell;
      uniform float uPulseWave;
      uniform vec2 uPointer;

      void main() {
        float rim = aMeta.x;
        float baseAlpha = aMeta.y;
        float delay = aMeta.z;
        float ph = aMeta.w;

        // Per-particle staggered ease into exact hand anatomy!
        float localP = clamp((uAssemble - delay * 0.65) / max(0.32, 1.0 - delay * 0.65), 0.0, 1.0);
        // Smooth cubic-quintic romantic settle
        float eased = localP * localP * localP * (localP * (localP * 6.0 - 15.0) + 10.0);

        // Swirling helical vortex arc in flight — peaks gracefully mid-transition!
        float flight = sin(eased * 3.14159265);
        vec3 mid = mix(aOrigin, position, eased);

        float swirlAngle = flight * (1.85 + 1.45 * fract(ph * 3.1)) * (ph > 3.1415 ? 1.0 : -1.0);
        float cs = cos(swirlAngle), sn = sin(swirlAngle);
        vec2 sw = mat2(cs, -sn, sn, cs) * mid.xy;
        mid.x = mix(mid.x, sw.x, flight * 0.72);
        mid.y = mix(mid.y, sw.y, flight * 0.72);

        // Organic silk-ribbon float turbulence during vortex flight
        mid.x += sin(uTime * 1.1 + ph * 2.3 + mid.y * 0.9) * 0.42 * flight;
        mid.y += cos(uTime * 0.9 + ph * 1.7 + mid.x * 0.9) * 0.34 * flight;
        mid.z += sin(uTime * 1.3 + ph * 3.4) * 0.85 * flight;

        // Once formed: tender living breathing & microscopic drone hover!
        float breath = 1.0 + (0.012 * sin(uTime * 1.12) + uEnergy * 0.014) * eased;
        mid *= mix(1.0, breath, eased);
        float hover = 0.011 * eased;
        mid.x += sin(uTime * 1.25 + ph) * hover;
        mid.y += cos(uTime * 1.08 + ph * 1.3) * hover;
        mid.z += sin(uTime * 0.92 + ph * 2.1) * hover * 0.9;

        // Delicate magnetic warmth response when cursor drifts nearby (subtle!)
        float ptrDist = length(mid.xy - uPointer * vec2(3.6, 2.2));
        float ptrWave = exp(-ptrDist * ptrDist * 0.85) * 0.09 * eased;
        mid.z += ptrWave;

        vec4 mv = modelViewMatrix * vec4(mid, 1.0);
        gl_Position = projectionMatrix * mv;

        // Individual synchronized drone twinkling (gentle, never strobing!)
        float tw = 0.62 + 0.38 * sin(uTime * (1.35 + fract(ph) * 2.4) + ph * 5.7);
        // Radiating golden pulse ring when formation completes or music swells
        float dHeart = length(position.xy - vec2(0.0, 0.08));
        float ring = exp(-pow(dHeart - uPulseWave * 3.8, 2.0) * 6.5) * uPulseWave * (1.0 - uPulseWave * 0.7);
        float sparkle = tw + ring * 0.85 + uSwell * 0.25;

        // Point sizing: tiny crisp glowing drone lights with delicate perspective
        float distAtt = clamp(7.4 / max(-mv.z, 2.0), 0.58, 1.65);
        float baseSize = mix(4.6, 9.8, rim * 0.72 + fract(ph * 7.3) * 0.28);
        // Slightly larger fiery sparks while mid-flight, sharpening into pinpoint drones as they lock!
        float flightBoost = 1.0 + flight * 0.42 + ptrWave * 1.8;
        gl_PointSize = baseSize * uScaleMult * uPixelRatio * distAtt * flightBoost * (0.86 + 0.24 * sparkle);

        vColor = mix(aOriginCol, aTargetCol, smoothstep(0.18, 0.92, eased));
        // Warm white incandescent core glow on silhouette rim & wave crest
        vColor = mix(vColor, vec3(1.0, 0.96, 0.90), clamp(rim * 0.34 * eased + ring * 0.55, 0.0, 0.82));
        vAlpha = baseAlpha * uVisibility * mix(0.45, 0.96, tw) * mix(0.75, 1.0, rim);
        vTwinkle = clamp(sparkle, 0.0, 1.5);
        vRim = rim;
      }
    `,
    fragmentShader: /* glsl */ `
      precision mediump float;
      varying vec3 vColor;
      varying float vAlpha;
      varying float vTwinkle;
      varying float vRim;

      void main() {
        vec2 d = gl_PointCoord - 0.5;
        float r = length(d) * 2.0;
        if (r > 1.0) discard;

        // Optical dual-halo drone light: sharp warm core + velvety airy scatter!
        float core = exp(-r * r * 14.0);
        float halo = pow(1.0 - r, 2.8) * 0.42;
        // Subtle 4-point diffraction star glint on brightest silhouette lights
        float glint = (exp(-abs(d.x) * 18.0) * exp(-abs(d.y) * 5.0)
                     + exp(-abs(d.y) * 18.0) * exp(-abs(d.x) * 5.0)) * 0.16 * vRim * step(0.82, vTwinkle);

        float strength = core + halo + glint;
        vec3 col = vColor * (0.85 + 0.55 * core) + vec3(1.0, 0.97, 0.92) * core * 0.45;
        gl_FragColor = vec4(col * strength, strength * vAlpha);
      }
    `,
  });

  const handPoints = new THREE.Points(handGeo, handMat);
  handPoints.frustumCulled = false;
  handPoints.renderOrder = 6;
  group.add(handPoints);

  // -------------------------------------------------------------------------
  // "Anshu" Calligraphic Light Script — nested right inside the heart cavity!
  // -------------------------------------------------------------------------
  const scriptScale = 0.88;
  const scriptOffsetY = 0.08;
  const scriptOffsetZ = 0.16;

  // Flatten strokes into LineSegments with cumulative normalized draw order [0..1]
  const linePos = [];
  const lineOrder = [];
  const sparkPos = [];
  const sparkOrder = [];
  const sparkPhase = [];

  const totalSegs = assets.strokes.reduce((acc, s) => acc + Math.max(0, s.length - 1), 0) || 1;
  let segCursor = 0;

  for (const stroke of assets.strokes) {
    for (let i = 0; i < stroke.length - 1; i++) {
      const [x0, y0] = stroke[i];
      const [x1, y1] = stroke[i + 1];
      const u0 = segCursor / totalSegs;
      const u1 = (segCursor + 1) / totalSegs;

      linePos.push(
        x0 * scriptScale, y0 * scriptScale + scriptOffsetY, scriptOffsetZ,
        x1 * scriptScale, y1 * scriptScale + scriptOffsetY, scriptOffsetZ
      );
      lineOrder.push(u0, u1);
      segCursor++;
    }
  }

  // Dense stardust beads nestled along the calligraphy path
  const desiredSparks = preset.anshuParticles;
  const flatPts = [];
  for (const stroke of assets.strokes) {
    for (let i = 0; i < stroke.length; i++) flatPts.push(stroke[i]);
  }
  const nFlat = Math.max(1, flatPts.length);
  for (let i = 0; i < desiredSparks; i++) {
    const f = i / desiredSparks;
    const idx = Math.min(nFlat - 1, Math.floor(f * nFlat));
    const [px, py] = flatPts[idx];
    const jitter = 0.011;
    sparkPos.push(
      px * scriptScale + (rng() - 0.5) * jitter,
      py * scriptScale + scriptOffsetY + (rng() - 0.5) * jitter,
      scriptOffsetZ + (rng() - 0.5) * 0.04
    );
    sparkOrder.push(f);
    sparkPhase.push(rng() * Math.PI * 2);
  }

  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(linePos, 3));
  lineGeo.setAttribute('aOrder', new THREE.Float32BufferAttribute(lineOrder, 1));
  const lineMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uWrite: { value: 0 },
      uOpacity: { value: 0 },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute float aOrder;
      varying float vOrder;
      void main() {
        vOrder = aOrder;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision mediump float;
      varying float vOrder;
      uniform float uWrite;
      uniform float uOpacity;
      uniform float uTime;
      void main() {
        if (vOrder > uWrite) discard;
        // Bright molten-ivory nib gliding right at the writing tip!
        float tip = smoothstep(uWrite - 0.08, uWrite, vOrder) * step(uWrite, 0.995);
        float glow = 0.85 + 0.15 * sin(uTime * 1.4 - vOrder * 8.0);
        vec3 col = mix(vec3(1.0, 0.93, 0.80), vec3(1.0, 0.99, 0.95), tip);
        gl_FragColor = vec4(col * (1.05 + tip * 0.95), uOpacity * glow * 0.72);
      }
    `,
  });
  const anshuLine = new THREE.LineSegments(lineGeo, lineMat);
  anshuLine.frustumCulled = false;
  anshuLine.renderOrder = 7;
  group.add(anshuLine);

  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.Float32BufferAttribute(sparkPos, 3));
  sparkGeo.setAttribute('aOrder', new THREE.Float32BufferAttribute(sparkOrder, 1));
  sparkGeo.setAttribute('aPhase', new THREE.Float32BufferAttribute(sparkPhase, 1));
  const sparkMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uWrite: { value: 0 },
      uOpacity: { value: 0 },
      uTime: { value: 0 },
      uPixelRatio: { value: 1 },
      uScaleMult: { value: preset.sparkleMultiplier || 1.0 },
    },
    vertexShader: /* glsl */ `
      attribute float aOrder;
      attribute float aPhase;
      varying float vAlpha;
      varying vec3 vColor;
      uniform float uWrite;
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uScaleMult;

      void main() {
        float written = smoothstep(aOrder - 0.03, aOrder + 0.015, uWrite);
        float nib = smoothstep(uWrite - 0.09, uWrite, aOrder) * step(aOrder, uWrite + 0.02) * step(uWrite, 0.995);

        vec3 p = position;
        // Delicate shimmer float
        p.x += sin(uTime * 1.4 + aPhase) * 0.008;
        p.y += cos(uTime * 1.2 + aPhase * 1.3) * 0.010;

        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;

        float tw = 0.68 + 0.32 * sin(uTime * 2.2 + aPhase * 4.0);
        float distAtt = clamp(7.2 / max(-mv.z, 2.0), 0.6, 1.6);
        gl_PointSize = (6.8 + fract(aPhase) * 5.2 + nib * 6.5) * uScaleMult * uPixelRatio * distAtt * written;

        vColor = mix(vec3(1.0, 0.90, 0.78), vec3(1.0, 0.98, 0.95), 0.45 + 0.45 * tw + nib * 0.35);
        vAlpha = written * (0.48 + 0.52 * tw + nib * 0.6);
      }
    `,
    fragmentShader: /* glsl */ `
      precision mediump float;
      varying float vAlpha;
      varying vec3 vColor;
      uniform float uOpacity;

      void main() {
        float r = length(gl_PointCoord - 0.5) * 2.0;
        if (r > 1.0) discard;
        float core = exp(-r * r * 11.0);
        float halo = pow(1.0 - r, 2.4) * 0.45;
        float s = core + halo;
        gl_FragColor = vec4(vColor * s * 1.12, s * vAlpha * uOpacity);
      }
    `,
  });
  const anshuSparks = new THREE.Points(sparkGeo, sparkMat);
  anshuSparks.frustumCulled = false;
  anshuSparks.renderOrder = 8;
  group.add(anshuSparks);

  // Subtle internal pulse wave timer triggered softly when formation locks
  let pulseTriggered = false;
  let pulseAge = 99;

  return {
    group,
    /** Adjust particle draw count dynamically if AdaptiveQuality steps down! */
    setParticleBudget(count) {
      handGeo.setDrawRange(0, Math.max(2500, Math.min(maxCount, count)));
    },
    update({
      time,
      deltaSec,
      assemble,
      visibility,
      anshuWrite,
      anshuOpacity,
      pixelRatio,
      energy,
      swell,
      pointerX,
      pointerY,
      targetYOffset,
      targetScale,
    }) {
      if (assemble > 0.94 && !pulseTriggered) {
        pulseTriggered = true;
        pulseAge = 0;
      } else if (assemble < 0.7) {
        pulseTriggered = false;
      }
      if (pulseAge < 3.0) {
        pulseAge += deltaSec;
      }
      const pulseWave = pulseAge < 2.6 ? pulseAge / 2.6 : 0;

      // Subtle living 3D orientation reacting softly to cursor/tilt
      group.rotation.y = pointerX * 0.14 + Math.sin(time * 0.28) * 0.032;
      group.rotation.x = -pointerY * 0.09 + Math.cos(time * 0.24) * 0.018;
      group.position.y = targetYOffset + Math.sin(time * 0.55) * 0.035;
      group.scale.setScalar(targetScale);

      const u = handMat.uniforms;
      u.uTime.value = time;
      u.uAssemble.value = assemble;
      u.uVisibility.value = visibility;
      u.uPixelRatio.value = pixelRatio;
      u.uEnergy.value = energy;
      u.uSwell.value = swell;
      u.uPulseWave.value = pulseWave;
      u.uPointer.value.set(pointerX, pointerY);

      lineMat.uniforms.uWrite.value = anshuWrite;
      lineMat.uniforms.uOpacity.value = anshuOpacity;
      lineMat.uniforms.uTime.value = time;

      sparkMat.uniforms.uWrite.value = anshuWrite;
      sparkMat.uniforms.uOpacity.value = anshuOpacity;
      sparkMat.uniforms.uTime.value = time;
      sparkMat.uniforms.uPixelRatio.value = pixelRatio;

      group.visible = visibility > 0.005;
    },
    dispose() {
      handGeo.dispose();
      handMat.dispose();
      lineGeo.dispose();
      lineMat.dispose();
      sparkGeo.dispose();
      sparkMat.dispose();
    },
  };
}
