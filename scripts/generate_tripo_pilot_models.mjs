#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const API_KEY = process.env.TRIPO_API_KEY;
if (!API_KEY) {
  console.error('Missing TRIPO_API_KEY environment variable');
  process.exit(1);
}

const BASE_V3 = 'https://openapi.tripo3d.ai/v3';
const BASE_V2 = 'https://api.tripo3d.ai/v2/openapi';
const UA = 'ProjectLoveFighter-AssetPipeline/3.0';
const MODELS_DIR = path.resolve('public/assets/models');
const CROPS_DIR = '/tmp/tripo_crops';

fs.mkdirSync(MODELS_DIR, { recursive: true });

const PILOT_SPECS = [
  {
    id: 'tobi',
    outFile: 'tobi.glb',
    polyTarget: 18000,
    views: {
      front: 'tobi_front.png',
      left: 'tobi_left.png',
      back: 'tobi_back.png',
      right: 'tobi_right.png',
    },
  },
  {
    id: 'anni',
    outFile: 'anni.glb',
    polyTarget: 18000,
    views: {
      front: 'anni_front.png',
      left: 'anni_left.png',
      back: 'anni_back.png',
    },
  },
  {
    id: 'ford_mustang',
    outFile: 'ford_mustang.glb',
    polyTarget: 18000,
    views: {
      front: 'mustang_front.png',
      left: 'mustang_left.png',
      back: 'mustang_back.png',
      right: 'mustang_right.png',
    },
  },
  {
    id: 'vw_eos',
    outFile: 'vw_eos.glb',
    polyTarget: 18000,
    views: {
      front: 'eos_front.png',
      left: 'eos_left.png',
      back: 'eos_back.png',
      right: 'eos_right.png',
    },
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
    const r = await apiJson(`${BASE_V3}/account/balance`);
    return r.data;
  } catch {
    const r = await apiJson(`${BASE_V2}/user/balance`);
    return r.data;
  }
}

async function uploadImage(filePath) {
  const buf = fs.readFileSync(filePath);
  const form = new FormData();
  const blob = new Blob([buf], { type: 'image/png' });
  form.append('file', blob, path.basename(filePath));
  const r = await apiJson(`${BASE_V3}/files`, {
    method: 'POST',
    body: form,
  });
  if (!r.data?.file_token) {
    throw new Error(`No file_token returned for ${filePath}: ${JSON.stringify(r)}`);
  }
  return r.data.file_token;
}

