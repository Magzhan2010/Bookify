'use client'

import { useEffect, useState } from 'react'
import { ClipboardCheck } from 'lucide-react'

/** Ученику во время ревизии: какие книги нужно сдать и какие уже сданы. */
export default function RevisionBanner({ className = '' }) {
  const [d, setD] = useState(null)
  useEffect(() => {
    const token = localStorage.getItem('token')
    if (!token) return
    fetch('/api/revision/me', { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.ok ? r.json() : null).then(setD).catch(() => {})
  }, [])
  if (!d?.revision || !d.items?.length) return null
  const out = d.items.filter(i => i.status === 'out')
  const inLib = d.items.filter(i => i.status === 'in')
  return (
    <div role="status" className={`rounded-2xl border p-4 sm:p-5 flex gap-4 ${out.length ? 'bg-[var(--color-brand-soft)] border-[var(--color-brand)]/25' : 'bg-[var(--color-bg-card)] border-[var(--color-border)]'} ${className}`}>
      <ClipboardCheck size={22} className="shrink-0 mt-0.5 text-[var(--color-brand)]" />
      <div className="min-w-0 text-[14px] leading-relaxed text-[var(--color-text-primary)]">
        <div className="font-semibold text-[15px]">{out.length ? 'Идёт ревизия библиотеки — сдай все книги' : 'Ревизия: все твои книги сданы, спасибо'}</div>
        {out.length > 0 && (
          <p className="mt-0.5">Принеси в библиотеку, даже если ещё читаешь: {out.map(i => `«${i.title}»`).join(', ')}. После проверки книги вернут, срок сдвинется.</p>
        )}
        {inLib.length > 0 && (
          <p className="mt-0.5 text-[var(--color-text-secondary)]">Уже в библиотеке: {inLib.map(i => `«${i.title}»`).join(', ')}. Их вернут тебе после ревизии.</p>
        )}
      </div>
    </div>
  )
}
