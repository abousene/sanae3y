'use client'

import { useEffect, useState } from 'react'
import { qr } from '@/lib/qr'
import { Button } from './ui/button'

type Props = { path: string; name: string; job: string; note: string; avatar: string | null }

const W = 1080
const H = 1500

const load = (src: string) => new Promise<HTMLImageElement | null>((resolve) => {
  const img = new Image()
  img.crossOrigin = 'anonymous'
  img.onload = () => resolve(img)
  img.onerror = () => resolve(null)
  img.src = src
})

async function draw({ path, name, job, note, avatar }: Props) {
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const c = canvas.getContext('2d')!
  const brand = getComputedStyle(document.documentElement).getPropertyValue('--color-brand-700').trim() || '#0f4c5c'
  const font = getComputedStyle(document.body).fontFamily
  c.fillStyle = '#fff'
  c.fillRect(0, 0, W, H)
  c.fillStyle = brand
  c.fillRect(0, 0, W, 330)
  c.textAlign = 'center'
  c.direction = 'rtl'
  const write = (text: string, y: number, size: number, color: string, bold = true) => {
    c.font = `${bold ? '800' : '400'} ${size}px ${font}`
    c.fillStyle = color
    c.fillText(text, W / 2, y, W - 100)
  }
  write('صنايعي', 110, 72, '#fff')

  const picture = avatar ? await load(`${avatar}?card`) : null
  c.save()
  c.beginPath()
  c.arc(W / 2, 330, 150, 0, Math.PI * 2)
  c.fillStyle = '#fff'
  c.fill()
  // قص أصغر قليلًا من الإطار الأبيض فتظهر الصورة دائرة كاملة
  c.beginPath()
  c.arc(W / 2, 330, 138, 0, Math.PI * 2)
  c.clip()
  if (picture) {
    const side = Math.min(picture.width, picture.height)
    c.drawImage(picture, (picture.width - side) / 2, (picture.height - side) / 2, side, side, W / 2 - 140, 190, 280, 280)
  } else {
    c.textBaseline = 'middle'
    write(name.trim().charAt(0), 330, 160, brand)
    c.textBaseline = 'alphabetic'
  }
  c.restore()

  write(name, 580, 68, '#111')
  write(job, 650, 40, '#555', false)
  if (note) write(note, 715, 40, brand)

  const modules = qr(new URL(path, location.origin).href)
  const cell = Math.floor(580 / modules.length)
  const side = cell * modules.length
  const left = (W - side) / 2
  c.fillStyle = '#000'
  modules.forEach((row, y) => row.forEach((dark, x) => dark && c.fillRect(left + x * cell, 780 + y * cell, cell, cell)))
  write('امسح الرمز بكاميرا الموبايل', 1440, 44, '#111')
  return canvas
}

export function QrCard(props: Props) {
  const [card, setCard] = useState<{ url: string; file: File } | null>(null)

  useEffect(() => {
    let gone = false
    draw(props).then((canvas) => canvas.toBlob((blob) => {
      if (blob && !gone) setCard({ url: canvas.toDataURL('image/png'), file: new File([blob], 'sanae3y-card.png', { type: 'image/png' }) })
    }))
    return () => { gone = true }
  }, [props.path])

  if (!card) return <p className="text-muted" role="status">جارٍ تجهيز الكارت…</p>
  const shareable = navigator.canShare?.({ files: [card.file] })
  return (
    <div className="mx-auto max-w-sm space-y-3">
      <img src={card.url} alt={`كارت ${props.name} برمز QR لملفه`} className="w-full rounded-2xl border border-brand-100 shadow-sm" />
      <a href={card.url} download="sanae3y-card.png" className="flex min-h-12 items-center justify-center rounded-xl bg-brand-700 font-bold text-white">حفظ الصورة</a>
      {shareable && <Button type="button" variant="outline" className="w-full" onClick={() => navigator.share({ files: [card.file] }).catch(() => {})}>مشاركة الكارت</Button>}
    </div>
  )
}