async function createMultiviewTask(spec) {
  const inputs = [];
  for (const [viewKey, filename] of Object.entries(spec.views)) {
    const fp = path.join(CROPS_DIR, filename);
    if (!fs.existsSync(fp)) throw new Error(`Missing crop file: ${fp}`);
    const token = await uploadImage(fp);
    console.log(`  [${spec.id}] uploaded ${viewKey} (${filename}) -> ${token.slice(0, 18)}...`);
    inputs.push({ [viewKey]: token });
  }
  const payload = {
    inputs,
    model: 'P2-20260801',
    face_limit: spec.polyTarget,
    texture: true,
    pbr: true,
  };
  const r = await apiJson(`${BASE_V3}/generation/multiview-to-model`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  console.log(`  [${spec.id}] created task ${r.data.task_id}`);
  return { taskId: r.data.task_id, model: payload.model, mode: 'multiview_to_model' };
}

async function createSingleImageFallback(spec) {
  const fp = path.join(CROPS_DIR, spec.views.front);
  const token = await uploadImage(fp);
  const payload = {
    input: token,
    model: 'P2-20260801',
    face_limit: spec.polyTarget,
    texture: true,
    pbr: true,
  };
  const r = await apiJson(`${BASE_V3}/generation/image-to-model`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  console.log(`  [${spec.id}] created fallback image_to_model task ${r.data.task_id}`);
  return { taskId: r.data.task_id, model: payload.model, mode: 'image_to_model' };
}

async function pollTask(specId, taskId, timeoutMs = 240_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const r = await apiJson(`${BASE_V3}/tasks/${taskId}`);
    const d = r.data || {};
    const status = d.status;
    const progress = d.progress ?? '?';
    if (status === 'success') {
      console.log(`  [${specId}] SUCCESS (credits=${d.credits_consumed ?? '?'}, usd=${d.cost_amount ?? '?'})`);
      return d;
    }
    if (status === 'failed' || status === 'cancelled' || status === 'banned' || status === 'expired') {
      throw new Error(`[${specId}] task ${taskId} ended with status=${status}: ${d.error_message || ''}`);
    }
    console.log(`  [${specId}] ${status} (${progress}%)...`);
    await new Promise((res) => setTimeout(res, 5000));
  }
  throw new Error(`[${specId}] task ${taskId} timed out after ${timeoutMs}ms`);
}

async function downloadGlb(spec, modelUrl) {
  const res = await fetch(modelUrl, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`Download failed HTTP ${res.status} for ${spec.id}`);
  const arr = Buffer.from(await res.arrayBuffer());
  if (arr.length < 1024 || arr.subarray(0, 4).toString('ascii') !== 'glTF') {
    throw new Error(`Invalid GLB header or tiny file for ${spec.id}: bytes=${arr.length} head=${arr.subarray(0, 4).toString('hex')}`);
  }
  const outPath = path.join(MODELS_DIR, spec.outFile);
  fs.writeFileSync(outPath, arr);
  console.log(`  [${spec.id}] saved ${outPath} (${(arr.length / 1024 / 1024).toFixed(2)} MB, magic=glTF)`);
  return arr.length;
}

async function main() {
  const filterArg = process.argv[2] || '';
  const targets = filterArg
    ? PILOT_SPECS.filter((s) => s.id === filterArg)
    : PILOT_SPECS;

  const startBal = await getBalance();
  console.log('Tripo3D start balance:', JSON.stringify(startBal));

  const manifestPath = path.join(MODELS_DIR, 'manifest.json');
  const existingManifest = fs.existsSync(manifestPath)
    ? JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
    : { version: '3.0.0', models: {} };

  const activeJobs = [];
  for (const spec of targets) {
    const outPath = path.join(MODELS_DIR, spec.outFile);
    if (fs.existsSync(outPath) && fs.statSync(outPath).size > 10000 && !process.env.FORCE_REGEN) {
      console.log(`[${spec.id}] already exists (${fs.statSync(outPath).size} bytes), skipping`);
      continue;
    }
    let job;
    try {
      job = await createMultiviewTask(spec);
    } catch (err) {
      console.warn(`  [${spec.id}] multiview failed (${err.message}); trying single-image fallback...`);
      job = await createSingleImageFallback(spec);
    }
    activeJobs.push({ spec, ...job });
  }

  if (activeJobs.length === 0) {
    console.log('No new models to generate.');
    return;
  }

  await Promise.all(
    activeJobs.map(async (job) => {
      const done = await pollTask(job.spec.id, job.taskId);
      const url = done.output?.model_url || done.output?.pbr_model || done.output?.model;
      if (!url) throw new Error(`No model_url in output for ${job.spec.id}: ${JSON.stringify(done.output)}`);
      const sizeBytes = await downloadGlb(job.spec, url);
      existingManifest.models[job.spec.id] = {
        modelId: job.spec.id,
        file: `./assets/models/${job.spec.outFile}`,
        sizeBytes,
        polyTarget: job.spec.polyTarget,
        tripoModel: job.model,
        mode: job.mode,
        creditsConsumed: done.credits_consumed ?? null,
        costUsd: done.cost_amount ?? null,
        generatedAt: new Date().toISOString(),
      };
    })
  );

  existingManifest.updatedAt = new Date().toISOString();
  fs.writeFileSync(manifestPath, JSON.stringify(existingManifest, null, 2) + '\n');

  const endBal = await getBalance();
  console.log('Tripo3D end balance:', JSON.stringify(endBal));
  console.log('Saved manifest:', manifestPath);
}

main().catch((err) => {
  console.error('FATAL:', err);
  process.exit(1);
});
