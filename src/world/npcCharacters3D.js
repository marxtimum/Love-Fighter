// Project Love Fighter v3.2.0 (Welle 4) — Articulated Stylized 3D Pedestrians & Street Gangs
// Coordinate contract:
// - Forward axis: +X (so group.rotation.y = -heading aligns with cars & heroes)
// - Ground contact: y = 0, total height ~1.95 units (left = -Z, right = +Z)
// - Smooth cel-shaded Neo-Retro Pop-Art silhouette (zero harsh black toy boxes)

import * as THREE from 'three';

const ARCHETYPE_DEFAULTS = {
  pedestrian: {
    topColor: 0x38bdf8,
    bottomColor: 0x334155,
    shoeColor: 0xf1f5f9,
    skinColor: 0xf1c29b,
    hairColor: 0x4b3222,
    heightScale: 1.0,
    buildScale: 1.0,
    sunglasses: false,
  },
  polizei: {
    topColor: 0x1e3f78,
    bottomColor: 0x172b52,
    shoeColor: 0x1e293b,
    skinColor: 0xf0be97,
    hairColor: 0x3c2c22,
    capColor: 0x163161,
    badgeColor: 0xe2e8f0,
    heightScale: 1.02,
    buildScale: 1.04,
    sunglasses: false,
  },
  oma: {
    topColor: 0xc4a2e2,
    bottomColor: 0x6f7b8e,
    shoeColor: 0x6b4f3a,
    skinColor: 0xf3cab0,
    hairColor: 0xd1d5db,
    bagColor: 0xf472b6,
    heightScale: 0.92,
    buildScale: 1.06,
    sunglasses: false,
  },
  bloods: {
    topColor: 0xdc2626,
    bottomColor: 0x991b1b,
    shoeColor: 0xf8fafc,
    skinColor: 0xc88f65,
    hairColor: 0x1e1b18,
    bandanaColor: 0xef4444,
    heightScale: 1.01,
    buildScale: 1.05,
    sunglasses: true,
  },
  trump: {
    topColor: 0x1d3557,
    bottomColor: 0x192d4a,
    shoeColor: 0x1e293b,
    skinColor: 0xf2b585,
    hairColor: 0xf0ca5a,
    tieColor: 0xdc2626,
    heightScale: 1.04,
    buildScale: 1.14,
    sunglasses: false,
  },
  afd: {
    topColor: 0x2a384c,
    bottomColor: 0x212d3e,
    shoeColor: 0x1e293b,
    skinColor: 0xf2c6a6,
    hairColor: 0x4b3b2c,
    tieColor: 0x0ea5e9,
    heightScale: 1.01,
    buildScale: 1.02,
    sunglasses: false,
  },
  skinhead: {
    topColor: 0x2a333c,
    bottomColor: 0x1f2937,
    shoeColor: 0x18181b,
    skinColor: 0xf1c29e,
    hairColor: 0xc8a182,
    liningColor: 0xea580c,
    heightScale: 1.01,
    buildScale: 1.09,
    sunglasses: false,
  },
};

function parseColor(val, fallback) {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && val.trim().length > 0) {
    try {
      return new THREE.Color(val).getHex();
    } catch {
      return fallback;
    }
  }
  return fallback;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * Smooth tapered torso silhouette via LatheGeometry (wider shoulders, subtle waist taper, rounded hem).
 */
function createTorsoLatheGeo(radiusScale = 1.0, isSuit = false, isCardigan = false) {
  const bottomR = (isCardigan ? 0.21 : isSuit ? 0.195 : 0.185) * radiusScale;
  const waistR = (isCardigan ? 0.22 : isSuit ? 0.188 : 0.178) * radiusScale;
  const chestR = (isSuit ? 0.218 : 0.205) * radiusScale;
  const pts = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(bottomR * 0.88, 0.02),
    new THREE.Vector2(bottomR, 0.11),
    new THREE.Vector2(waistR, 0.29),
    new THREE.Vector2(chestR, 0.51),
    new THREE.Vector2(chestR * 0.84, 0.63),
    new THREE.Vector2(0.09, 0.67),
    new THREE.Vector2(0.01, 0.68),
  ];
  const geo = new THREE.LatheGeometry(pts, 14);
  // Flatten along X (front-to-back) and broaden along Z (shoulders)
  geo.scale(0.76, 1.0, 1.18);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a smooth rounded shoe capsule facing +X forward.
 */
