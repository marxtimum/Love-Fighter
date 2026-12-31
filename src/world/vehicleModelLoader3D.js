// Project Love Fighter v4.0 (Wave 2) — Central 3D Vehicle GLB Loader, PBR Clearcoat & Active Vehicle Lights
// Upgrades all 22 optimized GLB vehicles (Player + AI City Traffic) to MeshPhysicalMaterial clearcoat
// (clearcoat: 1.0, clearcoatRoughness: 0.07, strong envMapIntensity) and equips active HDR red taillights
// + warm headlights that trigger selective Bloom and reflect vividly in wet summer-rain puddles!

import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { VEHICLE_REGISTRY, resolveValidVehicleId } from '../core/vehicleRegistry.js';
import { getHoneyGraphicsState, onHoneyGraphicsChange } from './honeyPostProcessing3D.js';

const SHADOW_HEX = 0x090d16;
const _bundleCache = new Map();

// Shared reactive vehicle lighting materials so preset switching (Honey After-Rain <-> Klassik Tag) updates all cars live!
const _tailLensMat = new THREE.MeshStandardMaterial({
  color: 0xff2424,
  emissive: new THREE.Color(0xff1414),
  emissiveIntensity: 3.85,
  roughness: 0.16,
  metalness: 0.05,
});

const _headLensMat = new THREE.MeshStandardMaterial({
  color: 0xfff6d6,
  emissive: new THREE.Color(0xffdf85),
  emissiveIntensity: 3.15,
  roughness: 0.14,
  metalness: 0.05,
});

const _headBeamMat = new THREE.MeshBasicMaterial({
  color: 0xffe596,
  transparent: true,
  opacity: 0.13,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  side: THREE.DoubleSide,
});

const _tailHaloMat = new THREE.MeshBasicMaterial({
  color: 0xff1e1e,
  transparent: true,
  opacity: 0.28,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  side: THREE.DoubleSide,
});

function syncVehicleLightMaterials(st) {
  const f = Math.max(0, Math.min(1.5, Number(st?.cityLights ?? 1.0)));
  _tailLensMat.emissiveIntensity = 0.65 + 3.25 * f;
  _headLensMat.emissiveIntensity = 0.35 + 2.85 * f;
  _headBeamMat.opacity = 0.135 * Math.min(1.2, f);
  _tailHaloMat.opacity = 0.28 * Math.min(1.2, f);
}
syncVehicleLightMaterials(getHoneyGraphicsState());
onHoneyGraphicsChange(syncVehicleLightMaterials);

function hasSkinnedMesh(root) {
  let found = false;
  root.traverse((o) => {
    if (o.isSkinnedMesh) found = true;
  });
  return found;
}

function classifyVehicleMatRole(mat, meshName = '') {
  const n = `${mat?.name || ''} ${meshName || ''}`.toLowerCase();
  if (/tire|tyre|rubber|wheel_rubber|tread/.test(n)) return 'rubber';
  if (/tail|rear_light|brake|stop_light|taillight/.test(n)) return 'taillight';
  if (/headlight|front_light|lamp_front|drl/.test(n)) return 'headlight';
  if (/glass|window|windshield|windscreen/.test(n)) return 'glass';
  if (/chrome|rim|metal|exhaust|grill|silver/.test(n)) return 'chrome';
  return 'body';
}

function upgradeToClearcoatPhysical(srcMat, role, tintColor = null) {
  if (!srcMat) return srcMat;
  if (role === 'rubber') {
    const rMat = srcMat.clone();
    if (rMat.isMeshStandardMaterial) {
      rMat.roughness = 0.82;
      rMat.metalness = 0.04;
      rMat.envMapIntensity = 0.55;
    }
    return rMat;
  }
  if (role === 'taillight') {
    return _tailLensMat;
  }
  if (role === 'headlight') {
    return _headLensMat;
  }

  const baseColor = tintColor
    ? tintColor.clone()
    : srcMat.color
      ? srcMat.color.clone()
      : new THREE.Color(0xffffff);

  const isGlass = role === 'glass';
  const isChrome = role === 'chrome';

  const phys = new THREE.MeshPhysicalMaterial({
    name: srcMat.name || 'VehicleClearcoat',
    color: baseColor,
    map: srcMat.map || null,
    normalMap: srcMat.normalMap || null,
    bumpMap: srcMat.bumpMap || null,
    bumpScale: srcMat.bumpScale ?? 1,
    roughnessMap: srcMat.roughnessMap || null,
    metalnessMap: srcMat.metalnessMap || null,
    emissive: srcMat.emissive ? srcMat.emissive.clone() : new THREE.Color(0x000000),
    emissiveMap: srcMat.emissiveMap || null,
    emissiveIntensity: srcMat.emissiveIntensity ?? 1.0,
    metalness: isChrome ? 0.86 : isGlass ? 0.16 : Math.min(0.48, Math.max(0.24, srcMat.metalness ?? 0.34)),
    roughness: isChrome ? 0.14 : isGlass ? 0.08 : Math.min(0.32, Math.max(0.14, srcMat.roughness ?? 0.22)),
    clearcoat: 1.0,
    clearcoatRoughness: isGlass ? 0.04 : 0.07,
    reflectivity: 0.92,
    envMapIntensity: isGlass ? 2.05 : isChrome ? 1.95 : 1.72,
    transparent: Boolean(srcMat.transparent),
    opacity: srcMat.opacity ?? 1.0,
    side: srcMat.side ?? THREE.FrontSide,
  });
  return phys;
}

