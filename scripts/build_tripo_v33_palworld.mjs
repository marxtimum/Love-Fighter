#!/usr/bin/env node
// Project Love Fighter v3.3.0 — Unified Palworld-Stylized 3D Asset & Character Rig Pipeline
// Generates:
//  - Rebuilt Palworld-stylized Tobi & Anni (tight high-res face crop, albedo-clean, idle/walk/run)
//  - Exact reference-matched Ford Mustang GT (black S550 Shelby 'URLAUB') & VW Eos Cabrio raw 3D meshes
//  - Full Palworld-stylized 3D rigged NPCs & Street Gangs (Trump, Polizei, Oma, Bloods, AfD, Skinhead, Citizen M/F)

import fs from 'node:fs';
import path from 'node:path';

const API_KEY = process.env.TRIPO_API_KEY;
if (!API_KEY) {
  console.error('Missing TRIPO_API_KEY environment variable');
  process.exit(1);
}

const BASE_V3 = 'https://openapi.tripo3d.ai/v3';
const BASE_V2 = 'https://api.tripo3d.ai/v2/openapi';
const UA = 'ProjectLoveFighter-PalworldPipeline/3.3';
const MODELS_DIR = path.resolve('public/assets/models');
const NPCS_DIR = path.resolve('public/assets/models/npcs');
const RAW_CARS_DIR = '/tmp/tripo_v33_raw_cars';
const INPUT_DIR = '/tmp/tripo_v33_inputs';

fs.mkdirSync(MODELS_DIR, { recursive: true });
fs.mkdirSync(NPCS_DIR, { recursive: true });
fs.mkdirSync(RAW_CARS_DIR, { recursive: true });

const JOBS = [
  // Wave 1: Heroes & Signature Cars
  {
    id: 'tobi',
    kind: 'hero',
    inputFile: 'tobi.png',
    polyTarget: 20000,
    preferPbr: false,
    outDir: MODELS_DIR,
    keepStatic: true,
    anims: ['idle', 'walk', 'run'],
  },
  {
    id: 'anni',
    kind: 'hero',
    inputFile: 'anni.png',
    polyTarget: 20000,
    preferPbr: false,
    outDir: MODELS_DIR,
    keepStatic: true,
    anims: ['idle', 'walk', 'run'],
  },
  {
    id: 'ford_mustang',
    kind: 'car',
    inputFile: 'ford_mustang.png',
    polyTarget: 24000,
    preferPbr: true,
    outPath: path.join(RAW_CARS_DIR, 'ford_mustang_tripo.glb'),
  },
  {
    id: 'vw_eos',
    kind: 'car',
    inputFile: 'vw_eos.png',
    polyTarget: 22000,
    preferPbr: true,
    outPath: path.join(RAW_CARS_DIR, 'vw_eos_tripo.glb'),
  },
  // Wave 2: All Street Gangs & Town NPCs (rigged idle + walk!)
  {
    id: 'npc_trump',
    kind: 'npc',
    inputFile: 'npc_trump.png',
    polyTarget: 10000,
    preferPbr: false,
    outDir: NPCS_DIR,
    keepStatic: false,
    anims: ['idle', 'walk'],
  },
  {
    id: 'npc_polizei',
    kind: 'npc',
    inputFile: 'npc_polizei.png',
    polyTarget: 10000,
    preferPbr: false,
    outDir: NPCS_DIR,
    keepStatic: false,
    anims: ['idle', 'walk'],
  },
  {
    id: 'npc_oma',
    kind: 'npc',
    inputFile: 'npc_oma.png',
    polyTarget: 10000,
    preferPbr: false,
    outDir: NPCS_DIR,
    keepStatic: false,
    anims: ['idle', 'walk'],
  },
  {
    id: 'npc_bloods',
    kind: 'npc',
    inputFile: 'npc_bloods.png',
    polyTarget: 10000,
    preferPbr: false,
    outDir: NPCS_DIR,
    keepStatic: false,
    anims: ['idle', 'walk'],
  },
  {
    id: 'npc_afd',
    kind: 'npc',
    inputFile: 'npc_afd.png',
    polyTarget: 10000,
    preferPbr: false,
    outDir: NPCS_DIR,
    keepStatic: false,
    anims: ['idle', 'walk'],
  },
  {
    id: 'npc_skinhead',
    kind: 'npc',
    inputFile: 'npc_skinhead.png',
    polyTarget: 10000,
    preferPbr: false,
    outDir: NPCS_DIR,
    keepStatic: false,
    anims: ['idle', 'walk'],
  },
  {
    id: 'npc_citizen',
    kind: 'npc',
    inputFile: 'npc_citizen.png',
    polyTarget: 10000,
    preferPbr: false,
    outDir: NPCS_DIR,
    keepStatic: false,
    anims: ['idle', 'walk'],
  },
  {
    id: 'npc_citizen_f',
    kind: 'npc',
    inputFile: 'npc_citizen_f.png',
    polyTarget: 10000,
    preferPbr: false,
    outDir: NPCS_DIR,
    keepStatic: false,
    anims: ['idle', 'walk'],
    optionalIfLowCredits: true,
  },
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
  const form = new FormData();
  form.append('file', new Blob([buf], { type: 'image/png' }), path.basename(filePath));
  const r = await apiJson(`${BASE_V3}/files`, { method: 'POST', body: form });
  if (!r.data?.file_token) throw new Error(`No file_token for ${filePath}`);
  return r.data.file_token;
}

