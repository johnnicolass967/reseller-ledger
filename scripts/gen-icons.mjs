// Generates public/icon-192.png and public/icon-512.png with zero dependencies:
// a dark rounded square with an emerald dot — enough for a clean install icon.
import { deflateSync } from 'node:zlib'
import { writeFileSync, mkdirSync } from 'node:fs'

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})

function crc32(buf) {
  let c = 0xffffffff
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length)
  out.writeUInt32BE(data.length, 0)
  out.write(type, 4, 'ascii')
  data.copy(out, 8)
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length)
  return out
}

function png(size, pixelAt) {
  const raw = Buffer.alloc(size * (size * 4 + 1))
  for (let y = 0; y < size; y++) {
    const row = y * (size * 4 + 1)
    raw[row] = 0 // filter: none
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = pixelAt(x, y)
      const i = row + 1 + x * 4
      raw[i] = r
      raw[i + 1] = g
      raw[i + 2] = b
      raw[i + 3] = a
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // color type RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

const BG = [0x14, 0x10, 0x0a]
const DOT = [0xd8, 0xa8, 0x40]
const DOT2 = [0xf0, 0xd4, 0x88]

function makeIcon(size) {
  const r = size * 0.22 // corner radius
  const cx = size * 0.5
  const cy = size * 0.47
  const cr = size * 0.3
  const c2x = size * 0.7
  const c2y = size * 0.27
  const c2r = size * 0.1

  const inRoundedRect = (x, y) => {
    const dx = Math.max(r - x, x - (size - r), 0)
    const dy = Math.max(r - y, y - (size - r), 0)
    return dx * dx + dy * dy <= r * r
  }
  const inCircle = (x, y, ccx, ccy, ccr) => (x - ccx) ** 2 + (y - ccy) ** 2 <= ccr * ccr

  return png(size, (px, py) => {
    // 2x2 supersampling for smooth edges
    let acc = [0, 0, 0, 0]
    for (const ox of [0.25, 0.75]) {
      for (const oy of [0.25, 0.75]) {
        const x = px + ox
        const y = py + oy
        let c = [0, 0, 0, 0]
        if (inRoundedRect(x, y)) {
          c = [...BG, 255]
          if (inCircle(x, y, cx, cy, cr)) c = [...DOT, 255]
          if (inCircle(x, y, c2x, c2y, c2r)) c = [...DOT2, 255]
        }
        acc = acc.map((v, i) => v + c[i])
      }
    }
    return acc.map(v => Math.round(v / 4))
  })
}

mkdirSync('public', { recursive: true })
for (const size of [192, 512]) {
  writeFileSync(`public/icon-${size}.png`, makeIcon(size))
  console.log(`public/icon-${size}.png written`)
}
