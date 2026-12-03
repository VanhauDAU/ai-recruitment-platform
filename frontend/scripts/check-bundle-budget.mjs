import { gzipSync } from 'node:zlib'
import { readFile, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'

const DIST_DIR = path.resolve('dist')
const MANIFEST_PATH = path.join(DIST_DIR, '.vite/manifest.json')
// Security updates on 2026-10-11 moved Axios/Tiptap to their patched releases
// (CI measured 320.3 KiB). `npm audit fix` on 2026-11-13 then patched
// DOMPurify, Vite, undici and follow-redirects; CI measured 326.9 KiB with no
// application code change, so the cap follows with a 1.6 KiB margin.
// 2026-11-20 (ADR-0023 GĐ1): the shell now renders its 204 initial messages
// (sign-in form, session notices, API error mapping) through Paraglide, and
// each message ships its vi and en text. CI-equivalent build measured
// 332.2 KiB; the cap follows with a 1.8 KiB margin.
// 2026-11-25: one initial vendor chunk plus side-effect-free slice barrels
// (vite.config.js) took the local build from 332.8 to 252.1 KiB. The cap drops
// to lock that in, keeping ~1 KiB for the CI gap plus a small margin.
// 2026-11-25 (#373, Dependabot frontend-minor-patch): React/React DOM
// 19.2.7 → 19.3.1 alone adds ~8.5 KiB to the `react` chunk, antd/Tiptap/Sentry
// minors ~4 KiB to `vendor`; no application code changed. Local 252.1 → 265.1,
// CI 265.9 KiB; the cap follows with a ~2 KiB margin.
// 2026-12-03 (bỏ antd, đợt 2): ConfigProvider/App của antd rời provider gốc, cổng ứng viên
// chạy trên design system; antd chỉ còn trong route quản trị tải lười. Local 260.5 → 162.8 KiB;
// trần hạ để khóa mức mới, chừa ~1 KiB lệch CI và biên nhỏ.
const INITIAL_JS_GZIP_BUDGET = 166 * 1024
// Shared account-setting styles now ship with the initial shell. The same
// 2026-11-13 toolchain update moved the measured CSS from under 38.0 to
// 38.1 KiB; keep a 0.4 KiB allowance while retaining a real cap.
// 2026-11-25: auth form styles left the shell with the barrel change (33.6 KiB).
const INITIAL_CSS_GZIP_BUDGET = 35 * 1024
const assetCache = new Map()

function getAssetPaths(indexHtml) {
  const matches = indexHtml.matchAll(
    /<(?:script|link)\b[^>]*(?:src|href)="([^"]+)"[^>]*>/g,
  )
  const assetPaths = [...matches]
    .map((match) => match[1])
    .filter((assetPath) => assetPath.startsWith('/assets/'))
    .map((assetPath) => assetPath.slice(1))

  return [...new Set(assetPaths)]
}

async function readAsset(assetPath) {
  const normalizedPath = assetPath.replace(/^\/+/, '')

  if (!assetCache.has(normalizedPath)) {
    assetCache.set(normalizedPath, (async () => {
      const fullPath = path.join(DIST_DIR, normalizedPath)
      const contents = await readFile(fullPath)
      const fileStats = await stat(fullPath)

      return {
        path: normalizedPath,
        bytes: fileStats.size,
        gzipBytes: gzipSync(contents).length,
      }
    })())
  }

  return assetCache.get(normalizedPath)
}

function totalGzipBytes(assets) {
  return assets.reduce((total, asset) => total + asset.gzipBytes, 0)
}

function formatKiB(bytes) {
  return `${(bytes / 1024).toFixed(1)} KiB`
}

function getManifestEntry(manifest, manifestKey) {
  const entry = manifest[manifestKey]

  if (!entry) {
    throw new Error(`Vite manifest references missing entry: ${manifestKey}`)
  }

  return entry
}

function manifestSource(manifestKey, entry) {
  return entry.src ?? manifestKey
}

function collectStaticChunkKeys(manifest, manifestKey, collected = new Set()) {
  if (collected.has(manifestKey)) {
    return collected
  }

  const entry = getManifestEntry(manifest, manifestKey)
  collected.add(manifestKey)

  for (const importedKey of entry.imports ?? []) {
    collectStaticChunkKeys(manifest, importedKey, collected)
  }

  return collected
}

async function describeChunk(manifest, [manifestKey, entry]) {
  const chunkAsset = await readAsset(entry.file)
  const stylesheets = await Promise.all((entry.css ?? []).map(readAsset))

  return {
    source: manifestSource(manifestKey, entry),
    name: entry.name ?? null,
    path: chunkAsset.path,
    bytes: chunkAsset.bytes,
    gzipBytes: chunkAsset.gzipBytes,
    isEntry: entry.isEntry === true,
    isDynamicEntry: entry.isDynamicEntry === true,
    imports: (entry.imports ?? [])
      .map((importedKey) => getManifestEntry(manifest, importedKey).file),
    dynamicImports: (entry.dynamicImports ?? [])
      .map((importedKey) => getManifestEntry(manifest, importedKey).file),
    stylesheets,
  }
}