async function pollTask(label, taskId, timeoutMs = 360_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const r = await apiJson(`${BASE_V3}/tasks/${taskId}`);
    const d = r.data || {};
    if (d.status === 'success') {
      console.log(`  [${label}] SUCCESS (credits=${d.credits_consumed ?? '?'})`);
      return d;
    }
    if (['failed', 'cancelled', 'banned', 'expired'].includes(d.status)) {
      throw new Error(`[${label}] task ${taskId} status=${d.status}: ${d.error_message || ''}`);
    }
    await new Promise((res) => setTimeout(res, 4500));
  }
  throw new Error(`[${label}] task ${taskId} timed out`);
}

async function downloadGlb(label, url, outPath) {
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`Download HTTP ${res.status} for ${label}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 5_000 || buf.subarray(0, 4).toString('ascii') !== 'glTF') {
    throw new Error(`Invalid GLB for ${label}: bytes=${buf.length}`);
  }
  fs.writeFileSync(outPath, buf);
  console.log(`  [${label}] saved ${outPath} (${(buf.length / 1024 / 1024).toFixed(2)} MB)`);
  return buf.length;
}

async function processJob(job) {
  const balNow = await getBalance();
  const minNeeded = job.kind === 'car' ? 95 : 130;
  if (Number(balNow.balance) < minNeeded) {
    if (job.optionalIfLowCredits) {
      console.warn(`[${job.id}] Skipping optional job (balance=${balNow.balance} < ${minNeeded})`);
      return null;
    }
    console.warn(`[${job.id}] Low balance (${balNow.balance}), attempting anyway...`);
  }

  const fp = path.join(INPUT_DIR, job.inputFile);
  if (!fs.existsSync(fp)) throw new Error(`Missing input: ${fp}`);
  console.log(`\n=== [${job.id}] Uploading & generating 3D model ===`);
  const token = await uploadImage(fp);

  let genRes;
  try {
    genRes = await apiJson(`${BASE_V3}/generation/image-to-model`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        input: token,
        model: 'P2-20260801',
        face_limit: job.polyTarget,
        texture: true,
        pbr: Boolean(job.preferPbr),
      }),
    });
  } catch (err) {
    console.warn(`  [${job.id}] preferPbr=${job.preferPbr} fallback to pbr:true: ${err.message}`);
    genRes = await apiJson(`${BASE_V3}/generation/image-to-model`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        input: token,
        model: 'P2-20260801',
        face_limit: job.polyTarget,
        texture: true,
        pbr: true,
      }),
    });
  }

  const modelTaskId = genRes.data.task_id;
  const genDone = await pollTask(`${job.id}_model`, modelTaskId);
  const modelUrl = genDone.output?.model_url || genDone.output?.pbr_model || genDone.output?.model;
  if (!modelUrl) throw new Error(`No model_url for ${job.id}: ${JSON.stringify(genDone.output)}`);

  if (job.kind === 'car') {
    const bytes = await downloadGlb(`${job.id}_raw`, modelUrl, job.outPath);
    return { id: job.id, kind: 'car', rawPath: job.outPath, sizeBytes: bytes, taskId: modelTaskId, credits: genDone.credits_consumed };
  }

  let staticBytes = 0;
  const staticOut = path.join(job.outDir, `${job.id}.glb`);
  if (job.keepStatic) {
    staticBytes = await downloadGlb(`${job.id}_static`, modelUrl, staticOut);
  }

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
  const rigDone = await pollTask(`${job.id}_rig`, rigTaskId);

  const clips = {};
  await Promise.all(
    job.anims.map(async (animKey) => {
      const rt = await apiJson(`${BASE_V3}/animations/retarget`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          input: rigTaskId,
          animation: `preset:${animKey}`,
          animate_in_place: true,
          export_with_geometry: true,
          out_format: 'glb',
        }),
      });
      const done = await pollTask(`${job.id}_${animKey}`, rt.data.task_id);
      const url = done.output?.model_url || done.output?.model;
      if (!url) throw new Error(`No url for ${job.id}_${animKey}`);
      const outFile = path.join(job.outDir, `${job.id}_${animKey}.glb`);
      const sizeBytes = await downloadGlb(`${job.id}_${animKey}`, url, outFile);
      const relPrefix = job.kind === 'npc' ? './assets/models/npcs' : './assets/models';
      clips[animKey] = {
        file: `${relPrefix}/${job.id}_${animKey}.glb`,
        sizeBytes,
        preset: `preset:${animKey}`,
        creditsConsumed: done.credits_consumed ?? null,
      };
    })
  );

  // Ensure no *_rigged.glb intermediate files remain
  const deadRig = path.join(job.outDir, `${job.id}_rigged.glb`);
  if (fs.existsSync(deadRig)) fs.unlinkSync(deadRig);

  const relPrefix = job.kind === 'npc' ? './assets/models/npcs' : './assets/models';
  return {
    id: job.id,
    kind: job.kind,
    model: {
      modelId: job.id,
      file: job.keepStatic ? `${relPrefix}/${job.id}.glb` : clips.idle.file,
      sizeBytes: staticBytes || clips.idle?.sizeBytes || 0,
      polyTarget: job.polyTarget,
      tripoModel: 'P2-20260801',
      mode: 'palworld_v33_stylized',
      taskId: modelTaskId,
      creditsConsumed: genDone.credits_consumed ?? null,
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

async function runPool(items, concurrency, fn) {
  const results = [];
  let idx = 0;
  async function worker() {
    while (idx < items.length) {
      const myIdx = idx++;
      try {
        results[myIdx] = await fn(items[myIdx]);
      } catch (err) {
        console.error(`[Job ${items[myIdx].id}] ERROR:`, err.message);
        results[myIdx] = { id: items[myIdx].id, error: err.message };
      }
    }
  }
  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  return results;
}

async function main() {
  const startBal = await getBalance();
  console.log('Tripo3D v3.3 start balance:', JSON.stringify(startBal));

  // Wave 1 first (heroes + Mustang + Eos concurrently)
  const wave1 = JOBS.slice(0, 4);
  const wave2 = JOBS.slice(4);
  const res1 = await runPool(wave1, 4, processJob);
  const midBal = await getBalance();
  console.log('Tripo3D v3.3 after Wave 1 balance:', JSON.stringify(midBal));

  const res2 = await runPool(wave2, 3, processJob);
  const endBal = await getBalance();
  console.log('Tripo3D v3.3 end balance:', JSON.stringify(endBal));

  const manifestPath = path.join(MODELS_DIR, 'manifest.json');
  const manifest = fs.existsSync(manifestPath)
    ? JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
    : { version: '3.3.0', models: {}, animations: {} };
  manifest.models = manifest.models || {};
  manifest.animations = manifest.animations || {};

  for (const r of [...res1, ...res2]) {
    if (!r || r.error) continue;
    if (r.kind === 'hero' || r.kind === 'npc') {
      manifest.models[r.id] = r.model;
      manifest.animations[r.id] = r.animation;
    }
  }
  manifest.version = '3.3.0';
  manifest.updatedAt = new Date().toISOString();
  manifest.lastTripoLedger = {
    startBalance: startBal.balance,
    endBalance: endBal.balance,
    creditsSpent: Number(startBal.balance) - Number(endBal.balance),
    ranAt: new Date().toISOString(),
  };
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
  console.log('Saved updated manifest.json cleanly.');
}

main().catch((e) => {
  console.error('FATAL:', e);
  process.exit(1);
});
