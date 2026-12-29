import { professions } from '@/lib/professions'

export const GET = () => Response.json({ data: professions })
