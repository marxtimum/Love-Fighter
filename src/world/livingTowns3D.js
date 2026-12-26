// Project Love Fighter v3.3.0 — Palworld 3D Living Towns, Real 3D GLB Architecture & Stylized Nature
// Loads and populates genuine modeled 3D GLB assets across all neighborhoods:
//  - 20 Real 3D Buildings & Houses (urban_building_a..h.glb, house_a..l.glb)
//  - 16 Quaternius Stylized Nature GLBs (oaks, maples, birches, pines, palms, flowering bushes, wildflower clumps, rocks)
//  - 9 Town Prop GLBs (stone fountains w/ water spray, market carts, lanterns, benches, planters, hedges, fences, bikes)
//  - Animated town life: sparkling fountain jets, outdoor cafés, Bavarian beer gardens, harbor boats, circling seagulls & surfboards!

import * as THREE from 'three';

const TILE_SIZE = 10;
const ROAD_CHARS = new Set(['#', 'H', '=', 'U', 'A']);
const WATER_CHARS = new Set(['~']);

const BUILDING_GLBS = {
  urban_a: './assets/models/buildings/urban_building_a.glb',
  urban_b: './assets/models/buildings/urban_building_b.glb',
  urban_c: './assets/models/buildings/urban_building_c.glb',
  urban_d: './assets/models/buildings/urban_building_d.glb',
  urban_e: './assets/models/buildings/urban_building_e.glb',
  urban_f: './assets/models/buildings/urban_building_f.glb',
  urban_g: './assets/models/buildings/urban_building_g.glb',
  urban_h: './assets/models/buildings/urban_building_h.glb',
  house_a: './assets/models/buildings/house_a.glb',
  house_b: './assets/models/buildings/house_b.glb',
  house_c: './assets/models/buildings/house_c.glb',
  house_d: './assets/models/buildings/house_d.glb',
  house_e: './assets/models/buildings/house_e.glb',
  house_f: './assets/models/buildings/house_f.glb',
  house_g: './assets/models/buildings/house_g.glb',
  house_h: './assets/models/buildings/house_h.glb',
  house_i: './assets/models/buildings/house_i.glb',
  house_j: './assets/models/buildings/house_j.glb',
  house_k: './assets/models/buildings/house_k.glb',
  house_l: './assets/models/buildings/house_l.glb',
};

const NATURE_GLBS = {
  oak_1: './assets/models/nature/tree_oak_1.glb',
  oak_2: './assets/models/nature/tree_oak_2.glb',
  maple_1: './assets/models/nature/tree_maple_1.glb',
  maple_2: './assets/models/nature/tree_maple_2.glb',
  birch_1: './assets/models/nature/tree_birch_1.glb',
  pine_1: './assets/models/nature/tree_pine_1.glb',
  pine_2: './assets/models/nature/tree_pine_2.glb',
  palm_1: './assets/models/nature/tree_palm_1.glb',
  palm_2: './assets/models/nature/tree_palm_2.glb',
  bush_1: './assets/models/nature/bush_flowers_1.glb',
  bush_2: './assets/models/nature/bush_flowers_2.glb',
  flower_1: './assets/models/nature/flowers_clump_1.glb',
  flower_2: './assets/models/nature/flowers_clump_2.glb',
  rock_1: './assets/models/nature/rock_1.glb',
  rock_2: './assets/models/nature/rock_2.glb',
  rock_coast: './assets/models/nature/rock_coast.glb',
};

const PROP_GLBS = {
  fountain: './assets/models/props/fountain.glb',
  market_cart: './assets/models/props/market_cart.glb',
  lantern: './assets/models/props/lantern.glb',
  hedge: './assets/models/props/hedge_large.glb',
  planter: './assets/models/props/planter.glb',
  fence: './assets/models/props/fence_wood.glb',
  bench: './assets/models/props/bench.glb',
  streetlight: './assets/models/props/streetlight.glb',
  firehydrant: './assets/models/props/firehydrant.glb',
  bicycle: './assets/models/cars/fahrrad.glb',
};

