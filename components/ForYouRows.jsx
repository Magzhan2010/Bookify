'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, BookOpen } from 'lucide-react'
import { useT } from '../lib/i18n'

/** Полки «как в Netflix»: «Что вам может понравиться», «Потому что вы читали…», «Вам нравится: жанр». */
export default function ForYouRows() {
  const [rows, setRows] = useState(null)
  const { t } = useT()

  useEffect(() => {
    const token = localStorage.getItem('token')
    if (!token) { setRows([]); return }
    fetch('/api/for-you', { headers: { Authorization: `Bearer ${token}` } })
      .then(r => (r.ok ? r.json() : { rows: [] }))
      .then(d => setRows(Array.isArray(d.rows) ? d.rows.filter(r => r.books?.length) : []))
      .catch(() => setRows([]))
  }, [])

  if (rows === null) {
    return (
      <div className="mb-8" aria-hidden="true">
        <div className="h-5 w-56 rounded bg-[var(--color-bg-soft)] mb-3" />
        <div className="flex gap-3 overflow-hidden">
          {Array.from({ length: 7 }).map((_, i) => (
            <div key={i} className="shrink-0 w-[128px] sm:w-[144px] aspect-[2/3] rounded-xl bg-[var(--color-bg-soft)]" />
          ))}
        </div>
      </div>
    )
  }
  if (!rows.length) return null

  return (
    <div className="mb-6 space-y-7">
      {rows.map(row => <Row key={row.key} row={row} t={t} />)}
    </div>
  )
}

function Row({ row, t }) {
  const ref = useRef(null)
  const [edges, setEdges] = useState({ left: false, right: true })

  const update = () => {
    const el = ref.current
    if (!el) return
    setEdges({ left: el.scrollLeft > 4, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 })
  }
  useEffect(() => { update() }, [row])

  const scroll = dir => {
    const el = ref.current
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: 'smooth' })
  }

  return (
    <section aria-label={row.title}>
      <div className="flex items-end justify-between gap-3 mb-3">
        <h2 className="text-[18px] sm:text-[20px] font-semibold text-[var(--color-text-primary)] leading-snug">{t(row.title)}</h2>
        <div className="hidden sm:flex gap-1.5 shrink-0">
          <ArrowBtn label="Назад" disabled={!edges.left} onClick={() => scroll(-1)}><ChevronLeft size={18} /></ArrowBtn>
          <ArrowBtn label="Дальше" disabled={!edges.right} onClick={() => scroll(1)}><ChevronRight size={18} /></ArrowBtn>
        </div>
      </div>
      <div
        ref={ref}
        onScroll={update}
        className="flex gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory scroll-px-1 -mx-1 px-1 pb-1"
      >
        {row.books.map(b => (
          <Link
            key={b.id}
            href={`/books/${b.id}`}
            className="group snap-start shrink-0 w-[128px] sm:w-[144px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand)] rounded-xl"
          >
            <div className="relative aspect-[2/3] rounded-xl overflow-hidden bg-[var(--color-bg-soft)] shadow-[0_4px_14px_rgba(31,42,92,0.12)] transition-transform duration-200 group-hover:-translate-y-1">
              {b.cover_url
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={b.cover_url} alt="" loading="lazy" className="w-full h-full object-cover" />
                : <div className="w-full h-full grid place-items-center"><BookOpen size={22} className="text-[var(--color-text-tertiary)]" /></div>}
              {!b.available && (
                <span className="absolute left-1.5 top-1.5 px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-black/65 text-white">{t('На руках')}</span>
              )}
            </div>
            <div className="mt-2 text-[13px] font-medium leading-tight text-[var(--color-text-primary)] line-clamp-2">{b.title}</div>
            {b.reason && <div className="mt-0.5 text-[11px] leading-snug text-[var(--color-text-tertiary)] line-clamp-2">{t(b.reason)}</div>}
          </Link>
        ))}
      </div>
    </section>
  )
}

function ArrowBtn({ label, disabled, onClick, children }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="w-8 h-8 grid place-items-center rounded-full border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-soft)] disabled:opacity-30 disabled:pointer-events-none transition-colors"
    >
      {children}
    </button>
  )
}
