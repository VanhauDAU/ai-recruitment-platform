#!/usr/bin/env node
// Dựng bộ avatar mascot mặc định từ khung hình render 3D (tools/avatar_render.py).
// Mỗi biến thể = một chuyển động + một nền màu, ra hai file:
//   <motion>-<tone>.webp  ảnh tĩnh ở tư thế đặc trưng (poster)
//   <motion>-<tone>.mp4   H.264 lặp vòng: chuyển động từ tư thế đặc trưng rồi đứng yên
// Nền được nướng vào ảnh nên video không cần kênh alpha (chạy mọi trình duyệt).
//
// npm run build:mascot-avatars -- --src ~/Downloads/procv-mascot-3d/avatar/frames

import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const SIZE = 192
const FPS = 20
const HOLD_SECONDS = 2
const DEFAULT_SOURCE = join(homedir(), 'Downloads', 'procv-mascot-3d', 'avatar', 'frames')
const OUTPUT = resolve(import.meta.dirname, '../public/images/mascot/avatars')
const FFMPEG = process.env.FFMPEG || 'ffmpeg'
const CWEBP = process.env.CWEBP || 'cwebp'

// Thứ tự phải khớp MASCOT_AVATAR_MOTIONS trong src/shared/ui/core/mascot-avatar.js.
// peak: khung tư thế đặc trưng (làm poster và điểm bắt đầu vòng lặp).
// tones: [tâm, viền] của nền cho tone 1 và tone 2.
const MOTIONS = [
  ['hello', 36, [['#d8ebff', '#8ec0ff'], ['#fff1d6', '#ffc46b']]],
  ['thumbs-up', 13, [['#dcf7ea', '#86dcb3'], ['#f6e6ff', '#d29cf0']]],
  ['think', 22, [['#ebe5ff', '#b39dff'], ['#dff1fa', '#86c6e6']]],
  ['celebrate', 20, [['#ffe9d9', '#ffae78'], ['#e9f7dc', '#a8d983']]],
  ['peek', 38, [['#ffe6ee', '#ff9fbb'], ['#ffe8e1', '#ff9f88']]],
  ['hold-cv', 40, [['#fff7d1', '#ffd54f'], ['#ffe6f3', '#f59fcd']]],
  ['search', 40, [['#d9f7f7', '#6fd3d8'], ['#f7eddc', '#e0bd84']]],
  ['talk', 52, [['#e3e8ff', '#97a8ff'], ['#d9f7ee', '#72d1b2']]],
]

function sourceDir() {
  const index = process.argv.indexOf('--src')
  return resolve(index > -1 ? process.argv[index + 1].replace(/^~/, homedir()) : DEFAULT_SOURCE)
}

function run(command, args) {
  execFileSync(command, args, { stdio: ['ignore', 'ignore', 'inherit'] })
}

// Nền tròn: sáng ở phía trên-trái, đậm dần ra viền.
function background(inner, outer, path) {
  const [a, b] = [inner, outer].map((hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)))
  const t = `clip(hypot(X-W*0.38,Y-H*0.3)/(W*0.82),0,1)`
  const channel = (i) => `${a[i]}+(${b[i] - a[i]})*${t}`
  run(FFMPEG, [
    '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', `color=s=${SIZE}x${SIZE}:c=black,format=rgb24`,
    '-vf', `geq=r='${channel(0)}':g='${channel(1)}':b='${channel(2)}'`, '-frames:v', '1', '-update', '1', path,
  ])
}

const source = sourceDir()
const work = mkdtempSync(join(tmpdir(), 'mascot-avatars-'))
mkdirSync(OUTPUT, { recursive: true })

try {
  for (const [motion, peak, tones] of MOTIONS) {
    const dir = join(source, motion)
    if (!existsSync(dir)) throw new Error(`Thiếu khung hình: ${dir}`)
    const frames = readdirSync(dir).filter((name) => name.endsWith('.png')).sort()
    // Vòng lặp: đặc trưng → hết đoạn → đầu đoạn → về lại đặc trưng rồi đứng yên.
    const order = [...frames.slice(peak), ...frames.slice(0, peak), ...Array(HOLD_SECONDS * FPS).fill(frames[peak])]
    const sequence = join(work, motion)
    mkdirSync(sequence)
    order.forEach((name, i) => copyFileSync(join(dir, name), join(sequence, `${String(i).padStart(4, '0')}.png`)))

    tones.forEach(([inner, outer], index) => {
      const id = `${motion}-${index + 1}`
      const bg = join(work, `${id}-bg.png`)
      background(inner, outer, bg)
      run(FFMPEG, [
        '-loglevel', 'error', '-y', '-loop', '1', '-i', bg, '-framerate', String(FPS), '-i', join(sequence, '%04d.png'),
        '-filter_complex', '[0][1]overlay=shortest=1,format=yuv420p', '-r', String(FPS),
        '-c:v', 'libx264', '-preset', 'veryslow', '-crf', '27', '-tune', 'animation',
        '-movflags', '+faststart', '-an', join(OUTPUT, `${id}.mp4`),
      ])
      const poster = join(work, `${id}.png`)
      run(FFMPEG, ['-loglevel', 'error', '-y', '-i', bg, '-i', join(dir, frames[peak]), '-filter_complex', 'overlay', '-update', '1', poster])
      run(CWEBP, ['-quiet', '-q', '82', '-m', '6', '-sharp_yuv', poster, '-o', join(OUTPUT, `${id}.webp`)])
      console.log(`✓ ${id}`)
    })
  }
} finally {
  rmSync(work, { recursive: true, force: true })
}
