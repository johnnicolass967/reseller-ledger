// Generates public/icon-192.png and public/icon-512.png with zero dependencies:
// a dark rounded square holding a gold warehouse with crates stacked inside.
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
const GOLD = [0xd8, 0xa8, 0x40]
const CRATE = [0xf0, 0xd4, 0x88]

// Warehouse drawn in a 0..1 design space, then shrunk about the centre so the
// whole thing survives the circular crop Android applies to maskable icons.
const SAFE = 0.85
const ROOF_TOP = 0.15
const ROOF_BASE = 0.43
const ROOF_HALF = 0.44
const FLOOR_TOP = 0.8
// [x0, y0, x1, y1] — three crates on the floor, two stacked on top
const CRATES = [
  [0.225, 0.66, 0.39, 0.795],
  [0.412, 0.66, 0.577, 0.795],
  [0.599, 0.66, 0.764, 0.795],
  [0.3185, 0.515, 0.4835, 0.65],
  [0.5055, 0.515, 0.6705, 0.65],
]
const STRAP = 0.014 // half-thickness of the dark band across each crate

function makeIcon(size) {
  const r = size * 0.22 // corner radius

  const inRoundedRect = (x, y) => {
    const dx = Math.max(r - x, x - (size - r), 0)
    const dy = Math.max(r - y, y - (size - r), 0)
    return dx * dx + dy * dy <= r * r
  }
  const inRect = (u, v, u0, v0, u1, v1) => u >= u0 && u <= u1 && v >= v0 && v <= v1
  const inRoof = (u, v) => {
    if (v < ROOF_TOP || v > ROOF_BASE) return false
    const half = ((v - ROOF_TOP) / (ROOF_BASE - ROOF_TOP)) * ROOF_HALF
    return Math.abs(u - 0.5) <= half
  }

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
          const u = (x / size - 0.5) / SAFE + 0.5
          const v = (y / size - 0.5) / SAFE + 0.5
          const structure =
            inRoof(u, v) ||
            inRect(u, v, 0.13, ROOF_BASE, 0.185, FLOOR_TOP) || // left wall
            inRect(u, v, 0.815, ROOF_BASE, 0.87, FLOOR_TOP) || // right wall
            inRect(u, v, 0.1, FLOOR_TOP, 0.9, 0.855) // floor
          if (structure) c = [...GOLD, 255]
          for (const [u0, v0, u1, v1] of CRATES) {
            if (inRect(u, v, u0, v0, u1, v1)) {
              c = Math.abs(v - (v0 + v1) / 2) <= STRAP ? [...BG, 255] : [...CRATE, 255]
            }
          }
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
