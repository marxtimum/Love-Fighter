// Project Love Fighter V2 – Core Asset Loader & Preload Cache (V2-M1)

const imageCache = new Map();
const inFlight = new Map();

/**
 * Returns the cached HTMLImageElement for a URL if already loaded, else null.
 * @param {string} url
 * @returns {HTMLImageElement|null}
 */
export function getCachedImage(url) {
  if (!url) return null;
  const img = imageCache.get(url);
  if (!img) return null;
  return img.complete && img.naturalWidth > 0 ? img : null;
}

/**
 * Preloads a single image URL with in-flight deduplication.
 * Resolves to the loaded HTMLImageElement, or null on error / non-browser env.
 * @param {string} url
 * @returns {Promise<HTMLImageElement|null>}
 */
export function preloadImage(url) {
  if (!url || typeof url !== 'string') return Promise.resolve(null);
  const cached = getCachedImage(url);
  if (cached) return Promise.resolve(cached);

  if (inFlight.has(url)) return inFlight.get(url);

  if (typeof Image === 'undefined') {
    return Promise.resolve(null);
  }

  const promise = new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      imageCache.set(url, img);
      inFlight.delete(url);
      resolve(img);
    };
    img.onerror = () => {
      inFlight.delete(url);
      resolve(null);
    };
    img.src = url;
  });

  inFlight.set(url, promise);
  return promise;
}

/**
 * Preloads a list of unique image URLs in parallel.
 * Never rejects; returns a summary object with loaded count and failures.
 * @param {string[]} urls
 * @returns {Promise<{ total: number, loaded: number, failed: string[], images: Map<string, HTMLImageElement> }>}
 */
export async function preloadAssetList(urls = []) {
  const unique = Array.from(new Set((Array.isArray(urls) ? urls : []).filter((u) => typeof u === 'string' && u.length > 0)));
  const images = new Map();
  const failed = [];

  await Promise.all(
    unique.map(async (url) => {
      const img = await preloadImage(url);
      if (img) {
        images.set(url, img);
      } else {
        failed.push(url);
      }
    })
  );

  return {
    total: unique.length,
    loaded: images.size,
    failed,
    images,
  };
}

/**
 * Preloads core startup assets (aliases preloadAssetList with batching hook).
 * @param {string[]} urls
 * @returns {Promise<{ total: number, loaded: number, failed: string[], images: Map<string, HTMLImageElement> }>}
 */
export async function preloadCoreAssets(urls = []) {
  return preloadAssetList(urls);
}

/**
 * Resolves a logical 3D/model asset name to its relative GLB path.
 * @param {string} name
 * @returns {string}
 */
export function resolveModelPath(name) {
  const clean = String(name || '')
    .trim()
    .replace(/^\/+/, '')
    .replace(/\.glb$/i, '');
  return `./assets/models/${clean}.glb`;
}
