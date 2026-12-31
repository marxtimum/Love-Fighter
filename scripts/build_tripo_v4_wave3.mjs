#!/usr/bin/env node
// Project Love Fighter v4.0 (Wave 3) — Strictly Idempotent Tripo3D Character, Outfit & Crossover Pokemon Pipeline
// Rules (Mandatory Correction A5):
// - Checks disk (`public/assets/models/...`) for valid >5KB `glTF` header BEFORE every Tripo3D API call.
// - Persists task ledger in `/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/351d65ac-fbe7-44a7-bfc4-cd400fc2114b/scratch/tripo_wave3_ledger.json`
//   so partial jobs resume without double-spending credits.
// - Saves every `.glb` immediately to disk upon download.
// - Gracefully falls back to static `.glb` if biped auto-rig rejects chibi proportions, or logs low-credit skips without aborting.
// - NEVER prints or logs TRIPO_API_KEY.

import fs from 'node:fs';
import path from 'node:path';

const API_KEY = process.env.TRIPO_API_KEY;
if (!API_KEY) {
  console.error('Missing TRIPO_API_KEY environment variable');
  process.exit(1);
}

const BASE_V3 = 'https://openapi.tripo3d.ai/v3';
const BASE_V2 = 'https://api.tripo3d.ai/v2/openapi';
const UA = 'ProjectLoveFighter-Wave3Pipeline/4.0';

const ARTIFACT_DIR =
  '/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/351d65ac-fbe7-44a7-bfc4-cd400fc2114b';
const LEDGER_PATH = path.join(ARTIFACT_DIR, 'scratch', 'tripo_wave3_ledger.json');

const MODELS_DIR = path.resolve('public/assets/models');
const NPCS_DIR = path.resolve('public/assets/models/npcs');
const POKE_DIR = path.resolve('public/assets/models/pokemon');

fs.mkdirSync(MODELS_DIR, { recursive: true });
fs.mkdirSync(NPCS_DIR, { recursive: true });
fs.mkdirSync(POKE_DIR, { recursive: true });
fs.mkdirSync(path.dirname(LEDGER_PATH), { recursive: true });

