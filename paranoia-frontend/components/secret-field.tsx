"use client"

import type { RefObject } from "react"
import { Eye, EyeOff } from "lucide-react"

type Props = {
  id: string
  value: string
  visible: boolean
  onToggle: () => void
  onChange?: (value: string) => void
  disabled?: boolean
  invalid?: boolean
  describedBy?: string
  fieldRef?: RefObject<HTMLInputElement | HTMLTextAreaElement | null>
}

export function SecretField({ id, value, visible, onToggle, onChange, disabled, invalid, describedBy, fieldRef }: Props) {
  const multiline = /[\r\n]/.test(value)
  const common = {
    id, value, disabled, autoComplete: "off", spellCheck: false,
    autoCapitalize: "none", "aria-describedby": describedBy, "aria-invalid": invalid,
    placeholder: onChange ? "Password, API key or sensitive text…" : undefined,
    "data-1p-ignore": true, "data-lpignore": "true",
  }
  return <>
    <div className="secret-field">
      {visible ? <textarea {...common} rows={multiline ? 6 : 3} readOnly={!onChange}
        ref={node => { if (fieldRef) fieldRef.current = node }}
        onChange={event => onChange?.(event.target.value)} />
        : <input {...common} type="password" readOnly={!onChange || multiline}
          ref={node => { if (fieldRef) fieldRef.current = node }}
          onChange={event => onChange?.(event.target.value)}
          onPaste={event => {
            if (!onChange || multiline) return
            const text = event.clipboardData.getData("text/plain")
            if (!/[\r\n]/.test(text)) return
            event.preventDefault()
            const start = event.currentTarget.selectionStart ?? value.length
            const end = event.currentTarget.selectionEnd ?? start
            onChange(value.slice(0, start) + text + value.slice(end))
          }} />}
      <button className="icon-button" type="button" disabled={disabled}
        aria-label={visible ? "Hide secret" : "Show secret"} aria-pressed={visible} onClick={onToggle}>
        {visible ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
    {onChange && multiline && !visible && <p className="field-hint">Multiline secret hidden. Choose Show secret to edit it.</p>}
  </>
}
