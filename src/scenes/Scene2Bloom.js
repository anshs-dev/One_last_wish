import * as THREE from 'three';

/**
 * Scene2Bloom — Real-time growing botanical conservatory garden.
 *
 * Crafted for both Awwwards cinema quality AND smooth Intel UHD performance
 * (~6 total draw calls, zero shadows, zero multi-pass bloom):
 *  1. Merged vine stems & tendrils (tapered shader growth frontier)
 *  2. Instanced botanical leaves (smooth RGBA canvas mask + unfurling roll!)
 *  3. Instanced pink bougainvillea 3-bract clusters (watercolor veined silk bracts!)
 *  4. Instanced lush camellia blossoms (18 rounded petals in 3 Fibonacci whorls!)
 *  5. Instanced drifting loose silk petals
 *  6. Instanced gossamer butterflies (painted curved wings, stay on outer arches!)
 */

function makeRng(seed = 2027) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// 1. Watercolor papery veined bougainvillea bract texture (RGBA soft silhouette)
// ---------------------------------------------------------------------------
function createBractTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);

  // Soft heart-ovate rounded bract silhouette path
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(128, 246);
  ctx.bezierCurveTo(62, 224, 18, 166, 28, 108);
  ctx.bezierCurveTo(36, 58, 92, 26, 128, 10);
  ctx.bezierCurveTo(164, 26, 220, 58, 228, 108);
  ctx.bezierCurveTo(238, 166, 194, 224, 128, 246);
  ctx.closePath();
  ctx.clip();

  // Translucent watercolor tonal wash (rich throat -> airy blush margin)
  const g = ctx.createRadialGradient(128, 200, 14, 128, 128, 152);
  g.addColorStop(0.0, 'rgba(180, 108, 138, 0.96)');
  g.addColorStop(0.32, 'rgba(232, 182, 205, 0.95)');
  g.addColorStop(0.76, 'rgba(255, 232, 242, 0.92)');
  g.addColorStop(1.0, 'rgba(255, 246, 250, 0.55)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  // Delicate ivory branching papery veins
  ctx.strokeStyle = 'rgba(255, 250, 252, 0.52)';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(128, 242);
  ctx.quadraticCurveTo(128, 130, 128, 16);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(165, 84, 118, 0.22)';
  ctx.lineWidth = 1.6;
  for (let i = 1; i <= 5; i++) {
    const y0 = 220 - i * 34;
    const spread = Math.sin((i / 6.2) * Math.PI) * 84;
    ctx.beginPath();
    ctx.moveTo(128, y0);
    ctx.quadraticCurveTo(128 - spread * 0.52, y0 - 14, 128 - spread, y0 - 44);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(128, y0);
    ctx.quadraticCurveTo(128 + spread * 0.52, y0 - 14, 128 + spread, y0 - 44);
    ctx.stroke();
  }

  // Tiny delicate translucent petal edge glow
  ctx.strokeStyle = 'rgba(255, 238, 246, 0.45)';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// ---------------------------------------------------------------------------
// 2. Smooth rounded silk camellia petal texture (RGBA soft edge fade)
// ---------------------------------------------------------------------------
function createCamelliaPetalTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(64, 124);
  ctx.bezierCurveTo(22, 112, 8, 66, 20, 34);
  ctx.bezierCurveTo(30, 10, 50, 8, 64, 16);
  ctx.bezierCurveTo(78, 8, 98, 10, 108, 34);
  ctx.bezierCurveTo(120, 66, 106, 112, 64, 124);
  ctx.closePath();
  ctx.clip();

  const g = ctx.createRadialGradient(64, 108, 6, 64, 56, 76);
  g.addColorStop(0.0, 'rgba(218, 152, 162, 0.98)');
  g.addColorStop(0.35, 'rgba(250, 218, 226, 0.96)');
  g.addColorStop(0.82, 'rgba(255, 246, 248, 0.94)');
  g.addColorStop(1.0, 'rgba(255, 250, 252, 0.50)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// ---------------------------------------------------------------------------
// 3. Soft botanical leaf RGBA mask with delicate center vein
// ---------------------------------------------------------------------------
function createLeafTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(64, 124);
  ctx.bezierCurveTo(22, 100, 18, 52, 64, 6);
  ctx.bezierCurveTo(110, 52, 106, 100, 64, 124);
  ctx.closePath();
  ctx.clip();

  const g = ctx.createLinearGradient(0, 124, 0, 6);
  g.addColorStop(0.0, 'rgba(130, 160, 145, 0.95)');
  g.addColorStop(0.5, 'rgba(205, 225, 210, 0.96)');
  g.addColorStop(1.0, 'rgba(235, 248, 238, 0.85)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);

  ctx.strokeStyle = 'rgba(255, 255, 245, 0.35)';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(64, 122);
  ctx.lineTo(64, 12);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(180, 220, 195, 0.25)';
  ctx.lineWidth = 1.1;
  for (let i = 1; i <= 4; i++) {
    const y0 = 104 - i * 19;
    const sp = Math.sin((i / 5.2) * Math.PI) * 32;
    ctx.beginPath();
    ctx.moveTo(64, y0);
    ctx.quadraticCurveTo(64 - sp * 0.5, y0 - 6, 64 - sp, y0 - 16);
    ctx.moveTo(64, y0);
    ctx.quadraticCurveTo(64 + sp * 0.5, y0 - 6, 64 + sp, y0 - 16);
    ctx.stroke();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// ---------------------------------------------------------------------------
// 4. Gossamer translucent painted butterfly wing texture (graceful rounded curves!)
// ---------------------------------------------------------------------------
function createButterflyWingTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);

  // Drawn as RIGHT wing pair anchored along x = 6 (left edge = body hinge)
  ctx.save();
  // Forewing (sweeping graceful upper curve)
  ctx.beginPath();
  ctx.moveTo(8, 128);
  ctx.bezierCurveTo(42, 42, 168, 8, 228, 34);
  ctx.bezierCurveTo(252, 48, 240, 108, 178, 126);
  ctx.bezierCurveTo(132, 138, 62, 136, 8, 128);
  ctx.closePath();

  const gf = ctx.createRadialGradient(38, 118, 12, 130, 74, 180);
  gf.addColorStop(0.0, 'rgba(255, 245, 220, 0.96)');
  gf.addColorStop(0.42, 'rgba(246, 182, 204, 0.88)');
  gf.addColorStop(0.84, 'rgba(218, 96, 146, 0.62)');
  gf.addColorStop(1.0, 'rgba(255, 224, 198, 0.08)');
  ctx.fillStyle = gf;
  ctx.fill();

  // Delicate luminous wing veins
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(255, 248, 232, 0.42)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(12, 126);
    ctx.quadraticCurveTo(95 + i * 16, 106 - i * 14, 215 + i * 4, 116 - i * 18);
    ctx.stroke();
  }
  // Tiny pearlescent spots near wing tip
  ctx.fillStyle = 'rgba(255, 250, 236, 0.72)';
  [[192, 44, 5], [212, 56, 4], [218, 76, 3.2]].forEach(([x, y, r]) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();

  // Hindwing (smaller rounded trailing lobe)
  ctx.beginPath();
  ctx.moveTo(8, 130);
  ctx.bezierCurveTo(64, 136, 152, 144, 168, 186);
  ctx.bezierCurveTo(176, 218, 118, 244, 70, 226);
  ctx.bezierCurveTo(34, 212, 14, 174, 8, 130);
  ctx.closePath();

  const gh = ctx.createRadialGradient(28, 140, 8, 96, 186, 125);
  gh.addColorStop(0.0, 'rgba(255, 242, 210, 0.92)');
  gh.addColorStop(0.5, 'rgba(246, 178, 204, 0.80)');
  gh.addColorStop(0.92, 'rgba(218, 102, 148, 0.45)');
  gh.addColorStop(1.0, 'rgba(255, 220, 200, 0.0)');
  ctx.fillStyle = gh;
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// ---------------------------------------------------------------------------
// Smoothly cupped UV-mapped petal card (6x8 smooth curve — zero faceted edges!)
// ---------------------------------------------------------------------------
function createCurvedCardGeometry(width = 0.28, length = 0.36, cup = 0.06, curl = 0.055) {
  const geo = new THREE.PlaneGeometry(width, length, 6, 8);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i); // [-width/2 .. width/2]
    const y = Math.max(0, pos.getY(i) + length * 0.5); // clamp against -1e-17
    const u = Math.max(-1, Math.min(1, x / (width * 0.5)));
    const v = Math.max(0, Math.min(1, y / length));
    const z =
      (1.0 - u * u) * Math.sin(v * Math.PI) * cup -
      Math.pow(v, 2.2) * curl;
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

function createLeafCardGeometry(width = 0.32, length = 0.44) {
  const geo = new THREE.PlaneGeometry(width, length, 4, 6);
  const pos = geo.attributes.position;
  const side = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = Math.max(0, pos.getY(i) + length * 0.5);
    const u = Math.max(-1, Math.min(1, x / (width * 0.5)));
    const v = Math.max(0, Math.min(1, y / length));
    const z = Math.abs(u) * 0.042 - Math.pow(v, 1.8) * 0.085;
    pos.setXYZ(i, x, y, z);
    side[i] = u;
  }
  geo.setAttribute('aLeafSide', new THREE.BufferAttribute(side, 1));
  geo.computeVertexNormals();
  return geo;
}

// ---------------------------------------------------------------------------
// Merge TubeGeometries with curve progress [0..1]
// ---------------------------------------------------------------------------
function buildMergedVines(curves, radii, birthOffsets) {
  const posArr = [];
  const nrmArr = [];
  const progArr = [];
  const radialArr = [];
  const centerArr = [];
  const idxArr = [];
  let vertOffset = 0;

  const tubSeg = 48;
  const radSeg = 7;

  curves.forEach((curve, cIdx) => {
    const baseR = radii[cIdx];
    const birthOff = birthOffsets[cIdx];
    const frames = curve.computeFrenetFrames(tubSeg, false);
    const pts = curve.getSpacedPoints(tubSeg);

    for (let i = 0; i <= tubSeg; i++) {
      const t = i / tubSeg;
      const taper = baseR * (1.0 - 0.74 * Math.pow(t, 0.85));
      const p = pts[i];
      const N = frames.normals[i];
      const B = frames.binormals[i];
      const prog = birthOff + t * (1.0 - birthOff);

      for (let j = 0; j <= radSeg; j++) {
        const ang = (j / radSeg) * Math.PI * 2;
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        const nx = ca * N.x + sa * B.x;
        const ny = ca * N.y + sa * B.y;
        const nz = ca * N.z + sa * B.z;

        posArr.push(p.x + nx * taper, p.y + ny * taper, p.z + nz * taper);
        nrmArr.push(nx, ny, nz);
        centerArr.push(p.x, p.y, p.z);
        progArr.push(prog);
        radialArr.push(t);
      }
    }

    const row = radSeg + 1;
    for (let i = 0; i < tubSeg; i++) {
      for (let j = 0; j < radSeg; j++) {
        const a = vertOffset + i * row + j;
        const b = a + row;
        const c = b + 1;
        const d = a + 1;
        idxArr.push(a, b, d, b, c, d);
      }
    }
    vertOffset += (tubSeg + 1) * row;
  });

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrmArr, 3));
  geo.setAttribute('aCenter', new THREE.Float32BufferAttribute(centerArr, 3));
  geo.setAttribute('aProgress', new THREE.Float32BufferAttribute(progArr, 1));
  geo.setAttribute('aBranchT', new THREE.Float32BufferAttribute(radialArr, 1));
  geo.setIndex(idxArr);
  return geo;
}