const JOBS = [
  // 1. Tobi Alternate Outfits (3D Rigged)
  {
    id: 'tobi_casual_leather',
    kind: 'hero',
    inputPath: path.join(ARTIFACT_DIR, 'ref_tobi_leather_3d_1798691304315.jpg'),
    polyTarget: 16000,
    outDir: MODELS_DIR,
    keepStatic: true,
    anims: ['idle', 'walk'],
  },
  {
    id: 'tobi_sport_mcfit',
    kind: 'hero',
    inputPath: path.join(ARTIFACT_DIR, 'ref_tobi_sport_3d_1798691302978.jpg'),
    polyTarget: 16000,
    outDir: MODELS_DIR,
    keepStatic: true,
    anims: ['idle', 'walk'],
  },
  {
    id: 'tobi_date_sexy',
    kind: 'hero',
    inputPath: path.join(ARTIFACT_DIR, 'ref_tobi_date_3d_1798691303452.jpg'),
    polyTarget: 16000,
    outDir: MODELS_DIR,
    keepStatic: true,
    anims: ['idle', 'walk'],
  },
  // 2. Anni Alternate Outfits (3D Rigged — all with shoulder-length hair!)
  {
    id: 'anni_sport_mcfit',
    kind: 'hero',
    inputPath: path.join(ARTIFACT_DIR, 'ref_anni_sport_3d_1798691266424.jpg'),
    polyTarget: 16000,
    outDir: MODELS_DIR,
    keepStatic: true,
    anims: ['idle', 'walk'],
  },
  {
    id: 'anni_date_sexy',
    kind: 'hero',
    inputPath: path.join(ARTIFACT_DIR, 'ref_anni_sexy_3d_1798691304826.jpg'),
    polyTarget: 16000,
    outDir: MODELS_DIR,
    keepStatic: true,
    anims: ['idle', 'walk'],
  },
  // 3. Crossover Pokemon (Static Textured 3D GLBs for pokemon3D.js)
  {
    id: 'brian_griffin',
    kind: 'pokemon',
    inputPath: path.join(ARTIFACT_DIR, 'ref_brian_3d_1798691399615.jpg'),
    polyTarget: 10000,
    outDir: POKE_DIR,
    keepStatic: true,
    anims: [],
  },
  {
    id: 'spongebob',
    kind: 'pokemon',
    inputPath: path.join(ARTIFACT_DIR, 'ref_spongebob_3d_1798691402322.jpg'),
    polyTarget: 10000,
    outDir: POKE_DIR,
    keepStatic: true,
    anims: [],
  },
  // 4. Crossover Gang Members (3D Rigged)
  {
    id: 'npc_dark_magician_girl',
    kind: 'npc',
    inputPath: path.join(ARTIFACT_DIR, 'ref_magician_girl_3d_1798691363658.jpg'),
    polyTarget: 12000,
    outDir: NPCS_DIR,
    keepStatic: false,
    anims: ['idle', 'walk'],
  },
  {
    id: 'npc_yugi_muto',
    kind: 'npc',
    inputPath: path.join(ARTIFACT_DIR, 'ref_yugi_3d_1798691361665.jpg'),
    polyTarget: 12000,
    outDir: NPCS_DIR,
    keepStatic: false,
    anims: ['idle', 'walk'],
  },
  {
    id: 'npc_stewie_griffin',
    kind: 'npc',
    inputPath: path.join(ARTIFACT_DIR, 'ref_stewie_3d_1798691440095.jpg'),
    polyTarget: 10000,
    outDir: NPCS_DIR,
    keepStatic: false,
    anims: ['idle', 'walk'],
  },
  {
    id: 'npc_peter_griffin',
    kind: 'npc',
    inputPath: path.join(ARTIFACT_DIR, 'ref_peter_3d_1798691399701.jpg'),
    polyTarget: 12000,
    outDir: NPCS_DIR,
    keepStatic: false,
    anims: ['idle', 'walk'],
  },
];

function isValidGlbOnDisk(fp) {
  try {
    if (!fs.existsSync(fp)) return false;
    const st = fs.statSync(fp);
    if (st.size < 5000) return false;
    const fd = fs.openSync(fp, 'r');
    const hdr = Buffer.alloc(4);
    fs.readSync(fd, hdr, 0, 4, 0);
    fs.closeSync(fd);
    return hdr.toString('ascii') === 'glTF';
  } catch {
    return false;
  }
}

function loadLedger() {
  try {
    if (fs.existsSync(LEDGER_PATH)) {
      return JSON.parse(fs.readFileSync(LEDGER_PATH, 'utf8'));
    }
  } catch {
    // Ignore corrupt ledger
  }
  return {};
}

function saveLedger(ledger) {
  fs.writeFileSync(LEDGER_PATH, JSON.stringify(ledger, null, 2) + '\n');
}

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
    throw new Error(`HTTP ${res.status} non-JSON from ${url}: ${text.slice(0, 260)}`);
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
  const mime = filePath.endsWith('.png') ? 'image/png' : 'image/jpeg';
  const form = new FormData();
  form.append('file', new Blob([buf], { type: mime }), path.basename(filePath));
  const r = await apiJson(`${BASE_V3}/files`, { method: 'POST', body: form });
  if (!r.data?.file_token) throw new Error(`No file_token for ${path.basename(filePath)}`);
  return r.data.file_token;
}

async function pollTask(label, taskId, timeoutMs = 420_000) {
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
  if (buf.length < 5000 || buf.subarray(0, 4).toString('ascii') !== 'glTF') {
    throw new Error(`Invalid GLB for ${label}: bytes=${buf.length}`);
  }
  const tmpPath = `${outPath}.tmp.${process.pid}`;
  fs.writeFileSync(tmpPath, buf);
  fs.renameSync(tmpPath, outPath);
  console.log(`  [${label}] saved ${path.relative(process.cwd(), outPath)} (${(buf.length / 1024 / 1024).toFixed(2)} MB)`);
  return buf.length;
}

