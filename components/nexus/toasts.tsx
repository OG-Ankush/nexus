'use client'

import { AlertTriangle, Check, Info, ShieldAlert, X } from 'lucide-react'
import { sandbox } from '@/lib/sandbox/store'
import { useSandbox } from '@/lib/sandbox/use-sandbox'
import type { ToastTone } from '@/lib/sandbox/types'

const TONE_ICONS: Record<ToastTone, typeof Info> = {
  info: Info,
  success: Check,
  warn: AlertTriangle,
  danger: ShieldAlert,
}

export default function Toasts() {
  const toasts = useSandbox((snapshot) => snapshot.toasts)

  return (
    <div className="nx-toasts" role="status" aria-live="polite" aria-atomic="false">
      {toasts.map((toast) => {
        const Icon = TONE_ICONS[toast.tone]
        return (
          <div key={toast.id} className={`nx-toast nx-toast-${toast.tone}`}>
            <span className="nx-toast-icon" aria-hidden="true">
              <Icon size={15} />
            </span>
            <span className="nx-toast-message">{toast.message}</span>
            <button
              type="button"
              className="nx-toast-close"
              onClick={() => sandbox.dismissToast(toast.id)}
              aria-label={`Dismiss notification: ${toast.message}`}
            >
              <X size={13} />
            </button>
          </div>
        )
      })}
    </div>
  )
}