function defineVineCurves(branchLimit = 10) {
  const all = [
    {
      radius: 0.056,
      birth: 0.0,
      pts: [
        [-5.6, -3.5, -0.7],
        [-4.25, -1.85, -0.25],
        [-3.65, 0.25, 0.15],
        [-2.75, 1.95, 0.28],
        [-1.05, 2.75, 0.05],
        [0.45, 2.55, -0.25],
      ],
    },
    {
      radius: 0.054,
      birth: 0.04,
      pts: [
        [5.7, -3.3, -0.8],
        [4.3, -1.5, -0.25],
        [3.55, 0.55, 0.2],
        [2.55, 2.15, 0.25],
        [0.85, 2.8, 0.0],
        [-0.55, 2.5, -0.3],
      ],
    },
    {
      radius: 0.042,
      birth: 0.12,
      pts: [
        [-5.4, -2.95, 0.15],
        [-3.65, -2.4, 0.4],
        [-1.95, -2.48, 0.35],
        [-0.65, -2.85, 0.1],
      ],
    },
    {
      radius: 0.042,
      birth: 0.14,
      pts: [
        [5.3, -2.9, 0.1],
        [3.55, -2.25, 0.38],
        [1.85, -2.42, 0.3],
        [0.6, -2.9, 0.05],
      ],
    },
    {
      radius: 0.032,
      birth: 0.22,
      pts: [
        [-3.45, 1.35, 0.25],
        [-2.85, 0.65, 0.45],
        [-2.75, -0.25, 0.48],
        [-2.95, -1.05, 0.38],
      ],
    },
    {
      radius: 0.032,
      birth: 0.24,
      pts: [
        [3.4, 1.45, 0.25],
        [2.85, 0.72, 0.42],
        [2.72, -0.15, 0.45],
        [2.95, -0.95, 0.32],
      ],
    },
    {
      radius: 0.028,
      birth: 0.28,
      pts: [
        [-3.15, 2.55, -0.1],
        [-2.05, 1.9, 0.28],
        [-1.05, 1.78, 0.32],
      ],
    },
    {
      radius: 0.028,
      birth: 0.30,
      pts: [
        [3.1, 2.6, -0.1],
        [2.05, 1.95, 0.25],
        [1.05, 1.82, 0.28],
      ],
    },
    {
      radius: 0.044,
      birth: 0.08,
      pts: [
        [-5.8, -0.8, -1.5],
        [-4.35, 0.75, -1.2],
        [-2.95, 2.15, -1.0],
        [-1.35, 3.05, -0.95],
      ],
    },
    {
      radius: 0.044,
      birth: 0.1,
      pts: [
        [5.8, -0.5, -1.6],
        [4.25, 1.0, -1.25],
        [2.8, 2.25, -1.05],
        [1.15, 3.1, -1.0],
      ],
    },
  ];

  const chosen = all.slice(0, branchLimit);
  return {
    curves: chosen.map(
      (b) => new THREE.CatmullRomCurve3(b.pts.map((p) => new THREE.Vector3(...p)))
    ),
    radii: chosen.map((b) => b.radius),
    births: chosen.map((b) => b.birth),
  };
}

