#!/usr/bin/env node
// Auto-rigs Tobi & Anni on Tripo3D V3 (skeleton v3.0-20260909) and retargets
// preset:idle, preset:walk, preset:run (animate_in_place=true) into public/assets/models/.

import fs from 'node:fs';
import path from 'node:path';

const API_KEY = process.env.TRIPO_API_KEY;
if (!API_KEY) {
  console.error('Missing TRIPO_API_KEY');
  process.exit(1);
}

const BASE_V3 = 'https://openapi.tripo3d.ai/v3';
const BASE_V2 = 'https://api.tripo3d.ai/v2/openapi';
const UA = 'ProjectLoveFighter-AssetPipeline/3.1';
const MODELS_DIR = path.resolve('public/assets/models');
fs.mkdirSync(MODELS_DIR, { recursive: true });

const HERO_TASKS = [
  { id: 'tobi', modelTaskId: '27493e18-a689-4987-9de7-3ae47a2da5b8', glbPath: path.join(MODELS_DIR, 'tobi.glb') },
  { id: 'anni', modelTaskId: '35ba1205-ce2d-44ea-b0f1-5be281f067a9', glbPath: path.join(MODELS_DIR, 'anni.glb') },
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

async function pollTask(label, taskId, timeoutMs = 240_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const r = await apiJson(`${BASE_V3}/tasks/${taskId}`);
    const d = r.data || {};
    if (d.status === 'success') {
      console.log(`  [${label}] SUCCESS (credits=${d.credits_consumed ?? '?'}, usd=${d.cost_amount ?? '?'})`);
      return d;
    }
    if (['failed', 'cancelled', 'banned', 'expired'].includes(d.status)) {
      throw new Error(`[${label}] task ${taskId} failed: status=${d.status} ${d.error_message || ''}`);
    }
    console.log(`  [${label}] ${d.status} (${d.progress ?? '?'}%)...`);
    await new Promise((res) => setTimeout(res, 4500));
  }
  throw new Error(`[${label}] task ${taskId} timed out`);
}

async function downloadFile(label, url, outPath) {
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`Download HTTP ${res.status} for ${label}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 1024 || buf.subarray(0, 4).toString('ascii') !== 'glTF') {
    throw new Error(`Invalid GLB for ${label}: bytes=${buf.length} magic=${buf.subarray(0, 4).toString('hex')}`);
  }
  fs.writeFileSync(outPath, buf);
  console.log(`  [${label}] saved ${path.basename(outPath)} (${(buf.length / 1024 / 1024).toFixed(2)} MB)`);
  return buf.length;
}

async function importLocalGlbAsTask(hero) {
  console.log(`  [${hero.id}] uploading local GLB for import fallback...`);
  const buf = fs.readFileSync(hero.glbPath);
  const form = new FormData();
  form.append('file', new Blob([buf], { type: 'model/gltf-binary' }), path.basename(hero.glbPath));
  const up = await apiJson(`${BASE_V3}/files`, { method: 'POST', body: form });
  const token = up.data.file_token;
  const imp = await apiJson(`${BASE_V3}/models/import`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ input: token }),
  });
  const done = await pollTask(`${hero.id}_import`, imp.data.task_id);
  return done.task_id;
}

async function rigAndAnimateHero(hero) {
  console.log(`\n=== Processing ${hero.id} ===`);
  let rigTaskId;
  try {
    const r = await apiJson(`${BASE_V3}/animations/rig`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        input: hero.modelTaskId,
        model: 'v3.0-20260909',
        rig_type: 'biped',
        out_format: 'glb',
      }),
    });
    rigTaskId = r.data.task_id;
  } catch (err) {
    console.warn(`  [${hero.id}] direct rig failed (${err.message}), trying import fallback...`);
    const freshTaskId = await importLocalGlbAsTask(hero);
    const r = await apiJson(`${BASE_V3}/animations/rig`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        input: freshTaskId,
        model: 'v3.0-20260909',
        rig_type: 'biped',
        out_format: 'glb',
      }),
    });
    rigTaskId = r.data.task_id;
  }

  console.log(`  [${hero.id}] rig task: ${rigTaskId}`);
  const rigDone = await pollTask(`${hero.id}_rig`, rigTaskId);
  const rigUrl = rigDone.output?.model_url || rigDone.output?.model;
  if (rigUrl) {
    await downloadFile(`${hero.id}_rigged`, rigUrl, path.join(MODELS_DIR, `${hero.id}_rigged.glb`));
  }

  // Retarget each animation clip in parallel with animate_in_place=true
  const clipResults = {};
  await Promise.all(
    ANIMS.map(async (anim) => {
      const outPath = path.join(MODELS_DIR, `${hero.id}_${anim.key}.glb`);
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
      console.log(`  [${hero.id}_${anim.key}] retarget task: ${rt.data.task_id}`);
      const done = await pollTask(`${hero.id}_${anim.key}`, rt.data.task_id);
      const url = done.output?.model_url || done.output?.model;
      if (!url) throw new Error(`No model_url for ${hero.id}_${anim.key}: ${JSON.stringify(done.output)}`);
      const sizeBytes = await downloadFile(`${hero.id}_${anim.key}`, url, outPath);
      clipResults[anim.key] = {
        file: `./assets/models/${hero.id}_${anim.key}.glb`,
        sizeBytes,
        preset: anim.preset,
        creditsConsumed: done.credits_consumed ?? null,
      };
    })
  );

  return { rigTaskId, rigCredits: rigDone.credits_consumed ?? null, clips: clipResults };
}

async function main() {
  const filter = process.argv[2] || '';
  const targets = filter ? HERO_TASKS.filter((h) => h.id === filter) : HERO_TASKS;
  const startBal = await getBalance();
  console.log('Tripo3D start balance:', JSON.stringify(startBal));

  const manifestPath = path.join(MODELS_DIR, 'manifest.json');
  const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : { version: '3.1.0', models: {} };
  manifest.animations = manifest.animations || {};

  for (const hero of targets) {
    const res = await rigAndAnimateHero(hero);
    manifest.animations[hero.id] = res;
  }

  manifest.version = '3.1.0';
  manifest.updatedAt = new Date().toISOString();
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');

  const endBal = await getBalance();
  console.log('Tripo3D end balance:', JSON.stringify(endBal));
  console.log('Updated manifest:', manifestPath);
}

main().catch((err) => {
  console.error('FATAL:', err);
  process.exit(1);
});
