import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { createHmac } from 'node:crypto'
import { findGovernorate } from '../lib/governorates'
import { findProfession } from '../lib/professions'
import { e164, isEmail, normalizePhone, passwordError, TERMS_VERSION } from '../lib/validation'

export type Input = Record<string, unknown>
type Result = { error?: string; status?: number }
type Failure = { error: string; status: number }
type AuthResult = Promise<Failure | { session: Session }>

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
const raw = (v: unknown) => (typeof v === 'string' ? v : '')

const messages: Record<string, string> = {
  invalid_credentials: 'الرقم أو كلمة المرور غير صحيحة.',
  user_already_exists: 'يوجد حساب بهذا الرقم بالفعل. سجّل الدخول.',
  phone_exists: 'يوجد حساب بهذا الرقم بالفعل. سجّل الدخول.',
  weak_password: 'كلمة المرور ضعيفة.',
  same_password: 'اختر كلمة مرور مختلفة.',
  over_request_rate_limit: 'محاولات كثيرة. حاول بعد قليل.',
  phone_provider_disabled: 'التسجيل بالهاتف غير مفعّل بعد.',
}
const fail = (code: string | undefined, status = 400): Failure => ({ error: messages[code ?? ''] ?? 'تعذّر إتمام العملية. حاول مرة أخرى.', status })

async function limited(client: SupabaseClient, action: string, ip: string, id: string) {
  // المفتاح السري يمنع حساب مفتاح شخص آخر واستدعاء العدّاد مباشرة لإيقاف دخوله
  const key = createHmac('sha256', process.env.RATE_LIMIT_SECRET ?? '').update(`${action}|${ip}|${id}`).digest('hex')
  const { data, error } = await client.rpc('rate_limit_hit', { p_key: key })
  return Boolean(error) || data !== true
}
const tooMany: Failure = { error: 'محاولات كثيرة. انتظر 15 دقيقة.', status: 429 }

export async function register(client: SupabaseClient, input: Input, ip: string): AuthResult {
  const role = str(input.role) === 'artisan' ? 'artisan' : 'customer'
  const name = str(input.full_name)
  const phone = normalizePhone(str(input.phone))
  const email = str(input.email)
  const password = raw(input.password)
  const profession = findProfession(str(input.profession))
  const governorate = findGovernorate(str(input.governorate))

  if (name.length < 2 || name.length > 80) return { error: 'اكتب اسمك (حرفان على الأقل).', status: 400 }
  if (!phone) return { error: 'رقم الموبايل غير صحيح (11 رقمًا يبدأ بـ 01).', status: 400 }
  if (email && !isEmail(email)) return { error: 'البريد الإلكتروني غير صحيح.', status: 400 }
  if (passwordError(password)) return { error: passwordError(password)!, status: 400 }
  if (input.password_confirm !== undefined && raw(input.password_confirm) !== password) return { error: 'كلمتا المرور غير متطابقتين.', status: 400 }
  if (role === 'artisan' && (!profession || !governorate)) return { error: 'اختر المهنة والمحافظة.', status: 400 }
  if (!input.terms) return { error: 'يجب الموافقة على الشروط وسياسة الخصوصية.', status: 400 }
  if (await limited(client, 'register', ip, '')) return tooMany

  const { data, error } = await client.auth.signUp({
    phone: e164(phone),
    password,
    options: {
      data: {
        role, full_name: name, accepted_terms: TERMS_VERSION,
        profession: profession?.slug, governorate: governorate?.slug, area: str(input.area).slice(0, 80),
      },
    },
  })
  if (error) return fail(error.code)
  if (!data.session || !data.user) return fail('phone_provider_disabled', 503)
  // البريد اختياري للتواصل، ولا يمنع إنشاء الحساب إن تعذر حفظه
  if (email) await client.from('profile_private').update({ contact_email: email }).eq('user_id', data.user.id)
  return { session: data.session }
}

export async function login(client: SupabaseClient, input: Input, ip: string): AuthResult {
  const identifier = str(input.identifier)
  const password = raw(input.password)
  const phone = normalizePhone(identifier)
  if ((!phone && !isEmail(identifier)) || !password) return { error: messages.invalid_credentials, status: 400 }
  if (await limited(client, 'login', ip, phone ?? identifier.toLowerCase())) return tooMany
  const { data, error } = await client.auth.signInWithPassword(
    phone ? { phone: e164(phone), password } : { email: identifier, password },
  )
  if (error) return fail(error.code, 401)
  return { session: data.session }
}

export async function getMe(client: SupabaseClient, token?: string) {
  const { data: { user } } = await client.auth.getUser(token)
  if (!user) return null
  const [profile, contact, artisan] = await Promise.all([
    client.from('profiles').select('id, role, full_name, status, governorate_id').eq('id', user.id).single(),
    client.from('profile_private').select('phone, contact_email').eq('user_id', user.id).single(),
    client.from('artisan_profiles').select('primary_profession_id, area_name').eq('user_id', user.id).maybeSingle(),
  ])
  if (profile.error || contact.error || artisan.error) throw new Error('تعذّر تحميل الحساب')
  return { ...profile.data, ...contact.data, artisan: artisan.data }
}

export async function updateProfile(client: SupabaseClient, input: Input): Promise<Result> {
  const { data: { user } } = await client.auth.getUser()
  if (!user) return { error: 'سجّل الدخول أولًا.', status: 401 }
  const name = str(input.full_name)
  const email = str(input.email)
  if (name.length < 2 || name.length > 80) return { error: 'اكتب اسمك.' }
  if (email && !isEmail(email)) return { error: 'البريد الإلكتروني غير صحيح.' }

  const profile = await client.from('profiles').update({ full_name: name, governorate_id: Number(input.governorate_id) || null }).eq('id', user.id).select('id').single()
  if (profile.error) return { error: 'تعذّر الحفظ.' }
  const contact = await client.from('profile_private').update({ contact_email: email || null }).eq('user_id', user.id).select('user_id').single()
  if (contact.error) return { error: 'تعذّر حفظ البريد.' }
  if (input.profession_id !== undefined) {
    const artisan = await client.from('artisan_profiles')
      .update({ primary_profession_id: Number(input.profession_id), area_name: str(input.area).slice(0, 80) || null })
      .eq('user_id', user.id).select('user_id').single()
    if (artisan.error) return { error: 'تعذّر حفظ بيانات المهنة.' }
  }
  return {}
}

export async function changePassword(client: SupabaseClient, input: Input, ip: string): Promise<Result> {
  const { data: { user } } = await client.auth.getUser()
  if (!user) return { error: 'سجّل الدخول أولًا.', status: 401 }
  const next = raw(input.password)
  if (passwordError(next)) return { error: passwordError(next)! }
  if (raw(input.password_confirm) !== next) return { error: 'كلمتا المرور غير متطابقتين.' }
  if (await limited(client, 'password', ip, user.id)) return tooMany
  // تأكيد كلمة المرور الحالية قبل التغيير
  const credentials = user.phone ? { phone: `+${user.phone}` } : { email: user.email! }
  const check = await client.auth.signInWithPassword({ ...credentials, password: raw(input.current_password) })
  if (check.error) return { error: 'كلمة المرور الحالية غير صحيحة.' }
  const { error } = await client.auth.updateUser({ password: next })
  return error ? fail(error.code) : {}
}
