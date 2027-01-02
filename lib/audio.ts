export const MAX_VOICE_BYTES = 800 * 1024
export const VOICE_SECONDS = 60

/** نوع التسجيل من بايتاته الأولى، لا من اسم الملف */
export function audioKind(b: Uint8Array): { ext: 'webm' | 'm4a' | 'ogg'; type: string } | null {
  const at = (i: number, text: string) => [...text].every((c, n) => b[i + n] === c.charCodeAt(0))
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return { ext: 'webm', type: 'audio/webm' }
  if (at(4, 'ftyp')) return { ext: 'm4a', type: 'audio/mp4' }
  if (at(0, 'OggS')) return { ext: 'ogg', type: 'audio/ogg' }
  return null
}