async function describeDynamicRoute(
  manifest,
  [manifestKey, entry],
  initialAssetPaths,
) {
  const chunkKeys = collectStaticChunkKeys(manifest, manifestKey)
  const routeAssetPaths = new Set()
  const referencedAssets = new Set()

  for (const chunkKey of chunkKeys) {
    const chunk = getManifestEntry(manifest, chunkKey)
    routeAssetPaths.add(chunk.file)

    for (const stylesheetPath of chunk.css ?? []) {
      routeAssetPaths.add(stylesheetPath)
    }

    for (const referencedAssetPath of chunk.assets ?? []) {
      referencedAssets.add(referencedAssetPath)
    }
  }

  const incrementalAssetPaths = [...routeAssetPaths]
    .filter((assetPath) => !initialAssetPaths.has(assetPath))
    .sort()
  const incrementalAssets = await Promise.all(
    incrementalAssetPaths.map(readAsset),
  )
  const javascriptAssets = incrementalAssets
    .filter((asset) => asset.path.endsWith('.js'))
  const stylesheetAssets = incrementalAssets
    .filter((asset) => asset.path.endsWith('.css'))
  const source = manifestSource(manifestKey, entry)

  return {
    source,
    portal: source.match(/^src\/pages\/([^/]+)\//)?.[1] ?? 'shared',
    entryPath: entry.file,
    javascriptGzipBytes: totalGzipBytes(javascriptAssets),
    stylesheetsGzipBytes: totalGzipBytes(stylesheetAssets),
    totalGzipBytes: totalGzipBytes(incrementalAssets),
    incrementalAssets,
    referencedAssets: [...referencedAssets].sort(),
  }
}

const indexHtml = await readFile(path.join(DIST_DIR, 'index.html'), 'utf8')
const manifest = JSON.parse(await readFile(MANIFEST_PATH, 'utf8'))
const assets = await Promise.all(getAssetPaths(indexHtml).map(readAsset))
const initialJavaScript = assets.filter((asset) => asset.path.endsWith('.js'))
const initialStylesheets = assets.filter((asset) => asset.path.endsWith('.css'))
const initialJavaScriptGzipBytes = totalGzipBytes(initialJavaScript)
const initialStylesheetsGzipBytes = totalGzipBytes(initialStylesheets)
const manifestChunks = Object.entries(manifest)
  .filter(([, entry]) => entry.file.endsWith('.js'))
  .sort(([, left], [, right]) => left.file.localeCompare(right.file))
const chunks = await Promise.all(
  manifestChunks.map((manifestEntry) => describeChunk(manifest, manifestEntry)),
)
const initialAssetPaths = new Set(assets.map((asset) => asset.path))
const dynamicRouteEntries = manifestChunks
  .filter(([manifestKey, entry]) => (
    entry.isDynamicEntry === true
    && manifestSource(manifestKey, entry).startsWith('src/pages/')
  ))
  .sort(([leftKey, left], [rightKey, right]) => (
    manifestSource(leftKey, left).localeCompare(manifestSource(rightKey, right))
  ))
const dynamicRoutes = await Promise.all(
  dynamicRouteEntries.map((manifestEntry) => (
    describeDynamicRoute(manifest, manifestEntry, initialAssetPaths)
  )),
)

const report = {
  generatedAt: new Date().toISOString(),
  budgets: {
    initialJavaScriptGzipBytes: INITIAL_JS_GZIP_BUDGET,
    initialStylesheetsGzipBytes: INITIAL_CSS_GZIP_BUDGET,
  },
  initial: {
    javascriptGzipBytes: initialJavaScriptGzipBytes,
    stylesheetsGzipBytes: initialStylesheetsGzipBytes,
    assets,
  },
  chunks,
  dynamicRoutes,
}

await writeFile(path.join(DIST_DIR, 'bundle-stats.json'), `${JSON.stringify(report, null, 2)}\n`)

console.log(`Initial JavaScript: ${formatKiB(initialJavaScriptGzipBytes)} / ${formatKiB(INITIAL_JS_GZIP_BUDGET)} gzip`)
console.log(`Initial CSS: ${formatKiB(initialStylesheetsGzipBytes)} / ${formatKiB(INITIAL_CSS_GZIP_BUDGET)} gzip`)
console.log(`Measured chunks: ${chunks.length}; dynamic routes: ${dynamicRoutes.length}`)
console.log('Bundle report: dist/bundle-stats.json')

const overBudget = [
  ['Initial JavaScript', initialJavaScriptGzipBytes, INITIAL_JS_GZIP_BUDGET],
  ['Initial CSS', initialStylesheetsGzipBytes, INITIAL_CSS_GZIP_BUDGET],
].filter(([, actual, budget]) => actual > budget)

if (overBudget.length > 0) {
  for (const [name, actual, budget] of overBudget) {
    console.error(`${name} exceeds its gzip budget by ${formatKiB(actual - budget)}.`)
  }
  process.exitCode = 1
}
