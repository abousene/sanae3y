import { mediaUrl } from '@/lib/media'

/** صورة الصنايعي الشخصية، أو أول حرف من اسمه إن لم يرفع صورة. */
export function Avatar({ path, name, className = 'size-16 text-2xl', alt = '' }: { path: string | null; name: string; className?: string; alt?: string }) {
  return path ? (
    <img src={mediaUrl(path)} alt={alt} loading="lazy" className={`${className} shrink-0 rounded-full border-2 border-white object-cover shadow`} />
  ) : (
    <span aria-hidden="true" className={`${className} flex shrink-0 items-center justify-center rounded-full border-2 border-white bg-brand-100 font-extrabold text-brand-700 shadow`}>
      {name.trim().charAt(0)}
    </span>
  )
}