export function createBloomGarden(preset) {
  const rng = makeRng(20270214);
  const group = new THREE.Group();

  const bractTex = createBractTexture();
  const camTex = createCamelliaPetalTexture();
  const leafTex = createLeafTexture();
  const wingTex = createButterflyWingTexture();

  const { curves, radii, births } = defineVineCurves(preset.vineBranches);

  // 1. GROWING VINES (single merged draw call, highp uGrow matched in both shaders!)
  const vineGeo = buildMergedVines(curves, radii, births);
  const vineMat = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uGrow: { value: 0 },
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uSwayAmp: { value: 1 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aCenter;
      attribute float aProgress;
      attribute float aBranchT;
      varying float vProg;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying float vTipGlow;
      uniform highp float uGrow;
      uniform float uTime;
      uniform float uSwayAmp;

      void main() {
        float tipWindow = 0.095;
        float grown = smoothstep(uGrow, max(0.0, uGrow - tipWindow), aProgress);
        float tipGlow = smoothstep(uGrow - 0.075, uGrow, aProgress) * step(aProgress, uGrow + 0.002);

        vec3 spineOffset = position - aCenter;
        float clamped = step(aProgress, uGrow + 0.015);
        vec3 p = aCenter + spineOffset * grown * clamped;

        float sway = sin(uTime * 0.72 + aProgress * 5.2 + aCenter.x * 0.45) * 0.052 * aBranchT * uSwayAmp;
        float swayY = cos(uTime * 0.52 + aProgress * 4.0) * 0.026 * aBranchT * uSwayAmp;
        p.x += sway;
        p.y += swayY;

        vProg = aProgress;
        vTipGlow = tipGlow * clamped;
        vNormal = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vViewPos = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying float vProg;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying float vTipGlow;
      uniform highp float uGrow;
      uniform float uOpacity;

      void main() {
        if (vProg > uGrow + 0.002) discard;

        vec3 N = normalize(vNormal);
        vec3 V = normalize(vViewPos);
        vec3 L = normalize(vec3(0.35, 0.72, 0.55));
        float diff = max(dot(N, L), 0.0);
        float rim = pow(1.0 - max(dot(N, V), 0.0), 2.1);

        vec3 bark = vec3(0.18, 0.11, 0.11);
        vec3 shoot = vec3(0.20, 0.36, 0.26);
        vec3 base = mix(bark, shoot, smoothstep(0.25, 0.92, vProg));

        vec3 col = base * (0.45 + 0.75 * diff) + vec3(0.76, 0.48, 0.58) * rim * 0.36;
        col += vec3(0.98, 0.78, 0.66) * vTipGlow * 0.58;

        float fadeEdge = smoothstep(uGrow + 0.002, uGrow - 0.025, vProg);
        gl_FragColor = vec4(col, fadeEdge * uOpacity);
      }
    `,
  });
  const vineMesh = new THREE.Mesh(vineGeo, vineMat);
  vineMesh.frustumCulled = false;
  group.add(vineMesh);

  // 2. UNFOLDING BOTANICAL LEAVES (smooth RGBA cutout mask + lateral unroll!)
  const leafGeo = createLeafCardGeometry(0.36, 0.50);
  const leafCount = preset.leafCount;
  const leafBirth = new Float32Array(leafCount);
  const leafSeed = new Float32Array(leafCount);
  const leafTint = new Float32Array(leafCount * 3);
  const leafMesh = new THREE.InstancedMesh(leafGeo, null, leafCount);
  const dummy = new THREE.Object3D();
  const leafPal = [
    new THREE.Color('#2E5942'),
    new THREE.Color('#39694F'),
    new THREE.Color('#244736'),
    new THREE.Color('#3D5D49'),
  ];

  for (let i = 0; i < leafCount; i++) {
    const cIdx = i % curves.length;
    const t = 0.08 + rng() * 0.88;
    const p = curves[cIdx].getPointAt(t);
    const tang = curves[cIdx].getTangentAt(t);
    const side = rng() > 0.5 ? 1 : -1;
    dummy.position.copy(p).add(
      new THREE.Vector3((rng() - 0.5) * 0.14, (rng() - 0.5) * 0.14, (rng() - 0.5) * 0.16)
    );
    const upAngle = Math.atan2(tang.y, tang.x) + side * (0.65 + rng() * 0.65);
    dummy.rotation.set(
      (rng() - 0.5) * 0.65,
      (rng() - 0.5) * 0.72,
      upAngle - Math.PI * 0.5
    );
    const s = 0.68 + rng() * 0.75;
    dummy.scale.set(s, s * (0.9 + rng() * 0.25), s);
    dummy.updateMatrix();
    leafMesh.setMatrixAt(i, dummy.matrix);

    leafBirth[i] = Math.min(0.86, births[cIdx] + t * (1.0 - births[cIdx]) + 0.03);
    leafSeed[i] = rng() * Math.PI * 2;
    const lc = leafPal[Math.floor(rng() * leafPal.length)];
    leafTint[i * 3] = lc.r;
    leafTint[i * 3 + 1] = lc.g;
    leafTint[i * 3 + 2] = lc.b;
  }
  leafGeo.setAttribute('aBirth', new THREE.InstancedBufferAttribute(leafBirth, 1));
  leafGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(leafSeed, 1));
  leafGeo.setAttribute('aTint', new THREE.InstancedBufferAttribute(leafTint, 3));

  const leafMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: true,
    uniforms: {
      uMap: { value: leafTex },
      uGrow: { value: 0 },
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uSwayAmp: { value: 1 },
    },
    vertexShader: /* glsl */ `
      attribute float aBirth;
      attribute float aSeed;
      attribute vec3 aTint;
      attribute float aLeafSide;
      varying vec2 vUv;
      varying vec3 vColor;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying float vBloom;
      uniform float uGrow;
      uniform float uTime;
      uniform float uSwayAmp;

      void main() {
        float life = clamp((uGrow - aBirth) / 0.16, 0.0, 1.0);
        float ease = 1.0 - pow(1.0 - life, 3.0);

        vec3 p = position;
        float roll = (1.0 - ease) * 1.15;
        float absS = abs(aLeafSide);
        p.x *= mix(0.24, 1.0, ease);
        p.z += absS * absS * roll * 0.14;
        p *= mix(0.001, 1.0, ease);

        float breeze = sin(uTime * 1.12 + aSeed) * 0.03 * ease * uSwayAmp;
        p.x += breeze * (p.y * 2.2);
        p.z += cos(uTime * 0.88 + aSeed * 1.7) * 0.022 * ease * uSwayAmp;

        vec4 worldPos = modelMatrix * instanceMatrix * vec4(p, 1.0);
        vec4 mv = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mv;

        vUv = uv;
        vColor = aTint;
        vBloom = ease;
        vNormal = normalize(normalMatrix * mat3(instanceMatrix) * normal);
        vViewPos = -mv.xyz;
      }
    `,
    fragmentShader: /* glsl */ `
      precision mediump float;
      varying vec2 vUv;
      varying vec3 vColor;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying float vBloom;
      uniform sampler2D uMap;
      uniform float uOpacity;

      void main() {
        vec4 t = texture2D(uMap, vUv);
        float a = t.a * vBloom * uOpacity;
        if (a < 0.08) discard;
        vec3 N = normalize(vNormal);
        if (!gl_FrontFacing) N = -N;
        vec3 V = normalize(vViewPos);
        vec3 L = normalize(vec3(0.25, 0.78, 0.6));
        float diff = max(dot(N, L), 0.0);
        float sss = pow(max(dot(V, -L), 0.0), 2.3);
        float rim = pow(1.0 - max(dot(N, V), 0.0), 2.4);

        vec3 col = vColor * t.rgb * (0.48 + 0.82 * diff)
                 + vec3(0.42, 0.62, 0.38) * sss * 0.25
                 + vec3(0.88, 0.56, 0.70) * rim * 0.22;
        gl_FragColor = vec4(col, a);
      }
    `,
  });
  leafMesh.material = leafMat;
  leafMesh.instanceMatrix.needsUpdate = true;
  leafMesh.frustumCulled = false;
  group.add(leafMesh);

  // 3. SIGNATURE PINK BOUGAINVILLEA 3-BRACT CLUSTERS (watercolor papery alpha silhouette!)
  const flowerOrigins = [];
  const flowerColors = [];

  const clusterCount = preset.bougainvilleaCount;
  const bractCount = clusterCount * 3;
  const bractGeo = createCurvedCardGeometry(0.46, 0.48, 0.065, 0.065);
  const bractBirth = new Float32Array(bractCount);
  const bractSeed = new Float32Array(bractCount);
  const bractColor = new Float32Array(bractCount * 3);
  const bractPhase = new Float32Array(bractCount);

  const bractPal = [
    new THREE.Color('#E14D8C'), // radiant bougainvillea rose-magenta
    new THREE.Color('#EE73A4'), // luminous pink
    new THREE.Color('#C83776'), // rich cerise velvet
    new THREE.Color('#F5A2C2'), // soft sunlit blush
    new THREE.Color('#FAD0DF'), // delicate pearl-pink
    new THREE.Color('#EB94AC'), // rose gold petal
  ];

  const bractMesh = new THREE.InstancedMesh(bractGeo, null, bractCount);
  let bIdx = 0;

  for (let c = 0; c < clusterCount; c++) {
    const curveIdx = c % curves.length;
    const t = 0.14 + rng() * 0.84;
    const basePos = curves[curveIdx].getPointAt(t);
    const offset = new THREE.Vector3(
      (rng() - 0.5) * 0.42,
      (rng() - 0.5) * 0.36,
      0.08 + (rng() - 0.35) * 0.38
    );
    const center = basePos.clone().add(offset);
    const clusterScale = 0.68 + rng() * 0.65;
    const birth = Math.min(0.84, births[curveIdx] + t * (1.0 - births[curveIdx]) + 0.05);
    const faceRotX = (rng() - 0.5) * 0.72;
    const faceRotY = (rng() - 0.5) * 0.78;
    const faceRotZ = rng() * Math.PI * 2;
    const parentCol = bractPal[Math.floor(rng() * bractPal.length)];

    flowerOrigins.push(center.x, center.y, center.z);
    flowerColors.push(parentCol.r, parentCol.g, parentCol.b);

    for (let k = 0; k < 3; k++) {
      const qBase = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(faceRotX, faceRotY, faceRotZ)
      );
      const qRing = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(0.36 + rng() * 0.16, 0, (k * Math.PI * 2) / 3 + (rng() - 0.5) * 0.18)
      );
      const qFinal = qBase.multiply(qRing);

      dummy.position.copy(center);
      dummy.quaternion.copy(qFinal);
      const s = clusterScale * (0.9 + rng() * 0.22);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      bractMesh.setMatrixAt(bIdx, dummy.matrix);

      bractBirth[bIdx] = birth + k * 0.018;
      bractSeed[bIdx] = rng() * Math.PI * 2;
      bractPhase[bIdx] = k / 3;

      const tintShift = 0.92 + rng() * 0.14;
      bractColor[bIdx * 3] = Math.min(1, parentCol.r * tintShift);
      bractColor[bIdx * 3 + 1] = Math.min(1, parentCol.g * tintShift);
      bractColor[bIdx * 3 + 2] = Math.min(1, parentCol.b * tintShift);
      bIdx++;
    }
  }

  bractGeo.setAttribute('aBirth', new THREE.InstancedBufferAttribute(bractBirth, 1));
  bractGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(bractSeed, 1));
  bractGeo.setAttribute('aTint', new THREE.InstancedBufferAttribute(bractColor, 3));
  bractGeo.setAttribute('aPetalOrder', new THREE.InstancedBufferAttribute(bractPhase, 1));

  const bractMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    uniforms: {
      uMap: { value: bractTex },
      uGrow: { value: 0 },
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uDissolve: { value: 0 },
      uSwayAmp: { value: 1 },
    },
    vertexShader: /* glsl */ `
      attribute float aBirth;
      attribute float aSeed;
      attribute vec3 aTint;
      attribute float aPetalOrder;
      varying vec2 vUv;
      varying vec3 vColor;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying float vBloom;
      varying float vGlow;
      uniform float uGrow;
      uniform float uTime;
      uniform float uDissolve;
      uniform float uSwayAmp;

      void main() {
        float raw = clamp((uGrow - aBirth) / 0.19, 0.0, 1.0);
        float ease = raw == 0.0 ? 0.0 : (raw == 1.0 ? 1.0 :
          1.0 + pow(2.0, -7.0 * raw) * sin((raw * 8.0 - 0.75) * 0.85) * 0.14);
        ease = clamp(ease, 0.0, 1.1);
        float scaleIn = smoothstep(0.0, 0.44, raw);

        vec3 p = position;
        float openAngle = mix(1.05, 0.0, clamp(ease, 0.0, 1.06));
        float ca = cos(openAngle);
        float sa = sin(openAngle);
        float ny = p.y * ca - p.z * sa;
        float nz = p.y * sa + p.z * ca;
        p.y = ny;
        p.z = nz;

        float flutter = sin(uTime * 1.45 + aSeed + aPetalOrder * 2.0) * 0.025 * scaleIn * uSwayAmp;
        p.z += flutter * (uv.y * uv.y);

        float lift = smoothstep(0.0, 1.0, uDissolve);
        p *= mix(0.001, 1.0, scaleIn) * (1.0 - lift * 0.86);

        vec4 worldPos = modelMatrix * instanceMatrix * vec4(p, 1.0);
        worldPos.x *= mix(1.0, 0.62, lift * (0.4 + 0.6 * fract(aSeed)));
        worldPos.y += lift * (0.35 + sin(aSeed) * 0.55);

        vec4 mv = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mv;

        vUv = uv;
        vec3 budTint = mix(vec3(0.55, 0.24, 0.34), aTint, smoothstep(0.05, 0.7, raw));
        vColor = mix(budTint, vec3(1.0, 0.88, 0.74), lift * 0.75);
        vBloom = scaleIn * (1.0 - lift);
        vGlow = lift;
        vNormal = normalize(normalMatrix * mat3(instanceMatrix) * normal);
        vViewPos = -mv.xyz;
      }
    `,
    fragmentShader: /* glsl */ `
      precision mediump float;
      varying vec2 vUv;
      varying vec3 vColor;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying float vBloom;
      varying float vGlow;
      uniform sampler2D uMap;
      uniform float uOpacity;

      void main() {
        vec4 tex = texture2D(uMap, vUv);
        float a = tex.a * vBloom * uOpacity;
        if (a < 0.04) discard;

        vec3 N = normalize(vNormal);
        if (!gl_FrontFacing) N = -N;
        vec3 V = normalize(vViewPos);
        vec3 L = normalize(vec3(0.28, 0.72, 0.64));
        float diff = max(dot(N, L), 0.0);
        float sss = pow(max(dot(V, -L), 0.0), 1.85);
        float rim = pow(1.0 - max(dot(N, V), 0.0), 2.1);
        // Tiny creamy-gold floret pearl glow at the heart of each 3-bract cluster
        float floret = exp(-length(vUv - vec2(0.5, 0.12)) * 9.5);

        vec3 col = vColor * tex.rgb * (0.62 + 0.62 * diff)
                 + vColor * vec3(1.05, 0.66, 0.80) * sss * 0.36
                 + vec3(1.0, 0.86, 0.90) * rim * 0.25
                 + vec3(1.0, 0.95, 0.78) * floret * 0.56;
        col += vec3(1.0, 0.85, 0.68) * vGlow * 0.45;

        gl_FragColor = vec4(col, a * 0.92);
      }
    `,
  });
  bractMesh.material = bractMat;
  bractMesh.instanceMatrix.needsUpdate = true;
  bractMesh.frustumCulled = false;
  bractMesh.renderOrder = 2;
  group.add(bractMesh);

  // 4. HERO LUSH CAMELLIA / ROSE BLOSSOMS (18 overlapping rounded silk petals in 3 whorls!)
  const camPetalGeo = createCurvedCardGeometry(0.32, 0.36, 0.085, 0.042);
  const camCount = preset.camelliaCount;
  const petalsPerCam = 18; // 5 inner + 6 mid + 7 outer Fibonacci silk whorls!
  const camTotal = camCount * petalsPerCam;
  const camBirth = new Float32Array(camTotal);
  const camLayer = new Float32Array(camTotal);
  const camTint = new Float32Array(camTotal * 3);
  const camMesh = new THREE.InstancedMesh(camPetalGeo, null, camTotal);

  const camPal = [
    new THREE.Color('#FDE8EF'), // luminous pearl-blush
    new THREE.Color('#F7B7CC'), // soft rose petal
    new THREE.Color('#F5CBB8'), // warm champagne blush
  ];

  let cpIdx = 0;
  for (let i = 0; i < camCount; i++) {
    const curveIdx = i % Math.min(6, curves.length);
    const t = 0.22 + ((i * 0.618) % 0.66);
    const center = curves[curveIdx].getPointAt(t).add(
      new THREE.Vector3((rng() - 0.5) * 0.22, (rng() - 0.5) * 0.22, 0.32 + rng() * 0.16)
    );
    const scale = 0.82 + rng() * 0.38;
    const birth = Math.min(0.82, births[curveIdx] + t * (1.0 - births[curveIdx]) + 0.08);
    const col = camPal[i % camPal.length];
    flowerOrigins.push(center.x, center.y, center.z);
    flowerColors.push(col.r, col.g, col.b);

    const qBase = new THREE.Quaternion().setFromEuler(
      new THREE.Euler((rng() - 0.5) * 0.4, (rng() - 0.5) * 0.5, rng() * Math.PI * 2)
    );

    for (let k = 0; k < petalsPerCam; k++) {
      let whorl = 0;
      let ringN = 5;
      let ringI = k;
      if (k >= 11) {
        whorl = 2;
        ringN = 7;
        ringI = k - 11;
      } else if (k >= 5) {
        whorl = 1;
        ringN = 6;
        ringI = k - 5;
      }
      const angle = (ringI / ringN) * Math.PI * 2 + whorl * 0.48;
      const tilt = whorl === 0 ? 0.09 : whorl === 1 ? 0.50 : 0.82;

      const qRing = new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, 0, angle));
      dummy.position.copy(center);
      dummy.quaternion.copy(qBase.clone().multiply(qRing));
      const s = scale * (whorl === 0 ? 0.72 : whorl === 1 ? 0.94 : 1.15);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      camMesh.setMatrixAt(cpIdx, dummy.matrix);

      camBirth[cpIdx] = birth + whorl * 0.036;
      camLayer[cpIdx] = whorl / 2;
      const shade = whorl === 0 ? 1.08 : whorl === 1 ? 0.98 : 0.88;
      camTint[cpIdx * 3] = Math.min(1, col.r * shade);
      camTint[cpIdx * 3 + 1] = Math.min(1, col.g * shade);
      camTint[cpIdx * 3 + 2] = Math.min(1, col.b * shade);
      cpIdx++;
    }
  }
  camPetalGeo.setAttribute('aBirth', new THREE.InstancedBufferAttribute(camBirth, 1));
  camPetalGeo.setAttribute('aLayer', new THREE.InstancedBufferAttribute(camLayer, 1));
  camPetalGeo.setAttribute('aTint', new THREE.InstancedBufferAttribute(camTint, 3));

  const camMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    uniforms: {
      uMap: { value: camTex },
      uGrow: { value: 0 },
      uOpacity: { value: 1 },
      uDissolve: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute float aBirth;
      attribute float aLayer;
      attribute vec3 aTint;
      varying vec2 vUv;
      varying vec3 vColor;
      varying vec3 vNormal;
      varying float vAlpha;
      uniform float uGrow;
      uniform float uDissolve;

      void main() {
        float raw = clamp((uGrow - aBirth) / 0.22, 0.0, 1.0);
        float ease = 1.0 - pow(1.0 - raw, 3.0);
        vec3 p = position;
        float openAng = mix(0.88, aLayer * 0.14, ease);
        float ca = cos(openAng);
        float sa = sin(openAng);
        float ny = p.y * ca - p.z * sa;
        float nz = p.y * sa + p.z * ca;
        p.y = ny;
        p.z = nz;
        p *= mix(0.001, 1.0, ease) * (1.0 - uDissolve * 0.88);
        vec4 mv = modelViewMatrix * instanceMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        vUv = uv;
        vColor = aTint;
        vNormal = normalize(normalMatrix * mat3(instanceMatrix) * normal);
        vAlpha = ease * (1.0 - uDissolve);
      }
    `,
    fragmentShader: /* glsl */ `
      precision mediump float;
      varying vec2 vUv;
      varying vec3 vColor;
      varying vec3 vNormal;
      varying float vAlpha;
      uniform sampler2D uMap;
      uniform float uOpacity;

      void main() {
        vec4 tex = texture2D(uMap, vUv);
        float a = tex.a * vAlpha * uOpacity;
        if (a < 0.04) discard;
        vec3 N = normalize(vNormal);
        if (!gl_FrontFacing) N = -N;
        float diff = max(dot(N, normalize(vec3(0.2, 0.72, 0.68))), 0.0);
        float goldCore = exp(-length(vUv - vec2(0.5, 0.14)) * 4.8);
        vec3 col = vColor * tex.rgb * (0.62 + 0.54 * diff) + vec3(1.0, 0.86, 0.54) * goldCore * 0.62;
        gl_FragColor = vec4(col, a * 0.92);
      }
    `,
  });
  camMesh.material = camMat;
  camMesh.instanceMatrix.needsUpdate = true;
  camMesh.frustumCulled = false;
  camMesh.renderOrder = 3;
  group.add(camMesh);

  // 5. DRIFTING LOOSE SILK PETALS (uses soft rounded camellia petal texture!)
  const looseGeo = createCurvedCardGeometry(0.18, 0.22, 0.032, 0.025);
  const looseCount = preset.loosePetals;
  const lSeed = new Float32Array(looseCount * 4);
  const lTint = new Float32Array(looseCount * 3);
  const looseMesh = new THREE.InstancedMesh(looseGeo, null, looseCount);

  for (let i = 0; i < looseCount; i++) {
    dummy.position.set(0, 0, 0);
    dummy.rotation.set(rng() * Math.PI, rng() * Math.PI, rng() * Math.PI);
    const s = 0.62 + rng() * 0.85;
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    looseMesh.setMatrixAt(i, dummy.matrix);

    lSeed[i * 4] = (rng() - 0.5) * 10.2;
    lSeed[i * 4 + 1] = (rng() - 0.5) * 6.4;
    lSeed[i * 4 + 2] = -0.8 + rng() * 2.2;
    lSeed[i * 4 + 3] = rng() * Math.PI * 2;
    const c = bractPal[Math.floor(rng() * bractPal.length)];
    lTint[i * 3] = c.r;
    lTint[i * 3 + 1] = c.g;
    lTint[i * 3 + 2] = c.b;
  }
  looseGeo.setAttribute('aSeed4', new THREE.InstancedBufferAttribute(lSeed, 4));
  looseGeo.setAttribute('aTint', new THREE.InstancedBufferAttribute(lTint, 3));

  const looseMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    uniforms: {
      uMap: { value: camTex },
      uTime: { value: 0 },
      uOpacity: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aSeed4;
      attribute vec3 aTint;
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vFade;
      uniform float uTime;

      void main() {
        float ph = aSeed4.w;
        vec3 p = (instanceMatrix * vec4(position, 1.0)).xyz;
        float ang = uTime * (0.52 + 0.35 * fract(ph)) + ph;
        float ca = cos(ang), sa = sin(ang);
        p.xy = mat2(ca, -sa, sa, ca) * p.xy;
        p.xz = mat2(cos(ang * 0.7), -sin(ang * 0.7), sin(ang * 0.7), cos(ang * 0.7)) * p.xz;

        float life = fract(uTime * 0.044 + ph * 0.159);
        vec3 drift = vec3(
          aSeed4.x + sin(uTime * 0.48 + ph) * 0.72 + (life - 0.5) * 3.6,
          aSeed4.y + (0.5 - life) * 5.8 + sin(uTime * 0.85 + ph * 2.0) * 0.25,
          aSeed4.z + cos(uTime * 0.38 + ph) * 0.32
        );

        vec4 mv = modelViewMatrix * vec4(p + drift, 1.0);
        gl_Position = projectionMatrix * mv;
        vUv = uv;
        vColor = aTint;
        vFade = smoothstep(0.0, 0.16, life) * smoothstep(1.0, 0.80, life);
      }
    `,
    fragmentShader: /* glsl */ `
      precision mediump float;
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vFade;
      uniform sampler2D uMap;
      uniform float uOpacity;
      void main() {
        vec4 tex = texture2D(uMap, vUv);
        float a = tex.a * vFade * uOpacity * 0.86;
        if (a < 0.04) discard;
        gl_FragColor = vec4(vColor * tex.rgb * 1.12, a);
      }
    `,
  });
  looseMesh.material = looseMat;
  looseMesh.instanceMatrix.needsUpdate = true;
  looseMesh.frustumCulled = false;
  looseMesh.renderOrder = 4;
  group.add(looseMesh);

  // 6. GOSSAMER PAINTED BUTTERFLIES (stay gracefully along LEFT & RIGHT arches!)
  const bflyGeo = createButterflyCardGeometry();
  const bflyCount = preset.butterflyCount;
  const bfPhase = new Float32Array(bflyCount);
  const bflyMesh = new THREE.InstancedMesh(bflyGeo, null, bflyCount);
  for (let i = 0; i < bflyCount; i++) {
    dummy.position.set(0, 0, 0);
    dummy.rotation.set(0, 0, 0);
    const s = 0.72 + rng() * 0.38;
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    bflyMesh.setMatrixAt(i, dummy.matrix);
    bfPhase[i] = i * 1.85 + rng() * 0.6;
  }
  bflyGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(bfPhase, 1));

  const bflyMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uMap: { value: wingTex },
      uTime: { value: 0 },
      uOpacity: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute float aPhase;
      varying vec2 vUv;
      uniform float uTime;

      void main() {
        vec3 p = position;
        float flapSpeed = 6.4 + fract(aPhase) * 2.2;
        float flap = sin(uTime * flapSpeed + aPhase * 3.1) * 0.96;
        float absX = abs(p.x);
        // Smooth hinge flap along centerline (y-axis)
        p.z += sin(flap) * absX * 0.92;
        p.x *= mix(1.0, cos(flap), step(0.005, absX));

        // Keep butterflies framing the outer blooming arches (never obstructing center text!)
        float t = uTime * 0.22 + aPhase;
        float sideSign = mod(floor(aPhase / 1.85), 2.0) < 0.5 ? -1.0 : 1.0;
        vec3 flight = vec3(
          sideSign * (2.65 + sin(t * 0.95) * 0.72) + cos(t * 1.9) * 0.22,
          0.35 + sin(t * 1.35) * 1.15 + cos(t * 0.7) * 0.25,
          0.62 + cos(t * 1.15) * 0.42
        );
        float tilt = cos(t * 0.95) * 0.35 * sideSign;
        float ct = cos(tilt), st = sin(tilt);
        p.xy = mat2(ct, -st, st, ct) * p.xy;

        vec4 mv = modelViewMatrix * instanceMatrix * vec4(p + flight, 1.0);
        gl_Position = projectionMatrix * mv;
        vUv = uv;
      }
    `,
    fragmentShader: /* glsl */ `
      precision mediump float;
      varying vec2 vUv;
      uniform sampler2D uMap;
      uniform float uOpacity;
      void main() {
        vec4 tex = texture2D(uMap, vUv);
        float a = tex.a * uOpacity * 0.85;
        if (a < 0.03) discard;
        gl_FragColor = vec4(tex.rgb * 1.18, a);
      }
    `,
  });
  bflyMesh.material = bflyMat;
  bflyMesh.instanceMatrix.needsUpdate = true;
  bflyMesh.frustumCulled = false;
  bflyMesh.renderOrder = 5;
  group.add(bflyMesh);

  return {
    group,
    flowerOrigins: new Float32Array(flowerOrigins),
    flowerColors: new Float32Array(flowerColors),
    update({ time, grow, opacity, dissolve, swayAmp = 1.0 }) {
      vineMat.uniforms.uGrow.value = grow;
      vineMat.uniforms.uTime.value = time;
      vineMat.uniforms.uOpacity.value = opacity;
      vineMat.uniforms.uSwayAmp.value = swayAmp;

      leafMat.uniforms.uGrow.value = grow;
      leafMat.uniforms.uTime.value = time;
      leafMat.uniforms.uOpacity.value = opacity;
      leafMat.uniforms.uSwayAmp.value = swayAmp;

      bractMat.uniforms.uGrow.value = grow;
      bractMat.uniforms.uTime.value = time;
      bractMat.uniforms.uOpacity.value = opacity;
      bractMat.uniforms.uDissolve.value = dissolve;
      bractMat.uniforms.uSwayAmp.value = swayAmp;

      camMat.uniforms.uGrow.value = grow;
      camMat.uniforms.uOpacity.value = opacity;
      camMat.uniforms.uDissolve.value = dissolve;

      looseMat.uniforms.uTime.value = time;
      looseMat.uniforms.uOpacity.value = Math.max(0, opacity * (0.28 + 0.72 * Math.min(1, grow * 1.8)));

      bflyMat.uniforms.uTime.value = time;
      bflyMat.uniforms.uOpacity.value = opacity * Math.max(0, (grow - 0.35) / 0.4) * (1 - dissolve * 0.9);
      group.visible = opacity > 0.005;
    },
    dispose() {
      vineGeo.dispose();
      vineMat.dispose();
      leafGeo.dispose();
      leafMat.dispose();
      leafTex.dispose();
      bractGeo.dispose();
      bractMat.dispose();
      bractTex.dispose();
      camPetalGeo.dispose();
      camMat.dispose();
      camTex.dispose();
      looseGeo.dispose();
      looseMat.dispose();
      bflyGeo.dispose();
      bflyMat.dispose();
      wingTex.dispose();
    },
  };
}

function createButterflyCardGeometry() {
  // Paired textured wing quads mirrored cleanly across the butterfly spine (x = 0)
  const w = 0.28;
  const h = 0.32;
  const verts = new Float32Array([
    // Right wing quad
    0,  h * 0.5, 0,   w,  h * 0.5, 0,   0, -h * 0.5, 0,
    w,  h * 0.5, 0,   w, -h * 0.5, 0,   0, -h * 0.5, 0,
    // Left wing quad (mirrored UV x)
    0,  h * 0.5, 0,  -w,  h * 0.5, 0,   0, -h * 0.5, 0,
   -w,  h * 0.5, 0,  -w, -h * 0.5, 0,   0, -h * 0.5, 0,
  ]);
  const uvs = new Float32Array([
    0, 1,   1, 1,   0, 0,
    1, 1,   1, 0,   0, 0,
    0, 1,   1, 1,   0, 0,
    1, 1,   1, 0,   0, 0,
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}
