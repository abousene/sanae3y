// رمز QR بنمط البايت وتصحيح الأخطاء M، للإصدارات 1 إلى 10 (حتى 213 بايت).
const ECC = [10, 16, 26, 18, 24, 16, 18, 22, 22, 26]
const BLOCKS = [1, 1, 1, 2, 2, 4, 4, 4, 5, 5]
const ALIGN = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]]

// ضرب في الحقل GF(256)
function mul(x: number, y: number) {
  let z = 0
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d)
    z ^= ((y >>> i) & 1) * x
  }
  return z
}

// بايتات Reed-Solomon لكتلة واحدة
function remainder(data: number[], degree: number) {
  const divisor: number[] = Array(degree).fill(0)
  divisor[degree - 1] = 1
  let root = 1
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < degree; j++) divisor[j] = mul(divisor[j], root) ^ (divisor[j + 1] ?? 0)
    root = mul(root, 2)
  }
  const result: number[] = Array(degree).fill(0)
  for (const byte of data) {
    const factor = byte ^ result.shift()!
    result.push(0)
    divisor.forEach((c, i) => (result[i] ^= mul(c, factor)))
  }
  return result
}

const rawBytes = (v: number) => {
  let bits = (16 * v + 128) * v + 64
  if (v >= 2) {
    const n = Math.floor(v / 7) + 2
    bits -= (25 * n - 10) * n - 55
    if (v >= 7) bits -= 36
  }
  return Math.floor(bits / 8)
}

function codewords(text: Uint8Array) {
  let v = 1
  const room = (v: number) => rawBytes(v) - ECC[v - 1] * BLOCKS[v - 1]
  while (v <= 10 && 4 + (v < 10 ? 8 : 16) + text.length * 8 > room(v) * 8) v++
  if (v > 10) throw new Error('النص أطول من سعة الرمز')
  const bits: number[] = []
  const put = (value: number, length: number) => {
    for (let i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1)
  }
  put(4, 4)
  put(text.length, v < 10 ? 8 : 16)
  text.forEach((b) => put(b, 8))
  put(0, Math.min(4, room(v) * 8 - bits.length))
  put(0, (8 - (bits.length % 8)) % 8)
  const data: number[] = []
  for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2))
  for (let pad = 0xec; data.length < room(v); pad ^= 0xec ^ 0x11) data.push(pad)

  // التقسيم إلى كتل ثم تشبيكها
  const blocks = BLOCKS[v - 1]
  const short = blocks - (rawBytes(v) % blocks)
  const size = Math.floor(room(v) / blocks)
  const parts: number[][] = []
  for (let i = 0, at = 0; i < blocks; i++) {
    const length = size + (i < short ? 0 : 1)
    parts.push(data.slice(at, (at += length)))
  }
  const checks = parts.map((p) => remainder(p, ECC[v - 1]))
  const out: number[] = []
  for (let i = 0; i <= size; i++) for (const p of parts) if (i < p.length) out.push(p[i])
  for (let i = 0; i < ECC[v - 1]; i++) for (const c of checks) out.push(c[i])
  return { v, out }
}

const masks = [
  (x: number, y: number) => (x + y) % 2,
  (_: number, y: number) => y % 2,
  (x: number) => x % 3,
  (x: number, y: number) => (x + y) % 3,
  (x: number, y: number) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2,
  (x: number, y: number) => ((x * y) % 2) + ((x * y) % 3),
  (x: number, y: number) => (((x * y) % 2) + ((x * y) % 3)) % 2,
  (x: number, y: number) => (((x + y) % 2) + ((x * y) % 3)) % 2,
]

// كلما قلت النقاط كان المسح أسهل
function penalty(m: boolean[][]) {
  const size = m.length
  let score = 0
  let dark = 0
  const lines = [...m, ...m[0].map((_, x) => m.map((row) => row[x]))]
  for (const line of lines) {
    const s = line.map(Number).join('')
    for (const run of s.match(/0{5,}|1{5,}/g) ?? []) score += run.length - 2
    score += 40 * (s.match(/(?=10111010000|00001011101)/g)?.length ?? 0)
  }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    if (m[y][x]) dark++
    if (x && y && m[y][x] === m[y - 1][x] && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x - 1]) score += 3
  }
  return score + 10 * Math.floor(Math.abs((dark * 20) / (size * size) - 10))
}

/** مصفوفة الرمز: true مربع داكن. */
export function qr(text: string): boolean[][] {
  const { v, out } = codewords(new TextEncoder().encode(text))
  const size = v * 4 + 17
  const grid = () => Array.from({ length: size }, () => Array<boolean>(size).fill(false))
  const modules = grid()
  const fixed = grid()
  const set = (x: number, y: number, dark: boolean) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return
    modules[y][x] = dark
    fixed[y][x] = true
  }
  for (let i = 0; i < size; i++) {
    set(6, i, i % 2 === 0)
    set(i, 6, i % 2 === 0)
  }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const d = Math.max(Math.abs(dx), Math.abs(dy))
      set(cx + dx, cy + dy, d !== 2 && d !== 4)
    }
  }
  const at = ALIGN[v - 1]
  const last = at.length - 1
  at.forEach((cx, i) => at.forEach((cy, j) => {
    if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) return
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1)
  }))
  const format = (mask: number) => {
    let rem = mask
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537)
    const bits = ((mask << 10) | rem) ^ 0x5412
    const bit = (i: number) => ((bits >>> i) & 1) === 1
    for (let i = 0; i <= 5; i++) set(8, i, bit(i))
    set(8, 7, bit(6))
    set(8, 8, bit(7))
    set(7, 8, bit(8))
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i))
    for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i))
    for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i))
    set(8, size - 8, true)
  }
  format(0)
  if (v >= 7) {
    let rem = v
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25)
    const bits = (v << 12) | rem
    for (let i = 0; i < 18; i++) {
      const dark = ((bits >>> i) & 1) === 1
      const a = size - 11 + (i % 3)
      const b = Math.floor(i / 3)
      set(a, b, dark)
      set(b, a, dark)
    }
  }
  // البيانات في مسار متعرج من أسفل اليمين
  let i = 0
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5
    for (let n = 0; n < size; n++) for (let j = 0; j < 2; j++) {
      const x = right - j
      const y = ((right + 1) & 2) === 0 ? size - 1 - n : n
      if (fixed[y][x] || i >= out.length * 8) continue
      modules[y][x] = ((out[i >>> 3] >>> (7 - (i & 7))) & 1) === 1
      i++
    }
  }
  const apply = (mask: number) => {
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!fixed[y][x] && masks[mask](x, y) === 0) modules[y][x] = !modules[y][x]
    format(mask)
  }
  let best = 0
  let low = Infinity
  for (let mask = 0; mask < 8; mask++) {
    apply(mask)
    const score = penalty(modules)
    if (score < low) [low, best] = [score, mask]
    apply(mask)
  }
  apply(best)
  return modules
}
