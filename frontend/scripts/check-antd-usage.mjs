// Ratchet bỏ antd (ADR-0036): đếm tệp trong src/ (bỏ test) còn import `antd` hoặc
// `@ant-design/*`, theo vùng (lớp + cổng, như check-i18n). Mỗi vùng chỉ được giảm; giảm rồi
// chạy `--update` để khóa mức mới. Design system (shared/ui/core, data-table, layout,
// theme) không được import antd.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const FRONTEND_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SRC_DIR = path.join(FRONTEND_DIR, 'src')
const BASELINE_PATH = path.join(FRONTEND_DIR, 'scripts/antd-baseline.json')
const ANTD_IMPORT = /from\s+['"](antd|@ant-design\/[\w-]+)(\/[^'"]*)?['"]/
const DESIGN_SYSTEM = /^src\/shared\/ui\/(core|data-table|layout|theme)\//
const SKIPPED = [/\.test\.jsx?$/, /\/tests?\//, /^src\/test\//, /^src\/shared\/config\/i18n\/paraglide\//]

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) return walk(full)
    return /\.jsx?$/.test(entry.name) ? [full] : []
  })
}

function areaOf(relative) {
  const [, layer, portal] = relative.split('/')
  if (!portal) return 'src'
  return ['pages', 'widgets', 'features'].includes(layer) && !portal.includes('.') ? `${layer}/${portal}` : layer
}

const errors = []
const counts = {}
for (const file of walk(SRC_DIR)) {
  const relative = path.relative(FRONTEND_DIR, file).split(path.sep).join('/')
  if (SKIPPED.some((pattern) => pattern.test(relative))) continue
  if (!ANTD_IMPORT.test(readFileSync(file, 'utf8'))) continue
  if (DESIGN_SYSTEM.test(relative)) errors.push(`${relative}: design system không được import antd`)
  const area = areaOf(relative)
  counts[area] = (counts[area] ?? 0) + 1
}

let baseline = null
try {
  baseline = JSON.parse(readFileSync(BASELINE_PATH, 'utf8'))
} catch {
  // Chưa có baseline: --update tạo mới từ số đo hiện tại.
}

const areas = [...new Set([...Object.keys(counts), ...Object.keys(baseline ?? {})])].sort()
for (const area of areas) {
  const count = counts[area] ?? 0
  const allowed = baseline?.[area] ?? 0
  if (baseline && count > allowed) {
    errors.push(`${area}: ${count} tệp import antd, vượt mức khóa ${allowed}. Dùng @/shared/ui/core thay antd.`)
  }
}

if (process.argv.includes('--update')) {
  const next = Object.fromEntries(areas.map((area) => [area, baseline ? Math.min(counts[area] ?? 0, baseline[area] ?? 0) : counts[area] ?? 0]))
  writeFileSync(BASELINE_PATH, `${JSON.stringify(next, null, 2)}\n`)
  console.log(`Đã ghi ${path.relative(FRONTEND_DIR, BASELINE_PATH)}`)
} else if (!baseline) {
  errors.push('Thiếu scripts/antd-baseline.json; chạy `node scripts/check-antd-usage.mjs --update`.')
}

if (errors.length) {
  console.error(errors.join('\n'))
  process.exit(1)
}
const total = Object.values(counts).reduce((sum, count) => sum + count, 0)
console.log(`antd ratchet: ${total} tệp còn import antd`)
