#!/usr/bin/env node
// Project Love Fighter v3.2.0 — Rebuild outline-free Tripo3D V3 heroes (Tobi & Anni)
// Uses corrected v3.2 A-pose renders:
//   - Tobi: significantly more muscular physique, mustache, forearm & back-of-hand rose tattoos
//   - Anni: shorter chin-to-neck wavy bob hair above shoulders, pink bear snapback, cargo denim skirt
// Auto-rigs (v3.0-20260909) and retargets preset:idle, preset:walk, preset:run (animate_in_place=true).

import fs from 'node:fs';
import path from 'node:path';

const API_KEY = process.env.TRIPO_API_KEY;
if (!API_KEY) {
  console.error('Missing TRIPO_API_KEY environment variable');
  process.exit(1);
}

const BASE_V3 = 'https://openapi.tripo3d.ai/v3';
const BASE_V2 = 'https://api.tripo3d.ai/v2/openapi';
const UA = 'ProjectLoveFighter-AssetPipeline/3.2';
const MODELS_DIR = path.resolve('public/assets/models');
const INPUT_DIR = '/tmp/tripo_v32_inputs';
fs.mkdirSync(MODELS_DIR, { recursive: true });

const HERO_SPECS = [
  { id: 'tobi', inputFile: 'tobi_apose_v32.png', polyTarget: 20000 },
  { id: 'anni', inputFile: 'anni_apose_v32.png', polyTarget: 20000 },
];

const ANIMS = [
  { key: 'idle', preset: 'preset:idle' },
  { key: 'walk', preset: 'preset:walk' },
  { key: 'run', preset: 'preset:run' },
];

async function apiJson(url, opts = {}) {
  const res = await fetch(url, {
    ...opts,
    headers: {
      Authorization: `Bearer ${API_KEY}`,
      'User-Agent': UA,
      ...(opts.headers || {}),
    },
  });
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`HTTP ${res.status} non-JSON from ${url}: ${text.slice(0, 300)}`);
  }
  if (!res.ok || (typeof json.code === 'number' && json.code !== 0)) {
    throw new Error(`API error HTTP ${res.status} from ${url}: ${JSON.stringify(json)}`);
  }
  return json;
}

async function getBalance() {
  try {
    return (await apiJson(`${BASE_V3}/account/balance`)).data;
  } catch {
    return (await apiJson(`${BASE_V2}/user/balance`)).data;
  }
}

async function uploadImage(filePath) {
  const buf = fs.readFileSync(filePath);
  const ext = filePath.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg';
  const form = new FormData();
  form.append('file', new Blob([buf], { type: ext }), path.basename(filePath));
  const r = await apiJson(`${BASE_V3}/files`, { method: 'POST', body: form });
  if (!r.data?.file_token) {
    throw new Error(`No file_token returned for ${filePath}: ${JSON.stringify(r)}`);
  }
  return r.data.file_token;
}

async function pollTask(label, taskId, timeoutMs = 300_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const r = await apiJson(`${BASE_V3}/tasks/${taskId}`);
    const d = r.data || {};
    if (d.status === 'success') {
      console.log(`  [${label}] SUCCESS (credits=${d.credits_consumed ?? '?'}, usd=${d.cost_amount ?? '?'})`);
      return d;
    }
    if (['failed', 'cancelled', 'banned', 'expired'].includes(d.status)) {
      throw new Error(`[${label}] task ${taskId} ended status=${d.status}: ${d.error_message || ''}`);
    }
    console.log(`  [${label}] ${d.status} (${d.progress ?? '?'}%)...`);
    await new Promise((res) => setTimeout(res, 5000));
  }
  throw new Error(`[${label}] task ${taskId} timed out after ${timeoutMs}ms`);
}

