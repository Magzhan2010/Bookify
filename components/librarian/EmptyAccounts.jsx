'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { toast } from 'sonner'
import { Bot, ChevronDown, Trash2 } from 'lucide-react'

/**
 * Пустые аккаунты: ни одной книги, оценки, отзыва и монеты. Сверху — похожие на ботов
 * («bot9», «test», без класса). Библиотекарь отмечает лишние и удаляет их разом.
 */
async function api(url, opts = {}) {
  const res = await fetch(url, {
    ...opts,
    headers: { Authorization: `Bearer ${localStorage.getItem('token')}`, ...(opts.body ? { 'Content-Type': 'application/json' } : {}) }
  })
  const d = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(d.error || 'Ошибка')
  return d
}

const fmt = d => d ? new Date(d).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—'

export default function EmptyAccounts({ canDelete, onChanged }) {
  const [list, setList] = useState(null)
  const [open, setOpen] = useState(false)
  const [sel, setSel] = useState(() => new Set())
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => api('/api/librarian/students/empty').then(d => setList(d.accounts)).catch(() => setList(null)), [])
  useEffect(() => { load() }, [load])

  const suspects = useMemo(() => (list || []).filter(a => a.suspect), [list])
  if (!list || !suspects.length) return null

  const toggle = id => setSel(s => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n })
  const selectSuspects = () => setSel(new Set(suspects.map(a => a.id)))

  const remove = async () => {
    setBusy(true)
    try {
      const d = await api('/api/librarian/students/empty', { method: 'POST', body: JSON.stringify({ ids: [...sel] }) })
      toast.success(`Удалено: ${d.deleted}${d.skipped ? `, пропущено (уже есть активность): ${d.skipped}` : ''}`)
      setSel(new Set()); setConfirm(false)
      await load(); onChanged?.()
    } catch (e) { toast.error(e.message) } finally { setBusy(false) }
  }

  return (
    <section className="mb-5 rounded-2xl border border-[var(--color-danger)]/25 bg-[var(--color-danger)]/[0.05]">
      <button onClick={() => setOpen(v => !v)} aria-expanded={open}
        className="w-full flex items-center justify-between gap-3 px-5 py-4 text-left">
        <span className="flex items-center gap-2.5 text-[14px] font-semibold text-[var(--color-danger)]">
          <Bot size={17} />
          Похоже на ботов: {suspects.length} {suspects.length === 1 ? 'пустой аккаунт' : 'пустых аккаунтов'} без единой книги
        </span>
        <ChevronDown size={18} className={`text-[var(--color-danger)] transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="px-5 pb-5">
              <p className="text-[13px] text-[var(--color-text-secondary)] mb-3">
                У этих аккаунтов нет ни выдач, ни оценок, ни отзывов, ни монет. Проверьте список: настоящего ученика, который просто ещё ничего не брал, не отмечайте.
              </p>
              {canDelete && (
                <div className="flex flex-wrap items-center gap-2 mb-3">
                  <button onClick={selectSuspects} className="px-3.5 py-2 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border)] text-[13px] font-medium text-[var(--color-text-primary)]">
                    Отметить все ({suspects.length})
                  </button>
                  {sel.size > 0 && !confirm && (
                    <button onClick={() => setConfirm(true)} className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[var(--color-danger)] text-white text-[13px] font-medium">
                      <Trash2 size={14} /> Удалить отмеченные ({sel.size})
                    </button>
                  )}
                  {confirm && (
                    <span className="flex flex-wrap items-center gap-2 text-[13px] text-[var(--color-text-primary)]">
                      Удалить {sel.size} навсегда? Вернуть будет нельзя.
                      <button onClick={remove} disabled={busy} className="px-3 py-1.5 rounded-lg bg-[var(--color-danger)] text-white font-semibold disabled:opacity-60">
                        {busy ? 'Удаляю…' : 'Удалить'}
                      </button>
                      <button onClick={() => setConfirm(false)} className="px-3 py-1.5 rounded-lg bg-[var(--color-bg-card)] border border-[var(--color-border)]">Отмена</button>
                    </span>
                  )}
                </div>
              )}
              <ul className="flex flex-col gap-2 max-h-[420px] overflow-y-auto">
                {suspects.map(a => (
                  <li key={a.id}>
                    <label className="flex items-center gap-3 px-4 py-3 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border)] cursor-pointer">
                      {canDelete && <input type="checkbox" checked={sel.has(a.id)} onChange={() => toggle(a.id)} className="w-4 h-4 accent-[var(--color-danger)]" />}
                      <div className="min-w-0 flex-1">
                        <div className="text-[14px] font-medium text-[var(--color-text-primary)] truncate">{a.name} <span className="text-[var(--color-text-tertiary)] font-normal">· {a.class_name || 'без класса'}</span></div>
                        <div className="text-[12px] text-[var(--color-text-tertiary)] truncate">{a.email} · создан {fmt(a.created_at)} · <span className="text-[var(--color-danger)]">{a.reasons.join(', ')}</span></div>
                      </div>
                    </label>
                  </li>
                ))}
              </ul>
              {!canDelete && <p className="mt-3 text-[12px] text-[var(--color-text-tertiary)]">Удалить может библиотекарь.</p>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}