function createShoeGeometry(isBoot = false) {
  const r = isBoot ? 0.088 : 0.078;
  const len = isBoot ? 0.15 : 0.14;
  const geo = new THREE.CapsuleGeometry(r, len, 5, 8);
  geo.rotateZ(Math.PI / 2);
  geo.scale(1.0, isBoot ? 0.85 : 0.72, 0.92);
  return geo;
}

/**
 * Creates an articulated, smooth cel-shaded 3D NPC (~1.95 units tall, y=0 ground, facing +X).
 */
export function createStylizedNpc3D(archetype = 'pedestrian', paletteOpts = {}, gradientMap = null) {
  const archKey = String(archetype || 'pedestrian').toLowerCase();
  const base = ARCHETYPE_DEFAULTS[archKey] || ARCHETYPE_DEFAULTS.pedestrian;
  const opts = paletteOpts || {};

  const disposableGeos = [];
  const disposableMats = [];
  const trackGeo = (g) => {
    disposableGeos.push(g);
    return g;
  };
  const trackMat = (m) => {
    disposableMats.push(m);
    return m;
  };
  const toon = (colorHex, extra = {}) =>
    trackMat(
      new THREE.MeshToonMaterial({
        color: colorHex,
        gradientMap: gradientMap || undefined,
        ...extra,
      })
    );

  const skinHex = parseColor(opts.skinColor ?? opts.skin, base.skinColor);
  const topHex = parseColor(opts.topColor ?? opts.shirtColor ?? opts.jacketColor, base.topColor);
  const bottomHex = parseColor(opts.bottomColor ?? opts.pantsColor, base.bottomColor);
  const shoeHex = parseColor(opts.shoeColor ?? opts.shoes, base.shoeColor);
  const hairHex = parseColor(opts.hairColor ?? opts.hair, base.hairColor);

  const skinMat = toon(skinHex);
  const topMat = toon(topHex);
  const bottomMat = toon(bottomHex);
  const shoeMat = toon(shoeHex);
  const hairMat = toon(hairHex);
  const eyeMat = toon(0x1e293b);
  const whiteMat = toon(0xf8fafc);

  const group = new THREE.Group();
  group.name = `Npc_${archKey}`;

  // Subtle soft contact shadow disk anchored at ground y=0.03
  const shadowGeo = trackGeo(new THREE.CircleGeometry(0.46, 18).rotateX(-Math.PI / 2));
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x101828,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    })
  );
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.position.y = 0.03;
  group.add(shadow);

  // Inner animated root so caller can position outer `group` freely at y=0
  const bodyRoot = new THREE.Group();
  const hScale = opts.heightScale ?? base.heightScale;
  const bScale = opts.buildScale ?? base.buildScale;
  bodyRoot.scale.set(bScale * 0.96, hScale, bScale);
  group.add(bodyRoot);

  const isSuit = archKey === 'trump' || archKey === 'afd';
  const isOma = archKey === 'oma';
  const isPolizei = archKey === 'polizei';
  const isBloods = archKey === 'bloods';
  const isSkinhead = archKey === 'skinhead';

  // --- Pelvis / Hips ---
  const hipGeo = trackGeo(new THREE.SphereGeometry(0.195, 10, 8));
  hipGeo.scale(0.76, 0.72, 1.15);
  const hipMesh = new THREE.Mesh(hipGeo, bottomMat);
  hipMesh.position.set(0, 0.8, 0);
  hipMesh.castShadow = true;
  bodyRoot.add(hipMesh);

  // --- Pivoted Left (-Z) & Right (+Z) Legs + Shoes ---
  const legUpperGeo = trackGeo(new THREE.CapsuleGeometry(0.082, 0.44, 5, 8));
  const shoeGeo = trackGeo(createShoeGeometry(isSkinhead));
  const hipY = 0.78;

  const makeLeg = (sideSign) => {
    const pivot = new THREE.Group();
    pivot.position.set(0, hipY, sideSign * 0.125);

    const leg = new THREE.Mesh(legUpperGeo, isOma ? skinMat : bottomMat);
    leg.position.set(0, -0.34, 0);
    leg.castShadow = true;
    pivot.add(leg);

    if (isSkinhead) {
      // Rolled jeans cuff band above boots
      const cuffGeo = trackGeo(new THREE.CylinderGeometry(0.088, 0.088, 0.09, 8));
      const cuff = new THREE.Mesh(cuffGeo, toon(0x374151));
      cuff.position.set(0, -0.54, 0);
      pivot.add(cuff);
    }

    if (isBloods) {
      // Crisp white tracksuit leg stripe
      const stripeGeo = trackGeo(new THREE.BoxGeometry(0.04, 0.52, 0.025));
      const stripe = new THREE.Mesh(stripeGeo, whiteMat);
      stripe.position.set(0, -0.32, sideSign * 0.075);
      pivot.add(stripe);
    }

    const shoe = new THREE.Mesh(shoeGeo, shoeMat);
    shoe.position.set(0.045, -0.71, 0);
    shoe.castShadow = true;
    pivot.add(shoe);

    bodyRoot.add(pivot);
    return pivot;
  };

  const hipPivotL = makeLeg(-1);
  const hipPivotR = makeLeg(1);

  // Oma soft knitted skirt flare over thighs
  if (isOma) {
    const skirtGeo = trackGeo(new THREE.CylinderGeometry(0.21, 0.3, 0.46, 12));
    skirtGeo.scale(0.84, 1.0, 1.06);
    const skirt = new THREE.Mesh(skirtGeo, bottomMat);
    skirt.position.set(0, 0.68, 0);
    skirt.castShadow = true;
    bodyRoot.add(skirt);
  }

  // --- Smooth Lathe Torso ---
  const torsoGeo = trackGeo(createTorsoLatheGeo(1.0, isSuit, isOma));
  const torso = new THREE.Mesh(torsoGeo, topMat);
  torso.position.set(0, 0.78, 0);
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyRoot.add(torso);

  // Archetype torso details (facing +X front!)
  if (isSuit) {
    // Crisp white shirt V-front & colored necktie
    const shirtGeo = trackGeo(new THREE.ConeGeometry(0.11, 0.3, 6));
    shirtGeo.rotateZ(Math.PI);
    const shirt = new THREE.Mesh(shirtGeo, whiteMat);
    shirt.position.set(0.155, 1.32, 0);
    shirt.scale.set(0.32, 1.0, 1.0);
    bodyRoot.add(shirt);

    const tieMat = toon(parseColor(opts.tieColor, base.tieColor));
    const tieLen = archKey === 'trump' ? 0.5 : 0.38;
    const tieGeo = trackGeo(new THREE.BoxGeometry(0.032, tieLen, 0.068));
    const tie = new THREE.Mesh(tieGeo, tieMat);
    tie.position.set(0.168, 1.4 - tieLen * 0.5, 0);
    tie.rotation.z = -0.06;
    bodyRoot.add(tie);

    const knotGeo = trackGeo(new THREE.SphereGeometry(0.04, 6, 6));
    const knot = new THREE.Mesh(knotGeo, tieMat);
    knot.position.set(0.165, 1.41, 0);
    bodyRoot.add(knot);
  } else if (isPolizei) {
    // Duty belt with buckle
    const beltGeo = trackGeo(new THREE.CylinderGeometry(0.195, 0.2, 0.075, 12));
    beltGeo.scale(0.79, 1.0, 1.18);
    const belt = new THREE.Mesh(beltGeo, toon(0x1e293b));
    belt.position.set(0, 0.9, 0);
    bodyRoot.add(belt);

    const buckleGeo = trackGeo(new THREE.BoxGeometry(0.04, 0.07, 0.085));
    const buckle = new THREE.Mesh(buckleGeo, toon(0xcbd5e1));
    buckle.position.set(0.16, 0.9, 0);
    bodyRoot.add(buckle);

    // Silver/gold chest badge
    const badgeGeo = trackGeo(new THREE.CylinderGeometry(0.042, 0.042, 0.025, 6));
    badgeGeo.rotateZ(Math.PI / 2);
    const badge = new THREE.Mesh(badgeGeo, toon(base.badgeColor, { emissive: 0x334155, emissiveIntensity: 0.25 }));
    badge.position.set(0.162, 1.24, -0.09);
    bodyRoot.add(badge);

    // Light blue shoulder epaulettes
    const tabGeo = trackGeo(new THREE.BoxGeometry(0.09, 0.032, 0.11));
    const tabMat = toon(0x60a5fa);
    for (const s of [-1, 1]) {
      const tab = new THREE.Mesh(tabGeo, tabMat);
      tab.position.set(0, 1.42, s * 0.2);
      bodyRoot.add(tab);
    }
  } else if (isBloods) {
    // White zipper & sporty collar
    const zipGeo = trackGeo(new THREE.BoxGeometry(0.028, 0.56, 0.035));
    const zip = new THREE.Mesh(zipGeo, whiteMat);
    zip.position.set(0.165, 1.11, 0);
    bodyRoot.add(zip);
  } else if (isOma) {
    // Soft pearl buttons down front of pastel cardigan
    const btnGeo = trackGeo(new THREE.SphereGeometry(0.024, 6, 5));
    for (const by of [1.0, 1.13, 1.26]) {
      const btn = new THREE.Mesh(btnGeo, whiteMat);
      btn.position.set(0.168, by, 0);
      bodyRoot.add(btn);
    }
  } else if (isSkinhead) {
    // Ribbed bomber collar & orange lining accent zipper
    const collarGeo = trackGeo(new THREE.TorusGeometry(0.125, 0.03, 6, 12).rotateX(Math.PI / 2));
    const collar = new THREE.Mesh(collarGeo, toon(0x18181b));
    collar.position.set(0, 1.44, 0);
    bodyRoot.add(collar);

    const zipGeo = trackGeo(new THREE.BoxGeometry(0.025, 0.52, 0.03));
    const zip = new THREE.Mesh(zipGeo, toon(base.liningColor));
    zip.position.set(0.165, 1.12, 0);
    bodyRoot.add(zip);
  }

  // --- Pivoted Left (-Z) & Right (+Z) Arms + Hands ---
  const armGeo = trackGeo(new THREE.CapsuleGeometry(0.068, 0.38, 5, 8));
  const handGeo = trackGeo(new THREE.SphereGeometry(0.066, 8, 7));

  const makeArm = (sideSign) => {
    const pivot = new THREE.Group();
    pivot.position.set(0, 1.37, sideSign * 0.275);

    const sleeve = new THREE.Mesh(armGeo, topMat);
    sleeve.position.set(0, -0.22, 0);
    sleeve.castShadow = true;
    pivot.add(sleeve);

    const hand = new THREE.Mesh(handGeo, skinMat);
    hand.position.set(0.02, -0.46, 0);
    hand.castShadow = true;
    pivot.add(hand);

    bodyRoot.add(pivot);
    return pivot;
  };

  const shoulderPivotL = makeArm(-1);
  const shoulderPivotR = makeArm(1);

  // Oma holds a cute pastel shopping bag from her right hand
  if (isOma) {
    const bagMat = toon(parseColor(opts.bagColor, base.bagColor));
    const handleMat = toon(0xf8fafc);
    const bagGroup = new THREE.Group();
    bagGroup.position.set(0.04, -0.62, 0.06);

    const bagBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.28, 0.14)), bagMat);
    bagBody.castShadow = true;
    bagGroup.add(bagBody);

    const handle = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.08, 0.016, 5, 10, Math.PI)), handleMat);
    handle.position.set(0, 0.14, 0);
    handle.rotation.y = Math.PI / 2;
    bagGroup.add(handle);

    shoulderPivotR.add(bagGroup);
  }

  // --- Neck & Rounded Stylized Head ---
  const neckGeo = trackGeo(new THREE.CylinderGeometry(0.068, 0.08, 0.14, 8));
  const neck = new THREE.Mesh(neckGeo, skinMat);
  neck.position.set(0, 1.48, 0);
  bodyRoot.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.71, 0);
  bodyRoot.add(headGroup);

  const headGeo = trackGeo(new THREE.SphereGeometry(0.215, 14, 12));
  headGeo.scale(0.98, 1.07, 0.96);
  const head = new THREE.Mesh(headGeo, skinMat);
  head.castShadow = true;
  head.receiveShadow = true;
  headGroup.add(head);

  // Subtle rounded ears
  const earGeo = trackGeo(new THREE.SphereGeometry(0.042, 6, 6));
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, skinMat);
    ear.position.set(-0.02, -0.01, s * 0.2);
    headGroup.add(ear);
  }

  // Expressive simple stylized face on +X side
  const noseGeo = trackGeo(new THREE.SphereGeometry(0.028, 6, 5));
  const nose = new THREE.Mesh(noseGeo, skinMat);
  nose.position.set(0.21, -0.015, 0);
  headGroup.add(nose);

  const useGlasses = Boolean(opts.sunglasses ?? base.sunglasses);
  if (useGlasses) {
    const frameMat = toon(0x111827);
    const lensMat = toon(0x1e293b, { emissive: 0x0f172a, emissiveIntensity: 0.2 });
    const bridge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.02, 0.024, 0.06)), frameMat);
    bridge.position.set(0.2, 0.04, 0);
    headGroup.add(bridge);
    for (const s of [-1, 1]) {
      const lens = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.032, 0.072, 0.098)), lensMat);
      lens.position.set(0.194, 0.038, s * 0.076);
      headGroup.add(lens);
    }
  } else {
    const eyeGeo = trackGeo(new THREE.SphereGeometry(0.024, 6, 6));
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(0.192, 0.038, s * 0.074);
      headGroup.add(eye);
    }
    if (isOma) {
      // Cute round reading glasses
      const rimMat = toon(0x64748b);
      const rimGeo = trackGeo(new THREE.TorusGeometry(0.048, 0.009, 5, 10));
      rimGeo.rotateY(Math.PI / 2);
      for (const s of [-1, 1]) {
        const rim = new THREE.Mesh(rimGeo, rimMat);
        rim.position.set(0.205, 0.035, s * 0.074);
        headGroup.add(rim);
      }
    }
  }

  // Subtle smile arc on +X
  const smileGeo = trackGeo(new THREE.TorusGeometry(0.046, 0.009, 4, 8, Math.PI));
  smileGeo.rotateY(Math.PI / 2);
  smileGeo.rotateX(Math.PI);
  const smile = new THREE.Mesh(smileGeo, toon(0x6b3f35));
  smile.position.set(0.184, -0.068, 0);
  headGroup.add(smile);

  // --- Hair / Headgear per Archetype ---
  if (isPolizei) {
    // Peaked blue police visor cap + silver emblem
    const capMat = toon(base.capColor);
    const crown = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.245, 0.215, 0.13, 12)), capMat);
    crown.position.set(-0.01, 0.145, 0);
    crown.castShadow = true;
    headGroup.add(crown);

    const band = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.218, 0.218, 0.042, 12)), toon(0x111827));
    band.position.set(0, 0.095, 0);
    headGroup.add(band);

    const visorGeo = trackGeo(new THREE.CylinderGeometry(0.20, 0.20, 0.025, 10, 1, false, -Math.PI * 0.42, Math.PI * 0.84));
    const visor = new THREE.Mesh(visorGeo, toon(0x111827));
    visor.position.set(0.095, 0.072, 0);
    visor.rotation.z = -0.14;
    headGroup.add(visor);

    const emblem = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.032, 6, 6)), toon(base.badgeColor));
    emblem.position.set(0.21, 0.14, 0);
    headGroup.add(emblem);
  } else if (isOma) {
    // Curly soft grey hair cap + bun at back (-X)
    const hairCap = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.23, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.56)), hairMat);
    hairCap.position.set(-0.015, 0.03, 0);
    headGroup.add(hairCap);

    const bun = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.11, 10, 8)), hairMat);
    bun.position.set(-0.22, 0.09, 0);
    bun.castShadow = true;
    headGroup.add(bun);
  } else if (isBloods) {
    // Tight dark hair + bold crimson forehead bandana with tied tails at back (-X)
    const hairCap = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.222, 12, 9, 0, Math.PI * 2, 0, Math.PI * 0.5)), hairMat);
    hairCap.position.set(0, 0.03, 0);
    headGroup.add(hairCap);

    const bandMat = toon(base.bandanaColor);
    const bandana = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.212, 0.042, 6, 14).rotateX(Math.PI / 2)), bandMat);
    bandana.position.set(0, 0.095, 0);
    headGroup.add(bandana);

    for (const s of [-1, 1]) {
      const tail = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.038, 0.16, 5)), bandMat);
      tail.position.set(-0.24, 0.05, s * 0.042);
      tail.rotation.z = 1.95;
      tail.rotation.y = s * 0.35;
      headGroup.add(tail);
    }
  } else if (archKey === 'trump') {
    // Sculpted sweeping blonde combover wave crest
    const hairCap = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.228, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.52)), hairMat);
    hairCap.position.set(-0.02, 0.055, 0);
    headGroup.add(hairCap);

    const wave = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.095, 0.28, 6, 8)), hairMat);
    wave.position.set(0.04, 0.215, 0);
    wave.rotation.z = 1.32;
    wave.scale.set(0.95, 1.0, 1.35);
    wave.castShadow = true;
    headGroup.add(wave);
  } else if (isSkinhead) {
    // Close-cropped subtle buzzcut stubble shadow dome
    const buzzMat = toon(hairHex);
    const buzz = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.219, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.45)), buzzMat);
    buzz.position.set(-0.01, 0.02, 0);
    headGroup.add(buzz);
  } else {
    // Contoured rounded hair cap for pedestrian & afd
    const hairCap = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.228, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.54)), hairMat);
    hairCap.position.set(-0.015, 0.032, 0);
    hairCap.castShadow = true;
    headGroup.add(hairCap);

    if (opts.hatColor) {
      const capMat = toon(parseColor(opts.hatColor, 0xf59e0b));
      const beanie = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.236, 12, 9, 0, Math.PI * 2, 0, Math.PI * 0.5)), capMat);
      beanie.position.set(0, 0.06, 0);
      headGroup.add(beanie);
    } else {
      // Soft side-part crest
      const tuft = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.062, 0.16, 4, 6)), hairMat);
      tuft.position.set(0.05, 0.205, 0.02);
      tuft.rotation.z = 1.25;
      headGroup.add(tuft);
    }
  }

  /**
   * Smooth articulated walk cycle & alive idle breathing.
   * Positive Z rotation swings a hanging limb forward toward +X.
   */
  function animate(tSec = 0, phase = 0, speed = 1.0) {
    const absSpeed = Math.abs(speed || 0);
    const walkAmt = clamp(absSpeed / 1.4, 0, 1.35);
    const freq = 5.4 + Math.min(4.2, absSpeed * 1.45);
    const swing = Math.sin(tSec * freq + phase);

    const legAmp = 0.56 * walkAmt;
    const armAmp = 0.48 * walkAmt;

    hipPivotL.rotation.z = swing * legAmp;
    hipPivotR.rotation.z = -swing * legAmp;
    shoulderPivotL.rotation.z = -swing * armAmp;
    shoulderPivotR.rotation.z = swing * armAmp * (isOma ? 0.45 : 1.0);

    // Gentle vertical walk bounce + subtle alive idle breath
    const walkBob = Math.abs(Math.sin(tSec * freq + phase)) * 0.068 * walkAmt;
    const idleBreath = Math.sin(tSec * 2.2 + phase) * 0.012 * (1 - clamp(walkAmt, 0, 1));
    bodyRoot.position.y = walkBob + idleBreath;

    // Slight natural forward walk lean (-Z leans +Y head toward +X) & counter-torso twist
    bodyRoot.rotation.z = -0.045 * walkAmt - (isOma ? 0.05 : 0);
    bodyRoot.rotation.y = swing * 0.055 * walkAmt;

    // Subtle head counter-leveling & idle glance
    headGroup.rotation.y = (1 - clamp(walkAmt, 0, 1)) * Math.sin(tSec * 0.9 + phase * 1.7) * 0.14;
  }

  function dispose() {
    for (const g of disposableGeos) g.dispose();
    for (const m of disposableMats) m.dispose();
  }

  return { group, animate, dispose };
}
