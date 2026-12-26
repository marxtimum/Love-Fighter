// Project Love Fighter v3.5.0 — Unified Palworld Stylized-PBR Materials, Fresnel Rim & Multi-Scale Ground
// Harmonizes all Blender 4.0 GLB assets (special buildings, landmarks, houses, Pokémon, vehicles, nature)
// into a warm, sunlit, cohesive Palworld aesthetic with matte plaster/foliage, glossy clearcoat vehicles/glass,
// subtle sky/sun Fresnel rim lighting, and crisp multi-scale close-up ground detail (zero harsh wireframes!).

import * as THREE from 'three';

const RIM_COLOR_DEFAULT = new THREE.Color('#fff2cf');

/**
 * Generates a high-resolution, seamless procedural multi-scale ground detail texture
 * for a given biome so `chase3d` close-up ground stays razor sharp at 1 m distance.
 */
function createBiomeDetailCanvas(kind = 'meadow', size = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  let seed = 0x1337 ^ (kind.length * 919);
  for (let i = 0; i < kind.length; i++) seed = (Math.imul(seed, 31) + kind.charCodeAt(i)) >>> 0;
  const rand = () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  if (kind === 'sand') {
    ctx.fillStyle = '#f2da9a';
    ctx.fillRect(0, 0, size, size);
    // Soft wind-rippled sand dunes
    for (let y = 0; y < size; y += 22) {
      ctx.strokeStyle = 'rgba(214, 178, 108, 0.25)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      for (let x = 0; x <= size; x += 32) {
        const wy = y + Math.sin((x / size) * Math.PI * 2 + y * 0.08) * 5;
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255, 252, 232, 0.45)' : 'rgba(196, 154, 88, 0.28)';
      ctx.fillRect(rand() * size, rand() * size, 2 + rand() * 3, 2 + rand() * 2);
    }
  } else if (kind === 'cobble') {
    ctx.fillStyle = '#cbc3b4';
    ctx.fillRect(0, 0, size, size);
    const rowH = 32;
    const colW = 46;
    for (let row = 0; row < size / rowH; row++) {
      const off = (row % 2) * (colW * 0.5);
      for (let col = -1; col < size / colW + 1; col++) {
        const x = col * colW + off + 2;
        const y = row * rowH + 2;
        const v = 186 + Math.floor(rand() * 34);
        ctx.fillStyle = `rgb(${v + 8}, ${v + 2}, ${v - 8})`;
        ctx.beginPath();
        ctx.roundRect(x, y, colW - 4, rowH - 4, 6);
        ctx.fill();
        ctx.strokeStyle = 'rgba(92, 86, 76, 0.26)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
  } else if (kind === 'gravel') {
    ctx.fillStyle = '#dfd4bc';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 1200; i++) {
      const r = 1.5 + rand() * 3.8;
      ctx.fillStyle = rand() > 0.45 ? 'rgba(255, 250, 238, 0.48)' : 'rgba(156, 140, 112, 0.34)';
      ctx.beginPath();
      ctx.arc(rand() * size, rand() * size, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Rich sunlit Palworld emerald meadow with subtle painterly patches & tiny blades
    ctx.fillStyle = kind === 'forest' ? '#4f9142' : '#6cc24e';
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 42; i++) {
      const px = rand() * size;
      const py = rand() * size;
      const rad = 32 + rand() * 68;
      const bright = rand() > 0.48;
      for (let ox = -1; ox <= 1; ox++) {
        for (let oy = -1; oy <= 1; oy++) {
          const cx = px + ox * size;
          const cy = py + oy * size;
          const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, rad);
          if (kind === 'forest') {
            g.addColorStop(0, bright ? 'rgba(104, 168, 76, 0.22)' : 'rgba(46, 98, 42, 0.24)');
            g.addColorStop(1, 'rgba(79, 145, 66, 0)');
          } else {
            g.addColorStop(0, bright ? 'rgba(152, 224, 96, 0.22)' : 'rgba(72, 152, 58, 0.18)');
            g.addColorStop(1, 'rgba(108, 194, 78, 0)');
          }
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(cx, cy, rad, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Crisp subtle grass blade tufts visible right in front of the player in chase3d
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    for (let i = 0; i < 480; i++) {
      const bx = rand() * size;
      const by = rand() * size;
      ctx.strokeStyle = rand() > 0.45 ? 'rgba(174, 236, 114, 0.34)' : 'rgba(44, 112, 40, 0.28)';
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + (rand() - 0.5) * 6, by - 5 - rand() * 7);
      ctx.stroke();
    }
  }

  return canvas;
}

const _texCache = new Map();

export function getSeamlessDetailTexture(kind = 'meadow', repeatX = 1, repeatY = 1) {
  let base = _texCache.get(kind);
  if (!base) {
    const canvas = createBiomeDetailCanvas(kind, 512);
    base = new THREE.CanvasTexture(canvas);
    base.colorSpace = THREE.SRGBColorSpace;
    base.wrapS = THREE.RepeatWrapping;
    base.wrapT = THREE.RepeatWrapping;
    base.anisotropy = 8;
    base.needsUpdate = true;
    _texCache.set(kind, base);
  }
  if (repeatX === 1 && repeatY === 1) return base;
  const clone = base.clone();
  clone.repeat.set(repeatX, repeatY);
  clone.wrapS = THREE.RepeatWrapping;
  clone.wrapT = THREE.RepeatWrapping;
  clone.anisotropy = 8;
  clone.needsUpdate = true;
  return clone;
}

/**
 * Injects a subtle, warm Palworld Fresnel rim-light term into a MeshStandardMaterial
 * so silhouettes pop warmly against blue sky and lush emerald grass without black ink outlines.
 */
export function attachPalworldRimShader(material, { strength = 0.22, power = 2.6, color = RIM_COLOR_DEFAULT } = {}) {
  if (!material || material.userData?.plfRimPatched || !material.isMeshStandardMaterial) return material;
  material.userData = material.userData || {};
  material.userData.plfRimPatched = true;
  const rimCol = color instanceof THREE.Color ? color.clone() : new THREE.Color(color);
  material.customProgramCacheKey = () => `plf_pal_rim_${strength.toFixed(2)}_${power.toFixed(1)}`;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uPlfRimColor = { value: rimCol };
    shader.uniforms.uPlfRimStrength = { value: strength };
    shader.uniforms.uPlfRimPower = { value: power };
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform vec3 uPlfRimColor;
uniform float uPlfRimStrength;
uniform float uPlfRimPower;`
      )
      .replace(
        '#include <dithering_fragment>',
        `{
  vec3 _rvDir = normalize(vViewPosition);
  float _rvFres = pow(clamp(1.0 - max(dot(normalize(normal), _rvDir), 0.0), 0.0, 1.0), uPlfRimPower);
  gl_FragColor.rgb += uPlfRimColor * (_rvFres * uPlfRimStrength);
}
#include <dithering_fragment>`
      );
  };
  material.needsUpdate = true;
  return material;
}

/**
 * Harmonizes every material & shadow setting inside a loaded GLB root according to its asset category.
 * Removes any legacy harsh black edge-lines (`LineSegments`).
 */
export function applyPalworldStyle(root, category = 'building', opts = {}) {
  if (!root) return root;
  const rimStrength =
    opts.rimStrength ??
    (category === 'pokemon' ? 0.3 : category === 'hero' ? 0.24 : category === 'car' ? 0.2 : 0.14);
  const castShadow = opts.castShadow ?? category !== 'ground';
  const receiveShadow = opts.receiveShadow ?? true;
  const seenMats = new Set();
  const linesToRemove = [];

  root.traverse((obj) => {
    if (obj.isLineSegments || obj.isLine) {
      if (obj.userData?.isOutlineEdge || /edge|outline/i.test(obj.name || '')) {
        linesToRemove.push(obj);
      }
      return;
    }
    if (!obj.isMesh) return;
    obj.castShadow = castShadow;
    obj.receiveShadow = receiveShadow;

    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (let i = 0; i < mats.length; i++) {
      const m = mats[i];
      if (!m || seenMats.has(m)) continue;
      seenMats.add(m);

      // Keep intentional additive/glow materials crisp
      const name = String(m.name || obj.name || '').toLowerCase();
      const isGlass = /glass|window|glazing|dome|vitrine|screen|water|pool/.test(name);
      const isMetal = /metal|chrome|steel|brass|copper|gold|iron|rail|rim/.test(name);
      const isGlow = /glow|neon|lamp|light|bulb|flame|ember|beacon/.test(name);

      if (isGlow || m.isMeshBasicMaterial) continue;

      if (m.isMeshStandardMaterial) {
        if (isGlass) {
          m.roughness = Math.min(m.roughness ?? 0.2, 0.22);
          m.metalness = Math.max(m.metalness ?? 0.1, 0.18);
          m.envMapIntensity = 1.15;
        } else if (isMetal || category === 'car') {
          m.roughness = Math.max(0.18, Math.min(m.roughness ?? 0.35, 0.42));
        } else if (category === 'pokemon') {
          m.roughness = Math.max(0.56, Math.min(m.roughness ?? 0.68, 0.78));
          m.metalness = 0.0;
        } else if (category === 'nature') {
          m.roughness = Math.max(0.76, m.roughness ?? 0.84);
          m.metalness = 0.0;
        } else {
          // Soft matte Palworld plaster/brick/timber/roof tiles
          m.roughness = Math.max(0.70, Math.min(m.roughness ?? 0.82, 0.90));
          if (!isMetal) m.metalness = Math.min(m.metalness ?? 0.0, 0.08);
        }

        if (rimStrength > 0 && !isGlass && !m.transparent) {
          attachPalworldRimShader(m, {
            strength: rimStrength,
            power: category === 'pokemon' ? 2.3 : 2.9,
          });
        }
      }
    }
  });

  for (const ln of linesToRemove) ln.parent?.remove(ln);
  return root;
}

/**
 * Creates a soft rounded contact-shadow decal disc directly under characters, trees, cars, and buildings.
 */
let _aoDiscTex = null;
export function createSoftGroundAoDisc(radiusX = 1.0, radiusZ = 1.0, opacity = 0.3) {
  if (!_aoDiscTex) {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
    g.addColorStop(0, 'rgba(18, 28, 38, 0.78)');
    g.addColorStop(0.55, 'rgba(22, 34, 46, 0.34)');
    g.addColorStop(1, 'rgba(22, 34, 46, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    _aoDiscTex = new THREE.CanvasTexture(c);
    _aoDiscTex.needsUpdate = true;
  }
  const geo = new THREE.PlaneGeometry(radiusX * 2, radiusZ * 2);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: _aoDiscTex,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.04;
  mesh.renderOrder = 1;
  return mesh;
}
