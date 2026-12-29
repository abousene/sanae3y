export const TERMS_VERSION = '2026-12'

const digits = (s: string) => s.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))

/** يقبل 01XXXXXXXXX أو +201XXXXXXXXX وبأرقام عربية، ويعيد 01XXXXXXXXX أو null. */
export function normalizePhone(input: string) {
  const s = digits(input).replace(/[\s-]/g, '').replace(/^(\+20|0020|20)(?=1)/, '0')
  return /^01[0125]\d{8}$/.test(s) ? s : null
}

export const e164 = (phone: string) => `+2${phone}`
export const isEmail = (s: string) => s.length <= 254 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s)
export const passwordError = (p: string) => (p.length < 8 || p.length > 72 ? 'كلمة المرور من 8 إلى 72 حرفًا.' : null)