async function downloadGlb(label, url, outPath) {
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`Download HTTP ${res.status} for ${label}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 10_000 || buf.subarray(0, 4).toString('ascii') !== 'glTF') {
    throw new Error(`Invalid GLB for ${label}: bytes=${buf.length}`);
  }
  fs.writeFileSync(outPath, buf);
  console.log(`  [${label}] saved ${path.basename(outPath)} (${(buf.length / 1024 / 1024).toFixed(2)} MB)`);
  return buf.length;
}

async function buildOneHero(spec) {
  const fp = path.join(INPUT_DIR, spec.inputFile);
  if (!fs.existsSync(fp)) throw new Error(`Missing input image: ${fp}`);
  console.log(`\n=== Generating & Rigging ${spec.id} (v3.2 outline-free A-pose) ===`);
  const token = await uploadImage(fp);
  console.log(`  [${spec.id}] uploaded ${spec.inputFile} -> ${token.slice(0, 18)}...`);

  const genPayload = {
    input: token,
    model: 'P2-20260801',
    face_limit: spec.polyTarget,
    texture: true,
    pbr: true,
  };
  const genRes = await apiJson(`${BASE_V3}/generation/image-to-model`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(genPayload),
  });
  const modelTaskId = genRes.data.task_id;
  console.log(`  [${spec.id}] model task: ${modelTaskId}`);
  const genDone = await pollTask(`${spec.id}_model`, modelTaskId);
  const modelUrl = genDone.output?.model_url || genDone.output?.pbr_model || genDone.output?.model;
  if (!modelUrl) throw new Error(`No model_url for ${spec.id}: ${JSON.stringify(genDone.output)}`);
  const modelBytes = await downloadGlb(`${spec.id}_model`, modelUrl, path.join(MODELS_DIR, `${spec.id}.glb`));

  // Auto-rig biped
  const rigRes = await apiJson(`${BASE_V3}/animations/rig`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      input: modelTaskId,
      model: 'v3.0-20260909',
      rig_type: 'biped',
      out_format: 'glb',
    }),
  });
  const rigTaskId = rigRes.data.task_id;
  console.log(`  [${spec.id}] rig task: ${rigTaskId}`);
  const rigDone = await pollTask(`${spec.id}_rig`, rigTaskId);

  // Retarget idle, walk, run in parallel (animate_in_place=true)
  const clips = {};
  await Promise.all(
    ANIMS.map(async (anim) => {
      const rt = await apiJson(`${BASE_V3}/animations/retarget`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          input: rigTaskId,
          animation: anim.preset,
          animate_in_place: true,
          export_with_geometry: true,
          out_format: 'glb',
        }),
      });
      console.log(`  [${spec.id}_${anim.key}] retarget task: ${rt.data.task_id}`);
      const done = await pollTask(`${spec.id}_${anim.key}`, rt.data.task_id);
      const url = done.output?.model_url || done.output?.model;
      if (!url) throw new Error(`No model_url for ${spec.id}_${anim.key}`);
      const sizeBytes = await downloadGlb(`${spec.id}_${anim.key}`, url, path.join(MODELS_DIR, `${spec.id}_${anim.key}.glb`));
      clips[anim.key] = {
        file: `./assets/models/${spec.id}_${anim.key}.glb`,
        sizeBytes,
        preset: anim.preset,
        creditsConsumed: done.credits_consumed ?? null,
      };
    })
  );

  // Clean up any leftover *_rigged.glb so verify_v3_1.py passes cleanly
  for (const dead of [`${spec.id}_rigged.glb`]) {
    const dp = path.join(MODELS_DIR, dead);
    if (fs.existsSync(dp)) fs.unlinkSync(dp);
  }

  return {
    model: {
      modelId: spec.id,
      file: `./assets/models/${spec.id}.glb`,
      sizeBytes: modelBytes,
      polyTarget: spec.polyTarget,
      tripoModel: genPayload.model,
      mode: 'image_to_model_v32_outline_free',
      taskId: modelTaskId,
      creditsConsumed: genDone.credits_consumed ?? null,
      costUsd: genDone.cost_amount ?? null,
      generatedAt: new Date().toISOString(),
    },
    animation: {
      rigTaskId,
      rigModel: 'v3.0-20260909',
      rigCredits: rigDone.credits_consumed ?? null,
      clips,
    },
  };
}

async function main() {
  const startBal = await getBalance();
  console.log('Tripo3D v3.2 start balance:', JSON.stringify(startBal));

  const manifestPath = path.join(MODELS_DIR, 'manifest.json');
  const manifest = fs.existsSync(manifestPath)
    ? JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
    : { version: '3.2.0', models: {}, animations: {} };
  manifest.models = manifest.models || {};
  manifest.animations = manifest.animations || {};

  // Run both heroes in parallel for speed!
  const results = await Promise.all(HERO_SPECS.map((s) => buildOneHero(s)));
  for (let i = 0; i < HERO_SPECS.length; i++) {
    const id = HERO_SPECS[i].id;
    manifest.models[id] = results[i].model;
    manifest.animations[id] = results[i].animation;
  }

  const endBal = await getBalance();
  console.log('Tripo3D v3.2 end balance:', JSON.stringify(endBal));
  manifest.version = '3.2.0';
  manifest.updatedAt = new Date().toISOString();
  manifest.lastTripoLedger = {
    startBalance: startBal.balance,
    endBalance: endBal.balance,
    creditsSpent: Number(startBal.balance) - Number(endBal.balance),
    startUsd: startBal.balance_amount,
    endUsd: endBal.balance_amount,
    ranAt: new Date().toISOString(),
  };
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
  console.log('Updated manifest.json successfully.');
}

main().catch((err) => {
  console.error('FATAL:', err);
  process.exit(1);
});
