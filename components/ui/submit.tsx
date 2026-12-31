'use client'

import type { ComponentProps } from 'react'
import { useFormStatus } from 'react-dom'
import { Button } from './button'

/** زر إرسال لنموذج خادم عادي، يبيّن أن الضغطة وصلت. */
export function SubmitButton(props: ComponentProps<typeof Button>) {
  const { pending, data } = useFormStatus()
  // في النموذج متعدد الأزرار تدور الدائرة على المضغوط فقط
  const mine = !props.name || data?.get(props.name) === props.value
  return <Button {...props} type="submit" busy={pending && mine} disabled={pending} />
}