export function clearVehicleBundleCache() {
  _bundleCache.clear();
}

export function loadVehicleBundle(loader, rawVehicleId) {
  const carId = resolveValidVehicleId(rawVehicleId, null);
  const cfg = carId ? VEHICLE_REGISTRY[carId] : null;
  if (!cfg) {
    return Promise.reject(new Error(`Unknown vehicle GLB id: ${rawVehicleId}`));
  }
  if (_bundleCache.has(carId)) return _bundleCache.get(carId);

  const p = new Promise((resolve, reject) => {
    loader.load(
      cfg.url,
      (gltf) => {
        const scene = gltf.scene;
        scene.traverse((obj) => {
          if (!obj.isMesh) return;
          if (obj.geometry && !obj.geometry.attributes.normal) {
            obj.geometry.computeVertexNormals();
          }
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            if (!m) continue;
            if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
            if (m.emissiveMap) m.emissiveMap.colorSpace = THREE.SRGBColorSpace;
          }
        });
        scene.updateMatrixWorld(true);
        const box0 = new THREE.Box3().setFromObject(scene);
        const size0 = new THREE.Vector3();
        const center0 = new THREE.Vector3();
        box0.getSize(size0);
        box0.getCenter(center0);

        resolve({
          carId,
          cfg,
          baseScene: scene,
          isSkinned: hasSkinnedMesh(scene),
          protoSize: size0,
          protoCenter: center0,
          protoMinY: box0.min.y,
        });
      },
      undefined,
      (err) => {
        _bundleCache.delete(carId);
        reject(err);
      }
    );
  });

  _bundleCache.set(carId, p);
  return p;
}