function isJobFullySatisfiedOnDisk(job) {
  if (job.keepStatic) {
    if (!isValidGlbOnDisk(path.join(job.outDir, `${job.id}.glb`))) return false;
  }
  for (const animKey of job.anims) {
    if (!isValidGlbOnDisk(path.join(job.outDir, `${job.id}_${animKey}.glb`))) return false;
  }
  return true;
}

const ledger = loadLedger();

async function processJob(job) {
  // 1. Strict Disk Idempotency Check BEFORE any API call!
  if (isJobFullySatisfiedOnDisk(job)) {
    console.log(`[SKIP IDEMPOTENT] ${job.id} already exists on disk (0 credits spent).`);
    return { id: job.id, kind: job.kind, skipped: true };
  }

  if (!fs.existsSync(job.inputPath)) {
    throw new Error(`Missing reference image for ${job.id}: ${job.inputPath}`);
  }

  const balNow = await getBalance();
  const minCredits = job.anims.length > 0 ? 140 : 95;
  if (Number(balNow.balance) < minCredits) {
    console.warn(`[LOW CREDITS] Skipping ${job.id}: balance=${balNow.balance} < ${minCredits}`);
    return { id: job.id, kind: job.kind, skippedLowCredits: true, balance: balNow.balance };
  }

  ledger[job.id] = ledger[job.id] || {};

  // 2. Generate base 3D model (or reuse completed modelTaskId from ledger)
  let modelTaskId = ledger[job.id].modelTaskId || null;
  let genDone = null;
  if (modelTaskId) {
    try {
      genDone = await pollTask(`${job.id}_model_resume`, modelTaskId, 30_000);
    } catch {
      modelTaskId = null;
    }
  }

  if (!modelTaskId) {
    console.log(`\n=== [${job.id}] Uploading ref & generating 3D mesh ===`);
    const token = await uploadImage(job.inputPath);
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
          pbr: false,
        }),
      });
    } catch {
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
    modelTaskId = genRes.data.task_id;
    ledger[job.id].modelTaskId = modelTaskId;
    saveLedger(ledger);
    genDone = await pollTask(`${job.id}_model`, modelTaskId);
  }

  const modelUrl = genDone.output?.model_url || genDone.output?.pbr_model || genDone.output?.model;
  if (!modelUrl) throw new Error(`No model_url for ${job.id}`);

  const staticOut = path.join(job.outDir, `${job.id}.glb`);
  let staticBytes = 0;
  if (job.keepStatic) {
    if (!isValidGlbOnDisk(staticOut)) {
      staticBytes = await downloadGlb(`${job.id}_static`, modelUrl, staticOut);
    } else {
      staticBytes = fs.statSync(staticOut).size;
    }
  }

  if (job.anims.length === 0) {
    return {
      id: job.id,
      kind: job.kind,
      model: {
        modelId: job.id,
        file: `./assets/models/pokemon/${job.id}.glb`,
        sizeBytes: staticBytes,
        polyTarget: job.polyTarget,
        tripoModel: 'P2-20260801',
        mode: 'palworld_v40_stylized',
        taskId: modelTaskId,
        generatedAt: new Date().toISOString(),
      },
    };
  }

  // 3. Auto-rig biped + retarget idle/walk (with graceful static fallback if chibi proportions fail biped rig)
  try {
    let rigTaskId = ledger[job.id].rigTaskId || null;
    let rigDone = null;
    if (rigTaskId) {
      try {
        rigDone = await pollTask(`${job.id}_rig_resume`, rigTaskId, 30_000);
      } catch {
        rigTaskId = null;
      }
    }
    if (!rigTaskId) {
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
      rigTaskId = rigRes.data.task_id;
      ledger[job.id].rigTaskId = rigTaskId;
      saveLedger(ledger);
      rigDone = await pollTask(`${job.id}_rig`, rigTaskId, 25_000);
    }

    const relPrefix = job.kind === 'npc' ? './assets/models/npcs' : './assets/models';
    const clips = {};
    for (const animKey of job.anims) {
      const outFile = path.join(job.outDir, `${job.id}_${animKey}.glb`);
      if (isValidGlbOnDisk(outFile)) {
        clips[animKey] = {
          file: `${relPrefix}/${job.id}_${animKey}.glb`,
          sizeBytes: fs.statSync(outFile).size,
          preset: `preset:${animKey}`,
        };
        continue;
      }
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
      const sizeBytes = await downloadGlb(`${job.id}_${animKey}`, url, outFile);
      clips[animKey] = {
        file: `${relPrefix}/${job.id}_${animKey}.glb`,
        sizeBytes,
        preset: `preset:${animKey}`,
      };
    }

    return {
      id: job.id,
      kind: job.kind,
      model: {
        modelId: job.id,
        file: job.keepStatic ? `${relPrefix}/${job.id}.glb` : clips.idle.file,
        sizeBytes: staticBytes || clips.idle?.sizeBytes || 0,
        polyTarget: job.polyTarget,
        tripoModel: 'P2-20260801',
        mode: 'palworld_v40_stylized',
        taskId: modelTaskId,
        generatedAt: new Date().toISOString(),
      },
      animation: {
        rigTaskId,
        rigModel: 'v3.0-20260909',
        rigCredits: rigDone?.credits_consumed ?? null,
        clips,
      },
    };
  } catch (rigErr) {
    console.warn(`  [${job.id}] Biped rig fallback to static Tripo3D mesh (${rigErr.message})`);
    const relPrefix = job.kind === 'npc' ? './assets/models/npcs' : './assets/models';
    for (const animKey of job.anims) {
      const outFile = path.join(job.outDir, `${job.id}_${animKey}.glb`);
      if (!isValidGlbOnDisk(outFile)) {
        if (isValidGlbOnDisk(staticOut)) {
          fs.copyFileSync(staticOut, outFile);
        } else {
          await downloadGlb(`${job.id}_${animKey}_static_fallback`, modelUrl, outFile);
        }
      }
    }
    return {
      id: job.id,
      kind: job.kind,
      staticFallbackUsed: true,
      model: {
        modelId: job.id,
        file: `${relPrefix}/${job.id}_idle.glb`,
        polyTarget: job.polyTarget,
        tripoModel: 'P2-20260801',
        mode: 'palworld_v40_static_fallback',
        taskId: modelTaskId,
        generatedAt: new Date().toISOString(),
      },
    };
  }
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
  console.log('Tripo3D v4.0 Wave 3 start balance:', JSON.stringify(startBal));

  const results = await runPool(JOBS, 3, processJob);

  const endBal = await getBalance();
  console.log('Tripo3D v4.0 Wave 3 end balance:', JSON.stringify(endBal));

  const manifestPath = path.join(MODELS_DIR, 'manifest.json');
  const manifest = fs.existsSync(manifestPath)
    ? JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
    : { version: '4.0.0', models: {}, animations: {} };
  manifest.models = manifest.models || {};
  manifest.animations = manifest.animations || {};

  for (const r of results) {
    if (!r || r.error || r.skipped || r.skippedLowCredits) continue;
    if (r.model) manifest.models[r.id] = r.model;
    if (r.animation) manifest.animations[r.id] = r.animation;
  }
  manifest.version = '4.0.0';
  manifest.updatedAt = new Date().toISOString();
  manifest.lastTripoWave3Ledger = {
    startBalance: startBal.balance,
    endBalance: endBal.balance,
    creditsSpent: Number(startBal.balance) - Number(endBal.balance),
    ranAt: new Date().toISOString(),
    summary: results.map((r) => ({
      id: r?.id,
      skipped: Boolean(r?.skipped),
      skippedLowCredits: Boolean(r?.skippedLowCredits),
      staticFallbackUsed: Boolean(r?.staticFallbackUsed),
      error: r?.error || null,
    })),
  };
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
  console.log('Wave 3 Tripo3D manifest updated cleanly.');

  const failed = results.filter((r) => r?.error);
  if (failed.length > 0) {
    console.warn('Some Tripo3D jobs reported errors:', JSON.stringify(failed));
  }
}

main().catch((err) => {
  console.error('FATAL:', err.message);
  process.exit(1);
});
