import { findGovernorate } from './governorates.ts'
import { findProfession } from './professions.ts'

type Params = Record<string, string | string[] | undefined>

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? ''

/** يقبل القيم المعروفة فقط؛ أي قيمة أخرى في الرابط تُهمل. */
export function parseSearch(params: Params) {
  return {
    profession: findProfession(first(params.profession)),
    governorate: findGovernorate(first(params.governorate)),
  }
}