export function instantiateVehicle3D(
  bundle,
  {
    paintColor = null,
    withHeadlights = true,
    withRoadLights = true,
    showShadow = true,
    castShadow = true,
  } = {}
) {
  const { baseScene, cfg, carId, isSkinned, protoSize, protoCenter, protoMinY } = bundle;
  const wrapper = new THREE.Group();
  wrapper.name = `Vehicle_${carId}`;

  const root = isSkinned ? SkeletonUtils.clone(baseScene) : baseScene.clone(true);
  const ownedMaterials = [];
  const paintNames = new Set((cfg.paintMaterialNames || []).map((s) => s.toLowerCase()));
  const wantTint = Boolean(paintColor && paintNames.size > 0);
  const tintColor = wantTint ? new THREE.Color(paintColor) : null;

  root.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.castShadow = Boolean(castShadow);
    obj.receiveShadow = true;

    const isArr = Array.isArray(obj.material);
    const mats = isArr ? obj.material : [obj.material];
    const nextMats = mats.map((m) => {
      if (!m) return m;
      const matNameLower = String(m.name || '').toLowerCase();
      const shouldTint = wantTint && tintColor && paintNames.has(matNameLower);
      const role = shouldTint ? 'body' : classifyVehicleMatRole(m, obj.name);
      const upgraded = upgradeToClearcoatPhysical(m, role, shouldTint ? tintColor : null);
      if (upgraded !== m && upgraded !== _tailLensMat && upgraded !== _headLensMat) {
        ownedMaterials.push(upgraded);
      }
      return upgraded;
    });
    obj.material = isArr ? nextMats : nextMats[0];
  });

  // Strict uniform scaling by THREE.Box3 longest horizontal axis (zero squashing!)
  const targetLen = (cfg.targetLength || 4.4) * (cfg.scaleMultiplier ?? 1.0);
  const targetWid = cfg.targetWidth || 1.82;
  const maxHoriz = Math.max(0.25, protoSize.x, protoSize.z);
  const scale = targetLen / maxHoriz;
  root.scale.setScalar(scale);

  // Center in X/Z, sit tire bottom exactly at y = 0 (+ optional yOffset)
  root.position.set(
    -protoCenter.x * scale,
    -protoMinY * scale + (cfg.yOffset ?? 0),
    -protoCenter.z * scale
  );

  // Optional per-vehicle orientation override (+X forward in Three.js)
  const orientPivot = new THREE.Group();
  if (cfg.rotationYOffset) {
    orientPivot.rotation.y = cfg.rotationYOffset;
  }
  orientPivot.add(root);
  wrapper.add(orientPivot);

  // Soft ground ambient contact shadow matching scaled vehicle footprint
  const ownedGeometries = [];
  if (showShadow) {
    const shadowW = Math.max(1.2, targetLen * 0.96);
    const shadowD = Math.max(1.0, targetWid * 1.06);
    const sGeo = new THREE.PlaneGeometry(shadowW, shadowD).rotateX(-Math.PI / 2);
    const sMat = new THREE.MeshBasicMaterial({
      color: SHADOW_HEX,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    ownedGeometries.push(sGeo);
    ownedMaterials.push(sMat);
    const contactShadow = new THREE.Mesh(sGeo, sMat);
    contactShadow.position.y = 0.026;
    wrapper.add(contactShadow);
  }

  // Bind optional named wheel nodes if present
  const wheels = [];
  for (const wName of ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR']) {
    const node = root.getObjectByName(wName);
    if (!node || !node.parent) continue;
    const isFront = wName === 'Wheel_FL' || wName === 'Wheel_FR';
    const pivot = new THREE.Group();
    pivot.position.copy(node.position);
    const spin = new THREE.Group();
    node.position.set(0, 0, 0);
    node.parent.add(pivot);
    pivot.add(spin);
    spin.add(node);
    wheels.push({ pivot, spin, front: isFront });
  }

  // Active HDR Red Taillights + Warm Front Headlights on all road vehicles (+X forward, -X rear)
  let headlightGroup = null;
  if (withRoadLights || withHeadlights) {
    headlightGroup = new THREE.Group();
    const spread = Math.max(0.42, targetWid * 0.34);
    const lampY = Math.min(0.82, Math.max(0.46, protoSize.y * scale * 0.38));
    const frontX = targetLen * 0.482;
    const rearX = -targetLen * 0.485;

    const tailGeo = new THREE.BoxGeometry(0.10, 0.14, 0.30);
    const tailHaloGeo = new THREE.PlaneGeometry(0.68, 0.34).rotateY(-Math.PI / 2);
    const headGeo = new THREE.SphereGeometry(0.11, 8, 6);
    ownedGeometries.push(tailGeo, tailHaloGeo, headGeo);

    for (const side of [-spread, spread]) {
      // Glowing HDR red taillight bar + rear bloom/reflection halo
      const tailLens = new THREE.Mesh(tailGeo, _tailLensMat);
      tailLens.position.set(rearX, lampY + 0.04, side);
      headlightGroup.add(tailLens);

      const tailHalo = new THREE.Mesh(tailHaloGeo, _tailHaloMat);
      tailHalo.position.set(rearX - 0.06, lampY + 0.04, side);
      headlightGroup.add(tailHalo);

      // Warm front headlight bulb
      const headLens = new THREE.Mesh(headGeo, _headLensMat);
      headLens.position.set(frontX, lampY, side);
      headlightGroup.add(headLens);
    }

    // Soft forward headlight cones (player gets slightly longer reach, traffic gets compact evening beams)
    const coneLen = withHeadlights ? 3.8 : 2.3;
    const coneRad = withHeadlights ? 0.62 : 0.44;
    const beamGeo = new THREE.ConeGeometry(coneRad, coneLen, 12, 1, true);
    ownedGeometries.push(beamGeo);
    for (const side of [-spread, spread]) {
      const cone = new THREE.Mesh(beamGeo, _headBeamMat);
      cone.rotation.z = Math.PI / 2;
      cone.position.set(frontX + coneLen * 0.5, lampY - 0.04, side);
      headlightGroup.add(cone);
    }

    wrapper.add(headlightGroup);
  }

  return {
    group: wrapper,
    carId,
    paintColor: paintColor || cfg.bodyColor,
    wheels,
    headlightGroup,
    isBlenderGlb: true,
    _ownedGeometries: ownedGeometries,
    _ownedMaterials: ownedMaterials,
  };
}

export function disposeVehicleInstance(inst) {
  if (!inst) return;
  if (Array.isArray(inst._ownedGeometries)) {
    for (const g of inst._ownedGeometries) {
      try { g.dispose(); } catch {}
    }
    inst._ownedGeometries.length = 0;
  }
  if (Array.isArray(inst._ownedMaterials)) {
    for (const m of inst._ownedMaterials) {
      try { m.dispose(); } catch {}
    }
    inst._ownedMaterials.length = 0;
  }
}
