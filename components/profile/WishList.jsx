'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { ArrowDown, ArrowUp, Loader2, Pencil, Plus, X } from 'lucide-react'

/**
 * «Хочу прочитать» — топ-5 книг, которые ученик ждёт. Можно выбрать из каталога или вписать любую.
 * Библиотека видит общую сводку и решает, что купить.
 */
const MAX = 5
const auth = () => ({ Authorization: `Bearer ${localStorage.getItem('token')}` })
const empty = () => ({ title: '', author: '', bookId: null })

export default function WishList() {
  const [items, setItems] = useState(null)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState([])
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    fetch('/api/wishlist', { headers: auth() })
      .then(r => r.ok ? r.json() : { items: [] })
      .then(d => setItems(d.items || []))
      .catch(() => setItems([]))
  }, [])

  const start = () => {
    const d = (items || []).map(i => ({ title: i.title, author: i.author || '', bookId: i.book_id }))
    while (d.length < MAX) d.push(empty())
    setDraft(d); setEditing(true)
  }
  const set = (i, patch) => setDraft(d => d.map((x, k) => k === i ? { ...x, ...patch } : x))
  const move = (i, dir) => setDraft(d => {
    const j = i + dir
    if (j < 0 || j >= d.length) return d
    const n = [...d];[n[i], n[j]] = [n[j], n[i]]; return n
  })
  const save = async () => {
    setSaving(true)
    try {
      const res = await fetch('/api/wishlist', {
        method: 'PUT',
        headers: { ...auth(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: draft.filter(x => x.title.trim().length >= 2) })
      })
      const d = await res.json()
      if (!res.ok) throw new Error(d.error || 'Не удалось сохранить')
      setItems(d.items); setEditing(false)
      toast.success('Список сохранён')
    } catch (e) { toast.error(e.message) } finally { setSaving(false) }
  }

  if (items === null) return <div className="h-[220px] rounded-[24px] bg-[var(--color-bg-soft)] animate-pulse" />

  return (
    <section aria-label="Хочу прочитать" className="rounded-[24px] bg-[var(--color-bg-card)] p-6 sm:p-7 shadow-[0_1px_2px_rgba(31,42,92,0.06),0_16px_40px_rgba(31,42,92,0.06)]">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <h2 className="text-[22px] sm:text-[24px] text-[var(--color-text-primary)]">Хочу прочитать</h2>
          <p className="mt-1 text-[14px] text-[var(--color-text-secondary)] max-w-[52ch]">Твой топ-5. Библиотека видит, каких книг ждут ученики, и решает, что купить.</p>
        </div>
        {!editing && items.length > 0 && (
          <button type="button" onClick={start} className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-[var(--color-border-strong)] text-[14px] font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-bg-soft)] transition-colors">
            <Pencil size={14} /> Изменить
          </button>
        )}
      </div>

      {!editing && items.length === 0 && (
        <div className="flex flex-col items-start gap-3 py-2">
          <p className="text-[15px] text-[var(--color-text-secondary)]">Список пока пуст. Впиши до пяти книг, которые давно хочешь прочитать.</p>
          <button type="button" onClick={start} className="inline-flex items-center gap-1.5 px-5 py-3 rounded-full bg-[var(--color-brand)] text-white text-[15px] font-medium hover:bg-[var(--color-brand-hover)] transition-colors">
            <Plus size={16} /> Составить список
          </button>
        </div>
      )}

      {!editing && items.length > 0 && (
        <ol>
          {items.map(it => (
            <li key={it.position} className="flex items-center gap-4 py-3 border-t border-[var(--color-border)] first:border-t-0">
              <span className="w-7 shrink-0 font-book text-[26px] leading-none text-[var(--color-text-tertiary)] text-center">{it.position}</span>
              {it.cover_url
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={it.cover_url} alt="" className="w-9 h-[54px] object-cover rounded-[2px_4px_4px_2px] shrink-0 shadow-[0_4px_10px_rgba(31,42,92,0.18)]" />
                : <span className="w-9 h-[54px] rounded-[2px_4px_4px_2px] shrink-0 border border-dashed border-[var(--color-border-strong)]" />}
              <div className="flex-1 min-w-0">
                <div className="font-book text-[17px] text-[var(--color-text-primary)] truncate">{it.book_title || it.title}</div>
                <div className="text-[13px] text-[var(--color-text-secondary)] truncate">
                  {(it.book_author || it.author) && <>{it.book_author || it.author}. </>}
                  {it.book_id
                    ? it.available_copies > 0
                      ? <Link href={`/books/${it.book_id}`} className="text-[var(--color-brand)] font-medium hover:underline">Есть в библиотеке — взять</Link>
                      : <Link href={`/books/${it.book_id}`} className="hover:underline">Есть в библиотеке, сейчас все на руках</Link>
                    : 'Пока нет в библиотеке'}
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}

      {editing && (
        <div className="flex flex-col gap-2.5">
          {draft.map((x, i) => (
            <Row key={i} i={i} x={x} last={i === draft.length - 1}
              onChange={p => set(i, p)} onUp={() => move(i, -1)} onDown={() => move(i, 1)} onClear={() => set(i, empty())} />
          ))}
          <div className="flex flex-wrap gap-2 mt-2">
            <button type="button" onClick={save} disabled={saving} className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-[var(--color-brand)] text-white text-[15px] font-medium hover:bg-[var(--color-brand-hover)] disabled:opacity-60 transition-colors">
              {saving && <Loader2 size={15} className="animate-spin" />} Сохранить список
            </button>
            <button type="button" onClick={() => setEditing(false)} className="px-5 py-3 rounded-full text-[15px] font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-soft)] transition-colors">Отмена</button>
          </div>
        </div>
      )}
    </section>
  )
}

/** Одна строка редактора: название с подсказками из каталога, автор, порядок. */
function Row({ i, x, last, onChange, onUp, onDown, onClear }) {
  const [hints, setHints] = useState([])
  const [open, setOpen] = useState(false)
  const timer = useRef(null)

  const type = (title) => {
    onChange({ title, bookId: null })
    clearTimeout(timer.current)
    if (title.trim().length < 2) { setHints([]); return }
    timer.current = setTimeout(async () => {
      try {
        const r = await fetch(`/api/books?q=${encodeURIComponent(title.trim())}&limit=5`)
        const d = await r.json()
        setHints(Array.isArray(d) ? d.slice(0, 5) : []); setOpen(true)
      } catch { setHints([]) }
    }, 250)
  }
  const pick = (b) => { onChange({ title: b.title, author: b.author || '', bookId: b.id }); setHints([]); setOpen(false) }
  const field = 'w-full bg-[var(--color-bg-soft)] border border-transparent px-3.5 py-2.5 rounded-xl text-[15px] text-[var(--color-text-primary)] outline-none focus:border-[var(--color-brand)]/40'

  return (
    <div className="flex items-start gap-2 sm:gap-3">
      <span className="w-7 shrink-0 pt-2 font-book text-[24px] leading-none text-[var(--color-text-tertiary)] text-center">{i + 1}</span>
      <div className="flex-1 min-w-0 grid sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] gap-2">
        <div className="relative">
          <label className="sr-only" htmlFor={`wish-${i}`}>Книга {i + 1}</label>
          <input id={`wish-${i}`} value={x.title} onChange={e => type(e.target.value)} onBlur={() => setTimeout(() => setOpen(false), 150)}
            onFocus={() => hints.length && setOpen(true)} placeholder="Название книги" maxLength={120} autoComplete="off" className={field} />
          {x.bookId && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-medium text-[var(--color-brand)]">в каталоге</span>}
          {open && hints.length > 0 && (
            <ul className="absolute z-20 left-0 right-0 mt-1 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border)] shadow-[0_12px_30px_rgba(31,42,92,0.15)] overflow-hidden">
              {hints.map(b => (
                <li key={b.id}>
                  <button type="button" onMouseDown={e => e.preventDefault()} onClick={() => pick(b)} className="w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-[var(--color-bg-soft)]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {b.cover_url ? <img src={b.cover_url} alt="" className="w-7 h-10 object-cover rounded-[2px]" /> : <span className="w-7 h-10 rounded-[2px] bg-[var(--color-bg-soft)]" />}
                    <span className="min-w-0">
                      <span className="block text-[14px] text-[var(--color-text-primary)] truncate">{b.title}</span>
                      <span className="block text-[12px] text-[var(--color-text-tertiary)] truncate">{b.author}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <label className="sr-only" htmlFor={`wish-a-${i}`}>Автор книги {i + 1}</label>
          <input id={`wish-a-${i}`} value={x.author} onChange={e => onChange({ author: e.target.value })} placeholder="Автор, если знаешь" maxLength={80} className={field} />
        </div>
      </div>
      <div className="flex shrink-0 pt-1">
        <button type="button" onClick={onUp} disabled={i === 0} aria-label="Выше" className="w-9 h-9 rounded-lg flex items-center justify-center text-[var(--color-text-tertiary)] hover:bg-[var(--color-bg-soft)] disabled:opacity-30"><ArrowUp size={16} /></button>
        <button type="button" onClick={onDown} disabled={last} aria-label="Ниже" className="w-9 h-9 rounded-lg flex items-center justify-center text-[var(--color-text-tertiary)] hover:bg-[var(--color-bg-soft)] disabled:opacity-30"><ArrowDown size={16} /></button>
        <button type="button" onClick={onClear} disabled={!x.title && !x.author} aria-label="Очистить строку" className="w-9 h-9 rounded-lg flex items-center justify-center text-[var(--color-text-tertiary)] hover:bg-[var(--color-bg-soft)] disabled:opacity-30"><X size={16} /></button>
      </div>
    </div>
  )
}