function hashStr(s) {
  let h = 2166136261 >>> 0;
  const str = String(s || '');
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function hash01(seed) {
  return (hashStr(seed) % 10000) / 10000;
}

function pick(arr, seed) {
  return arr[hashStr(seed) % arr.length];
}

function preparePalworldAssetScene(gltfScene, { castShadow = false, receiveShadow = true } = {}) {
  gltfScene.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = castShadow;
    o.receiveShadow = receiveShadow;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!m) continue;
      if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
      if (m.isMeshStandardMaterial) {
        m.roughness = Math.max(0.55, m.roughness ?? 0.72);
        m.metalness = Math.min(0.12, m.metalness ?? 0.04);
      }
      if (m.alphaTest > 0 || m.transparent) {
        m.side = THREE.DoubleSide;
      }
    }
  });
  return gltfScene;
}

function createCafeParasolSet(seed) {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.75 });
  const clothColors = [
    [0xef4444, 0xfffbeb],
    [0x0284c7, 0xf8fafc],
    [0x10b981, 0xfefce8],
    [0xf59e0b, 0xfffbeb],
  ];
  const [cA, cB] = pick(clothColors, seed);
  const matA = new THREE.MeshStandardMaterial({ color: cA, roughness: 0.65 });
  const matB = new THREE.MeshStandardMaterial({ color: cB, roughness: 0.65 });

  // Round café table
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.07, 12), matB);
  top.position.y = 0.78;
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.76, 8), woodMat);
  leg.position.y = 0.38;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.25, 8), woodMat);
  pole.position.y = 1.15;
  g.add(top, leg, pole);

  // 8-wedge striped parasol canopy
  for (let i = 0; i < 8; i++) {
    const wedge = new THREE.Mesh(
      new THREE.ConeGeometry(1.38, 0.48, 1, 1, false, (i * Math.PI) / 4, Math.PI / 4),
      i % 2 === 0 ? matA : matB
    );
    wedge.position.y = 2.34;
    g.add(wedge);
  }

  // Two cute café stools
  for (const sx of [-0.82, 0.82]) {
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.06, 10), woodMat);
    seat.position.set(sx, 0.46, 0);
    const sleg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.44, 6), woodMat);
    sleg.position.set(sx, 0.22, 0);
    g.add(seat, sleg);
  }
  return g;
}

function createBeerGardenTable() {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0xd99b52, roughness: 0.72 });
  const legMat = new THREE.MeshStandardMaterial({ color: 0x2c4c3b, roughness: 0.6 });
  const tbl = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.08, 0.72), wood);
  tbl.position.y = 0.78;
  g.add(tbl);
  for (const lx of [-0.85, 0.85]) {
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.76, 0.64), legMat);
    l.position.set(lx, 0.38, 0);
    g.add(l);
  }
  for (const bz of [-0.62, 0.62]) {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.07, 0.28), wood);
    bench.position.set(0, 0.46, bz);
    g.add(bench);
  }
  return g;
}

function createHarborSailboat(hullHex = 0xf8fafc, sailHex = 0x38bdf8) {
  const g = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: hullHex, roughness: 0.35 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.55 });
  const sailMat = new THREE.MeshStandardMaterial({ color: sailHex, roughness: 0.6, side: THREE.DoubleSide });
  const mastMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.3, metalness: 0.5 });

  const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.55, 3.6, 10), hullMat);
  hull.rotation.z = Math.PI / 2;
  hull.scale.set(1, 1, 0.52);
  hull.position.y = 0.15;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.12, 1.25), trimMat);
  deck.position.y = 0.42;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 4.2, 8), mastMat);
  mast.position.set(0.2, 2.5, 0);

  // Triangle main sail
  const sailShape = new THREE.Shape();
  sailShape.moveTo(0, 0);
  sailShape.lineTo(-1.85, 0.15);
  sailShape.lineTo(0, 3.45);
  sailShape.closePath();
  const sail = new THREE.Mesh(new THREE.ShapeGeometry(sailShape), sailMat);
  sail.position.set(0.16, 0.82, 0);
  g.add(hull, deck, mast, sail);
  return g;
}

