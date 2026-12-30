import { cookies } from 'next/headers'

// للعرض في الترويسة فقط؛ الصلاحيات تُفحص في الصفحات وقاعدة البيانات.
export async function GET() {
  const signedIn = (await cookies()).getAll().some((c) => /^sb-.+-auth-token(\.\d+)?$/.test(c.name) && c.value)
  return Response.json({ signedIn }, { headers: { 'Cache-Control': 'no-store' } })
}
