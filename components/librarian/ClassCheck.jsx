'use client'

import { useCallback, useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { toast } from 'sonner'
import { AlertTriangle, Check, ChevronDown, Wand2 } from 'lucide-react'
import { GRADES } from '../../lib/classes'

/**
 * Проверка классов: кому класс не указан или записан неверно («1», «7 а», «9 класс»).
 * Подсказку («7 а» → «7А») можно принять одним нажатием, остальным — выбрать класс из списка.
 * Исправлять может библиотекарь.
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

export default function ClassCheck({ canFix, onChanged }) {
  const [data, setData] = useState(null)
  const [open, setOpen] = useState(false)
  const [pick, setPick] = useState({})
  const [busy, setBusy] = useState(null)

  const load = useCallback(() => api('/api/librarian/students/classes').then(setData).catch(() => setData(null)), [])
  useEffect(() => { load() }, [load])

  if (!data || !data.problems.length) return null

  const save = async (id, cls) => {
    setBusy(id)
    try {
      await api(`/api/librarian/students/${id}`, { method: 'PATCH', body: JSON.stringify({ className: cls }) })
      await load(); onChanged?.()
    } catch (e) { toast.error(e.message) } finally { setBusy(null) }
  }
  const fixAllSuggestions = async () => {
    const list = data.problems.filter(p => p.suggestion)
    setBusy('all')
    let ok = 0
    for (const p of list) {
      try { await api(`/api/librarian/students/${p.id}`, { method: 'PATCH', body: JSON.stringify({ className: p.suggestion }) }); ok++ } catch {}
    }
    toast.success(`Исправлено: ${ok}`)
    await load(); onChanged?.(); setBusy(null)
  }

  const valid = data.classes.filter(c => c.ok).map(c => c.name)
  const options = [...new Set([...valid, ...GRADES])].sort((a, b) => a.localeCompare(b, 'ru', { numeric: true }))
  const withSuggestion = data.problems.filter(p => p.suggestion).length

  return (
    <section className="mb-5 rounded-2xl border border-[#ff9500]/30 bg-[#ff9500]/[0.06]">
      <button onClick={() => setOpen(v => !v)} aria-expanded={open}
        className="w-full flex items-center justify-between gap-3 px-5 py-4 text-left">
        <span className="flex items-center gap-2.5 text-[14px] font-semibold text-[#b86e00]">
          <AlertTriangle size={17} />
          Проверка классов: у {data.problems.length} {data.problems.length === 1 ? 'ученика' : 'учеников'} класс не указан или записан неверно
        </span>
        <ChevronDown size={18} className={`text-[#b86e00] transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="px-5 pb-5">
              <div className="flex flex-wrap gap-1.5 mb-4">
                {data.classes.map(c => (
                  <span key={c.name} className={`px-2.5 py-1 rounded-full text-[12px] ${c.ok ? 'bg-[var(--color-bg-card)] text-[var(--color-text-secondary)]' : 'bg-[var(--color-danger)]/10 text-[var(--color-danger)] font-semibold'}`}>
                    {c.name === '—' ? 'без класса' : `${c.name}`} · {c.count}
                  </span>
                ))}
              </div>
              {canFix && withSuggestion > 1 && (
                <button onClick={fixAllSuggestions} disabled={busy === 'all'}
                  className="mb-3 inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[var(--color-brand)] text-white text-[13px] font-medium disabled:opacity-60">
                  <Wand2 size={14} /> Принять все подсказки ({withSuggestion})
                </button>
              )}
              <ul className="flex flex-col gap-2">
                {data.problems.map(p => (
                  <li key={p.id} className="flex flex-wrap items-center gap-3 px-4 py-3 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border)]">
                    <div className="min-w-0 flex-1">
                      <div className="text-[14px] font-medium text-[var(--color-text-primary)] truncate">{p.name}</div>
                      <div className="text-[12px] text-[var(--color-text-tertiary)] truncate">{p.email} · <span className="text-[var(--color-danger)]">{p.reason}</span></div>
                    </div>
                    {canFix ? (
                      <div className="flex items-center gap-2">
                        {p.suggestion && (
                          <button onClick={() => save(p.id, p.suggestion)} disabled={busy === p.id}
                            className="px-3 py-1.5 rounded-lg bg-[var(--color-brand)]/10 text-[var(--color-brand)] text-[13px] font-semibold disabled:opacity-60">
                            → {p.suggestion}
                          </button>
                        )}
                        <select value={pick[p.id] || ''} onChange={e => setPick(m => ({ ...m, [p.id]: e.target.value }))} aria-label={`Класс для ${p.name}`}
                          className="px-3 py-1.5 rounded-lg bg-[var(--color-bg-soft)] border border-[var(--color-border)] text-[13px] text-[var(--color-text-primary)]">
                          <option value="">Класс…</option>
                          {options.map(o => <option key={o} value={o}>{o}</option>)}
                        </select>
                        <button onClick={() => save(p.id, pick[p.id])} disabled={!pick[p.id] || busy === p.id} aria-label={`Сохранить класс для ${p.name}`}
                          className="w-8 h-8 rounded-lg flex items-center justify-center bg-[var(--color-success)] text-white disabled:opacity-40">
                          <Check size={15} />
                        </button>
                      </div>
                    ) : <span className="text-[12px] text-[var(--color-text-tertiary)]">Исправить может библиотекарь</span>}
                  </li>
                ))}
              </ul>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}
