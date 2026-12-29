export const BUCKET = 'artisan-media'
export const mediaUrl = (path: string) => `${process.env.SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${path}`
