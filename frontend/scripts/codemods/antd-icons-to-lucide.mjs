// Codemod tạm thời của đợt bỏ antd (ADR-0036; xóa khi antd gỡ hẳn): đổi icon
// `@ant-design/icons` sang `lucide-react` theo antd-icon-map.json. Tên đích luôn có hậu tố
// `Icon` (SearchIcon) để không đụng component cùng tên (Link, Menu, Image…). Icon lucide nhận
// cỡ 1em như antd nhờ rule `.lucide` trong index.css.
// Dùng: node scripts/codemods/antd-icons-to-lucide.mjs <tệp hoặc thư mục>...
// In ra tệp cần sửa tay: icon chưa có trong bảng, prop `spin`/`rotate`, CSS còn `.anticon`.
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const MAP = JSON.parse(readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'antd-icon-map.json'), 'utf8'))
const IMPORT = /import\s*\{([^}]*)\}\s*from\s*['"]@ant-design\/icons['"]\s*;?\n?/g
const PLACEHOLDER = '/*__LUCIDE_IMPORT__*/\n'
const LUCIDE = /import\s*\{([^}]*)\}\s*from\s*['"]lucide-react['"]\s*;?\n?/

function files(target) {
  if (statSync(target).isDirectory()) return readdirSync(target).flatMap((name) => files(path.join(target, name)))
  return /\.jsx?$/.test(target) ? [target] : []
}

const notes = []
let changed = 0
for (const file of process.argv.slice(2).flatMap(files)) {
  let source = readFileSync(file, 'utf8')
  if (!source.includes('@ant-design/icons')) continue
  const kept = []
  const added = new Set()
  const renames = []
  let placed = false
  source = source.replace(IMPORT, (_, names) => {
    for (const raw of names.split(',').map((item) => item.trim()).filter(Boolean)) {
      const [name, alias] = raw.split(/\s+as\s+/)
      if (!MAP[name]) {
        kept.push(raw)
        continue
      }
      added.add(`${MAP[name]}Icon`)
      renames.push([alias || name, `${MAP[name]}Icon`])
    }
    // Import mới nằm đúng chỗ import antd đầu tiên để giữ thứ tự import của tệp.
    if (placed) return ''
    placed = true
    return PLACEHOLDER
  })
  for (const [local, target] of renames) source = source.replace(new RegExp(`\\b${local}\\b`, 'g'), target)
  const lucide = source.match(LUCIDE)
  const names = new Set([...(lucide ? lucide[1].split(',').map((item) => item.trim()).filter(Boolean) : []), ...added])
  const lucideImport = `import { ${[...names].sort().join(', ')} } from 'lucide-react'\n`
  const antdImport = kept.length ? `import { ${kept.join(', ')} } from '@ant-design/icons'\n` : ''
  if (lucide) source = source.replace(LUCIDE, '')
  source = source.replace(PLACEHOLDER, antdImport + lucideImport)
  writeFileSync(file, source)
  changed += 1
  if (kept.length) notes.push(`${file}: còn icon antd chưa ánh xạ: ${kept.join(', ')}`)
  if (/Icon\b[^>]*\b(spin|rotate|twoToneColor)\b/.test(source)) notes.push(`${file}: kiểm tra prop spin/rotate/twoToneColor`)
  const css = readdirSync(path.dirname(file)).filter((name) => name.endsWith('.css')).map((name) => path.join(path.dirname(file), name))
  for (const sheet of css) {
    if (existsSync(sheet) && readFileSync(sheet, 'utf8').includes('.anticon')) notes.push(`${sheet}: còn selector .anticon`)
  }
}
console.log(`Đã đổi icon trong ${changed} tệp`)
if (notes.length) console.log([...new Set(notes)].join('\n'))
