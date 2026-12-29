import { governorates } from '@/lib/governorates'

export const GET = () => Response.json({ data: governorates })