function createSurfboard(colorHex) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.25 });
  const stripe = new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.3 });
  const board = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 1.45, 6, 12), mat);
  board.scale.set(1.0, 1.0, 0.22);
  board.position.y = 0.95;
  board.rotation.z = -0.18;
  const st = new THREE.Mesh(new THREE.BoxGeometry(0.10, 1.75, 0.14), stripe);
  st.position.copy(board.position);
  st.rotation.copy(board.rotation);
  g.add(board, st);
  return g;
}

function createSeagullMesh() {
  const g = new THREE.Group();
  const white = new THREE.MeshBasicMaterial({ color: 0xf8fafc, side: THREE.DoubleSide });
  const body = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.46, 6).rotateZ(-Math.PI / 2), white);
  const wingL = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.56).rotateX(-Math.PI / 2), white);
  wingL.position.set(0, 0.02, -0.28);
  const wingR = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.56).rotateX(-Math.PI / 2), white);
  wingR.position.set(0, 0.02, 0.28);
  g.add(body, wingL, wingR);
  g.userData = { wingL, wingR };
  return g;
}

export function buildLivingTowns3D(gltfLoader, grid, buildings = [], houses = [], occupiedTiles = new Set()) {
  const rootGroup = new THREE.Group();
  rootGroup.name = 'PalworldLivingTowns3D';

  const housesGroup = new THREE.Group();
  const fillerGroup = new THREE.Group();
  const natureGroup = new THREE.Group();
  const vignettesGroup = new THREE.Group();
  rootGroup.add(housesGroup, fillerGroup, natureGroup, vignettesGroup);

  const h = grid.length;
  const w = grid[0]?.length || 0;
  const getTile = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? '~' : grid[y][x]);
  const isNear = (x, y, charSet) =>
    charSet.has(getTile(x + 1, y)) ||
    charSet.has(getTile(x - 1, y)) ||
    charSet.has(getTile(x, y + 1)) ||
    charSet.has(getTile(x, y - 1));

  const roadFacingYaw = (tx, ty) => {
    if (ROAD_CHARS.has(getTile(tx, ty + 1))) return 0; // face South (+Z)
    if (ROAD_CHARS.has(getTile(tx, ty - 1))) return Math.PI; // face North (-Z)
    if (ROAD_CHARS.has(getTile(tx + 1, ty))) return Math.PI / 2; // face East (+X)
    if (ROAD_CHARS.has(getTile(tx - 1, ty))) return -Math.PI / 2; // face West (-X)
    return 0;
  };

  // Determine exact placement lists synchronously so world stats & layout are deterministic
  const housePlacements = [];
  for (const hs of houses) {
    const key = `${hs.tileX},${hs.tileY}`;
    if (occupiedTiles.has(key)) continue;
    occupiedTiles.add(key);
    housePlacements.push({
      tx: hs.tileX,
      ty: hs.tileY,
      region: hs.region || 'munich',
      seed: hs.houseId || key,
      yaw: roadFacingYaw(hs.tileX, hs.tileY),
    });
  }

  const fillerPlacements = [];
  const pocketPlazas = [];
  for (let ty = 1; ty <= 15; ty++) {
    for (let tx = 1; tx < w - 1; tx++) {
      if (getTile(tx, ty) !== '.') continue;
      const key = `${tx},${ty}`;
      if (occupiedTiles.has(key)) continue;
      if (isNear(tx, ty, WATER_CHARS)) continue;
      if (!isNear(tx, ty, ROAD_CHARS)) continue;

      const isEastForest = tx >= 28;
      const roll = hash01(`pal_fill_${tx}_${ty}`);
      if (roll < (isEastForest ? 0.56 : 0.24)) {
        // Turn ~12% of roadside green clearings into charming lively Town Plazas / Markets / Beer Gardens!
        if (!isEastForest && roll < 0.14) {
          occupiedTiles.add(key);
          pocketPlazas.push({ tx, ty, yaw: roadFacingYaw(tx, ty), seed: `plaza_${tx}_${ty}` });
        }
        continue;
      }

      occupiedTiles.add(key);
      fillerPlacements.push({
        tx,
        ty,
        isUrban: ty >= 3 && ty <= 12 && tx >= 5 && tx <= 24 && hash01(`urb_${tx}_${ty}`) < 0.58,
        yaw: roadFacingYaw(tx, ty),
        seed: `blk_${tx}_${ty}`,
      });
    }
  }

  const treePlacements = [];
  const bushFlowerPlacements = [];
  const rockPlacements = [];
  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      const ch = getTile(tx, ty);
      const key = `${tx},${ty}`;
      if (occupiedTiles.has(key)) continue;

      if (ch === ',' && ty >= 17) {
        // Sunny Algarve coastal palms, flowering shrubs & coastal sandstone rocks
        const r = hash01(`alg_nat_${tx}_${ty}`);
        if (r < 0.34) {
          treePlacements.push({ tx, ty, kind: r < 0.17 ? 'palm_1' : 'palm_2', scale: 0.85 + hash01(`ps_${key}`) * 0.35, seed: key });
        } else if (r < 0.52) {
          bushFlowerPlacements.push({ tx, ty, kind: 'bush_1', scale: 0.9, seed: key });
        } else if (r > 0.86 && isNear(tx, ty, WATER_CHARS)) {
          rockPlacements.push({ tx, ty, kind: 'rock_coast', scale: 0.8 + hash01(`rk_${key}`) * 0.5, seed: key });
        }
        continue;
      }

      if (ch !== '.' && ch !== '^') continue;
      const riverbank = isNear(tx, ty, WATER_CHARS);
      const isPineZone = tx >= 27 || ty <= 2 || ch === '^';
      const chance = riverbank ? 0.88 : ch === '^' ? 0.92 : 0.68;
      if (hash01(`pal_tr_${tx}_${ty}`) <= chance) {
        const count = riverbank || ch === '^' ? 2 : 1;
        for (let i = 0; i < count; i++) {
          const s = `${key}_${i}`;
          const kind = isPineZone
            ? pick(['pine_1', 'pine_2', 'birch_1'], s)
            : riverbank
              ? pick(['birch_1', 'maple_1', 'oak_1', 'maple_2'], s)
              : pick(['oak_1', 'oak_2', 'maple_1', 'maple_2', 'birch_1'], s);
          treePlacements.push({
            tx,
            ty,
            ox: (hash01(`ox_${s}`) - 0.5) * 5.2,
            oz: (hash01(`oz_${s}`) - 0.5) * 5.2,
            kind,
            scale: 0.82 + hash01(`sc_${s}`) * 0.36,
            seed: s,
          });
        }
      }

      // Scatter wildflower clumps & flowering bushes across meadows!
      if (hash01(`flw_${key}`) < 0.58) {
        bushFlowerPlacements.push({
          tx,
          ty,
          ox: (hash01(`fox_${key}`) - 0.5) * 6.4,
          oz: (hash01(`foz_${key}`) - 0.5) * 6.4,
          kind: pick(['flower_1', 'flower_2', 'bush_1', 'bush_2'], key),
          scale: 0.85 + hash01(`fsc_${key}`) * 0.4,
          seed: `fl_${key}`,
        });
      }
      if ((ch === '^' || riverbank) && hash01(`rck_${key}`) < 0.32) {
        rockPlacements.push({
          tx,
          ty,
          ox: (hash01(`rox_${key}`) - 0.5) * 5.5,
          oz: (hash01(`roz_${key}`) - 0.5) * 5.5,
          kind: pick(['rock_1', 'rock_2'], key),
          scale: 0.75 + hash01(`rsc_${key}`) * 0.45,
          seed: `rk_${key}`,
        });
      }
    }
  }

  // Immediate animated town life (fountain water jets, harbor boats, circling seagulls, café & beer-garden vignettes!)
  const fountainJets = [];
  const boats = [];
  const seagulls = [];

  // Build immediate procedural café parasols, beer garden tables, surfboards, boats & seagulls
  for (let i = 0; i < pocketPlazas.length; i++) {
    const pz = pocketPlazas[i];
    const cx = (pz.tx + 0.5) * TILE_SIZE;
    const cz = (pz.ty + 0.5) * TILE_SIZE;
    const mode = i % 3;

    // Warm circular stone plaza disc
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(4.1, 4.25, 0.14, 20),
      new THREE.MeshStandardMaterial({ color: 0xe8dfd1, roughness: 0.82 })
    );
    pad.position.set(cx, 0.07, cz);
    pad.receiveShadow = true;
    vignettesGroup.add(pad);

    if (mode === 0) {
      // Fountain Square + sparkling water spray plumes!
      const jetGroup = new THREE.Group();
      jetGroup.position.set(cx, 1.85, cz);
      const dropMat = new THREE.MeshBasicMaterial({ color: 0xe0f7ff, transparent: true, opacity: 0.85 });
      const drops = [];
      for (let d = 0; d < 8; d++) {
        const ang = (d / 8) * Math.PI * 2;
        const drop = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), dropMat);
        jetGroup.add(drop);
        drops.push({ mesh: drop, ang, phase: d * 0.35 });
      }
      vignettesGroup.add(jetGroup);
      fountainJets.push({ drops });

      // Two café parasol tables overlooking the fountain
      for (const side of [-2.55, 2.55]) {
        const cafe = createCafeParasolSet(`${pz.seed}_${side}`);
        cafe.position.set(cx + side, 0.12, cz + 1.8);
        vignettesGroup.add(cafe);
      }
    } else if (mode === 1) {
      // Bavarian Beer Garden / Outdoor Bistro Square!
      for (const ox of [-2.0, 2.0]) {
        for (const oz of [-1.5, 1.5]) {
          const bgt = createBeerGardenTable();
          bgt.position.set(cx + ox, 0.12, cz + oz);
          bgt.rotation.y = pz.yaw;
          vignettesGroup.add(bgt);
        }
      }
      const cafe = createCafeParasolSet(pz.seed);
      cafe.position.set(cx, 0.12, cz);
      vignettesGroup.add(cafe);
    } else {
      // Bustling Street Market Square (colorful crates + parasols + market carts loaded below)
      const crateColors = [0xef4444, 0xf59e0b, 0x22c55e, 0x3b82f6];
      for (let c = 0; c < 4; c++) {
        const crate = new THREE.Mesh(
          new THREE.BoxGeometry(0.65, 0.45, 0.52),
          new THREE.MeshStandardMaterial({ color: crateColors[c], roughness: 0.7 })
        );
        crate.position.set(cx - 2.2 + c * 0.75, 0.35, cz + 2.1);
        vignettesGroup.add(crate);
      }
      const cafe = createCafeParasolSet(`${pz.seed}_mkt`);
      cafe.position.set(cx + 2.1, 0.12, cz - 1.4);
      vignettesGroup.add(cafe);
    }
  }

  // Moored & sailing boats on Harbor & Algarve Bay!
  const boatSpots = [
    { x: 19.5 * TILE_SIZE, z: 13.5 * TILE_SIZE, hull: 0xf8fafc, sail: 0xef4444, yaw: 0.3 },
    { x: 14.5 * TILE_SIZE, z: 22.8 * TILE_SIZE, hull: 0xfef08a, sail: 0x0284c7, yaw: -0.45 },
    { x: 22.5 * TILE_SIZE, z: 22.6 * TILE_SIZE, hull: 0xf8fafc, sail: 0xf97316, yaw: 0.65 },
  ];
  for (let i = 0; i < boatSpots.length; i++) {
    const bs = boatSpots[i];
    const tx = Math.floor(bs.x / TILE_SIZE);
    const tz = Math.floor(bs.z / TILE_SIZE);
    if (getTile(tx, tz) === '~') {
      const boat = createHarborSailboat(bs.hull, bs.sail);
      boat.position.set(bs.x, -0.18, bs.z);
      boat.rotation.y = bs.yaw;
      vignettesGroup.add(boat);
      boats.push({ mesh: boat, baseY: -0.18, phase: i * 1.7 });
    }
  }

  // Beach surfboards along Praia do Barranco
  const surfColors = [0xef4444, 0x06b6d4, 0xfacc15, 0xec4899, 0x22c55e];
  let surfPlaced = 0;
  for (let tx = 8; tx < w - 4 && surfPlaced < 8; tx += 3) {
    if (getTile(tx, 20) === ',') {
      const sb = createSurfboard(surfColors[surfPlaced % surfColors.length]);
      sb.position.set((tx + 0.3) * TILE_SIZE, 0, 20.6 * TILE_SIZE);
      sb.rotation.y = surfPlaced * 0.8;
      vignettesGroup.add(sb);
      surfPlaced++;
    }
  }

  // Soaring 3D Seagulls circling above Isar & Algarve Coast!
  const gullCenters = [
    { cx: 19.5 * TILE_SIZE, cz: 10.5 * TILE_SIZE, r: 16, y: 15.5 },
    { cx: 17.5 * TILE_SIZE, cz: 20.5 * TILE_SIZE, r: 22, y: 14.0 },
    { cx: 25.5 * TILE_SIZE, cz: 13.5 * TILE_SIZE, r: 15, y: 16.0 },
  ];
  for (let gIdx = 0; gIdx < gullCenters.length; gIdx++) {
    const gc = gullCenters[gIdx];
    for (let b = 0; b < 3; b++) {
      const gull = createSeagullMesh();
      vignettesGroup.add(gull);
      seagulls.push({
        mesh: gull,
        cx: gc.cx,
        cz: gc.cz,
        r: gc.r + b * 3.5,
        y: gc.y + b * 1.4,
        speed: 0.38 + b * 0.08,
        phase: gIdx * 2.1 + b * 2.09,
      });
    }
  }

  // Asynchronously load & instantiate all genuine 3D GLB Buildings, Nature & Town Props!
  let destroyed = false;
  const loadGlb = (url) =>
    new Promise((resolve) => {
      gltfLoader.load(
        url,
        (g) => resolve(preparePalworldAssetScene(g.scene, { castShadow: false, receiveShadow: true })),
        undefined,
        () => resolve(null)
      );
    });

  // 1. Load & populate 20 Real 3D Buildings & Houses
  Promise.all(Object.entries(BUILDING_GLBS).map(async ([k, u]) => [k, await loadGlb(u)])).then((entries) => {
    if (destroyed) return;
    const lib = Object.fromEntries(entries.filter(([, v]) => v));
    const houseKeys = Object.keys(lib).filter((k) => k.startsWith('house_'));
    const urbanKeys = Object.keys(lib).filter((k) => k.startsWith('urban_'));
    if (!houseKeys.length && !urbanKeys.length) return;

    for (const hp of housePlacements) {
      const key = pick(houseKeys.length ? houseKeys : urbanKeys, hp.seed);
      const inst = lib[key].clone(true);
      inst.position.set((hp.tx + 0.5) * TILE_SIZE, 0, (hp.ty + 0.5) * TILE_SIZE);
      inst.rotation.y = hp.yaw;
      // Scale footprint comfortably inside 10x10 tile (leaves green garden margin!)
      inst.scale.setScalar(0.86);
      housesGroup.add(inst);
    }

    for (const fp of fillerPlacements) {
      const pool = fp.isUrban && urbanKeys.length ? urbanKeys : houseKeys.length ? houseKeys : urbanKeys;
      const key = pick(pool, fp.seed);
      const inst = lib[key].clone(true);
      inst.position.set((fp.tx + 0.5) * TILE_SIZE, 0, (fp.ty + 0.5) * TILE_SIZE);
      inst.rotation.y = fp.yaw;
      inst.scale.setScalar(fp.isUrban ? 0.88 : 0.84);
      fillerGroup.add(inst);
    }
  });

  // 2. Load & populate 16 Quaternius Palworld Stylized Nature GLBs
  Promise.all(Object.entries(NATURE_GLBS).map(async ([k, u]) => [k, await loadGlb(u)])).then((entries) => {
    if (destroyed) return;
    const lib = Object.fromEntries(entries.filter(([, v]) => v));

    for (const tp of treePlacements) {
      const tpl = lib[tp.kind] || lib.oak_1;
      if (!tpl) continue;
      const inst = tpl.clone(true);
      inst.position.set((tp.tx + 0.5) * TILE_SIZE + (tp.ox || 0), 0, (tp.ty + 0.5) * TILE_SIZE + (tp.oz || 0));
      inst.rotation.y = hash01(`rot_${tp.seed}`) * Math.PI * 2;
      inst.scale.setScalar(tp.scale || 1.0);
      natureGroup.add(inst);
    }

    for (const bp of bushFlowerPlacements) {
      const tpl = lib[bp.kind];
      if (!tpl) continue;
      const inst = tpl.clone(true);
      inst.position.set((bp.tx + 0.5) * TILE_SIZE + (bp.ox || 0), 0, (bp.ty + 0.5) * TILE_SIZE + (bp.oz || 0));
      inst.rotation.y = hash01(`rot_${bp.seed}`) * Math.PI * 2;
      inst.scale.setScalar(bp.scale || 1.0);
      natureGroup.add(inst);
    }

    for (const rp of rockPlacements) {
      const tpl = lib[rp.kind];
      if (!tpl) continue;
      const inst = tpl.clone(true);
      inst.position.set((rp.tx + 0.5) * TILE_SIZE + (rp.ox || 0), 0, (rp.ty + 0.5) * TILE_SIZE + (rp.oz || 0));
      inst.rotation.y = hash01(`rot_${rp.seed}`) * Math.PI * 2;
      inst.scale.setScalar(rp.scale || 1.0);
      natureGroup.add(inst);
    }
  });

  // 3. Load & populate 9 Town Props GLBs (fountains, market stalls, benches, lanterns, planters, parked 3D bikes!)
  Promise.all(Object.entries(PROP_GLBS).map(async ([k, u]) => [k, await loadGlb(u)])).then((entries) => {
    if (destroyed) return;
    const lib = Object.fromEntries(entries.filter(([, v]) => v));

    for (let i = 0; i < pocketPlazas.length; i++) {
      const pz = pocketPlazas[i];
      const cx = (pz.tx + 0.5) * TILE_SIZE;
      const cz = (pz.ty + 0.5) * TILE_SIZE;
      const mode = i % 3;

      if (mode === 0 && lib.fountain) {
        const f = lib.fountain.clone(true);
        f.position.set(cx, 0.14, cz);
        vignettesGroup.add(f);
      } else if (mode === 2 && lib.market_cart) {
        for (const sx of [-1.8, 1.6]) {
          const mc = lib.market_cart.clone(true);
          mc.position.set(cx + sx, 0.14, cz - 0.6);
          mc.rotation.y = pz.yaw + (sx < 0 ? 0.25 : -0.3);
          vignettesGroup.add(mc);
        }
      }

      if (lib.bench) {
        const b = lib.bench.clone(true);
        b.position.set(cx, 0.14, cz - 3.2);
        b.rotation.y = 0;
        vignettesGroup.add(b);
      }
      if (lib.lantern) {
        for (const lx of [-3.3, 3.3]) {
          const ln = lib.lantern.clone(true);
          ln.position.set(cx + lx, 0.14, cz + 3.1);
          vignettesGroup.add(ln);
        }
      }
      if (lib.planter) {
        for (const px of [-3.2, 3.2]) {
          const pl = lib.planter.clone(true);
          pl.position.set(cx + px, 0.14, cz - 2.9);
          vignettesGroup.add(pl);
        }
      }
      if (lib.bicycle && i % 2 === 0) {
        const bk = lib.bicycle.clone(true);
        bk.position.set(cx - 3.1, 0.14, cz + 0.8);
        bk.rotation.y = 0.6;
        vignettesGroup.add(bk);
      }
    }

    // Add welcoming front-door flower planters, hedges & parked bikes outside landmarks & houses!
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      const cx = (b.tileX + 0.5) * TILE_SIZE;
      const cz = (b.tileY + 0.5) * TILE_SIZE;
      if (lib.planter && i % 2 === 0) {
        const pL = lib.planter.clone(true);
        pL.position.set(cx - 3.4, 0.05, cz + 3.9);
        const pR = lib.planter.clone(true);
        pR.position.set(cx + 3.4, 0.05, cz + 3.9);
        vignettesGroup.add(pL, pR);
      }
      if (lib.bicycle && i % 3 === 0) {
        const bk = lib.bicycle.clone(true);
        bk.position.set(cx + 3.9, 0.05, cz + 2.8);
        bk.rotation.y = 1.25;
        vignettesGroup.add(bk);
      }
    }

    for (let i = 0; i < housePlacements.length; i++) {
      const hp = housePlacements[i];
      const cx = (hp.tx + 0.5) * TILE_SIZE;
      const cz = (hp.ty + 0.5) * TILE_SIZE;
      if (lib.hedge && i % 2 === 0) {
        const hg = lib.hedge.clone(true);
        hg.position.set(cx - 3.6, 0, cz + 3.6);
        hg.scale.setScalar(0.85);
        housesGroup.add(hg);
      }
      if (lib.planter && i % 3 === 1) {
        const pl = lib.planter.clone(true);
        pl.position.set(cx + 2.4, 0, cz + 3.6);
        housesGroup.add(pl);
      }
    }
  });

  function update(tSec) {
    // Sparkling animated fountain water droplets arcing up and outward
    for (const fj of fountainJets) {
      for (const d of fj.drops) {
        const p = (tSec * 1.45 + d.phase) % 1.0;
        const rad = p * 0.85;
        const y = Math.sin(p * Math.PI) * 0.95 - p * 0.35;
        d.mesh.position.set(Math.cos(d.ang) * rad, y, Math.sin(d.ang) * rad);
        d.mesh.scale.setScalar(1.0 - p * 0.45);
      }
    }

    // Gentle ocean/harbor boat swell bobbing
    for (const bt of boats) {
      bt.mesh.position.y = bt.baseY + Math.sin(tSec * 1.8 + bt.phase) * 0.09;
      bt.mesh.rotation.z = Math.sin(tSec * 1.4 + bt.phase) * 0.045;
    }

    // Circling 3D seagulls with gentle wing flapping
    for (const sg of seagulls) {
      const a = tSec * sg.speed + sg.phase;
      sg.mesh.position.set(
        sg.cx + Math.cos(a) * sg.r,
        sg.y + Math.sin(tSec * 1.3 + sg.phase) * 0.7,
        sg.cz + Math.sin(a) * sg.r
      );
      sg.mesh.rotation.y = -a - Math.PI / 2;
      const flap = Math.sin(tSec * 7.5 + sg.phase * 3) * 0.42;
      sg.mesh.userData.wingL.rotation.x = -Math.PI / 2 + flap;
      sg.mesh.userData.wingR.rotation.x = -Math.PI / 2 - flap;
    }
  }

  function dispose() {
    destroyed = true;
  }

  return {
    group: rootGroup,
    counts: {
      houses: housePlacements.length,
      fillerBuildings: fillerPlacements.length,
      trees: treePlacements.length,
      plazas: pocketPlazas.length,
    },
    update,
    dispose,
  };
}
