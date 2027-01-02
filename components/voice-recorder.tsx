'use client'

import { useEffect, useRef, useState } from 'react'
import { VOICE_SECONDS } from '@/lib/audio'
import { Alert } from './ui/display'

const button = 'flex min-h-12 w-full items-center justify-center gap-2 rounded-xl font-bold'

/** يسجل حتى دقيقة ويضع التسجيل في حقل ملف مخفي فيُرسل مع النموذج. */
export function VoiceRecorder({ label = 'سجّل المشكلة بصوتك (اختياري)' }: { label?: string }) {
  const input = useRef<HTMLInputElement>(null)
  const recorder = useRef<MediaRecorder | null>(null)
  const [seconds, setSeconds] = useState<number | null>(null)
  const [url, setUrl] = useState('')
  const [problem, setProblem] = useState('')

  useEffect(() => {
    if (seconds === null) return
    if (seconds >= VOICE_SECONDS) return stop()
    const timer = setTimeout(() => setSeconds(seconds + 1), 1000)
    return () => clearTimeout(timer)
  }, [seconds])
  useEffect(() => () => { if (url) URL.revokeObjectURL(url) }, [url])
  // يغلق الميكروفون إن غادر المستخدم الصفحة أثناء التسجيل
  useEffect(() => () => recorder.current?.stream.getTracks().forEach((t) => t.stop()), [])

  function stop() {
    if (recorder.current?.state === 'recording') recorder.current.stop()
    setSeconds(null)
  }

  async function start() {
    setProblem('')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const media = new MediaRecorder(stream, { audioBitsPerSecond: 32000 })
      const parts: Blob[] = []
      media.ondataavailable = (e) => parts.push(e.data)
      media.onstop = () => {
        stream.getTracks().forEach((t) => t.stop())
        const type = media.mimeType.split(';')[0]
        const file = new File(parts, 'voice', { type })
        const list = new DataTransfer()
        list.items.add(file)
        if (input.current) input.current.files = list.files
        setUrl(URL.createObjectURL(file))
      }
      recorder.current = media
      media.start()
      setSeconds(0)
    } catch {
      setProblem('تعذّر فتح الميكروفون. اسمح للموقع باستخدامه من إعدادات المتصفح.')
    }
  }

  function remove() {
    if (input.current) input.current.value = ''
    setUrl('')
  }

  return (
    <div className="space-y-2">
      <p className="font-semibold">{label}</p>
      <input ref={input} type="file" name="voice" accept="audio/*" hidden />
      {/* يمنع الإرسال قبل إيقاف التسجيل فلا يضيع */}
      {seconds !== null && <input className="sr-only" tabIndex={-1} aria-label="أوقف التسجيل أولًا" ref={(el) => el?.setCustomValidity('أوقف التسجيل أولًا')} />}
      {seconds !== null ? (
        <button type="button" onClick={stop} className={`${button} bg-danger text-white`}>
          ■ إيقاف التسجيل <bdi dir="ltr">{seconds} / {VOICE_SECONDS}</bdi>
        </button>
      ) : url ? (
        <>
          <audio controls src={url} className="w-full" aria-label="تسجيلك" />
          <button type="button" onClick={remove} className="min-h-11 font-semibold text-danger underline">حذف التسجيل</button>
        </>
      ) : (
        <button type="button" onClick={start} className={`${button} border-2 border-brand-700 text-brand-700`}>🎤 ابدأ التسجيل</button>
      )}
      {problem && <Alert tone="warning">{problem}</Alert>}
    </div>
  )
}
