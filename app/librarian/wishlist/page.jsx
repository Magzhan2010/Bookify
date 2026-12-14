'use client'

import { useEffect, useMemo, useState } from 'react'
import { Loader2, Sparkles } from 'lucide-react'

/**
 * Что ученики хотят прочитать: книги из их списков желаний (топ-5), самые желанные сверху.
 * Помогает решить, что купить и чего добавить экземпляров.
 */
const plural = (n, a, b, c) => { const x = n % 100, y = n % 10; return x > 10 && x < 20 ? c : y === 1 ? a : y >= 2 && y <= 4 ? b : c }

export default function WishlistPage() {
  const [data, setData] = useState(null)
  const [filter, setFilter] = useState('all')

  useEffect(() => {
    fetch('/api/librarian/wishlist', { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } })
      .then(r => r.json()).then(setData).catch(() => setData({ items: [], students: 0 }))
  }, [])

  const items = useMemo(() => {
    const all = data?.items || []
    if (filter === 'missing') return all.filter(i => !i.book_id)
    if (filter === 'busy') return all.filter(i => i.book_id && !(i.available_copies > 0))
    return all
  }, [data, filter])

  const counts = useMemo(() => {
    const all = data?.items || []
    return { all: all.length, missing: all.filter(i => !i.book_id).length, busy: all.filter(i => i.book_id && !(i.available_copies > 0)).length }
  }, [data])

  if (!data) return <div className="flex justify-center py-24"><Loader2 className="w-7 h-7 animate-spin text-[var(--color-brand)]" /></div>

  return (
    <div className="max-w-[1000px] mx-auto">
      <header className="mb-6">
        <h1 className="text-[26px] sm:text-[30px] font-bold text-[var(--color-text-primary)] flex items-center gap-2.5"><Sparkles size={24} className="text-[var(--color-brand)]" /> Хотят прочитать</h1>
        <p className="mt-1.5 text-[15px] text-[var(--color-text-secondary)]">
          Книги из списков желаний учеников: каждый выбирает до пяти. {data.students > 0 && `Списки составили ${data.students} ${plural(data.students, 'человек', 'человека', 'человек')}.`}
        </p>
      </header>

      <div className="flex flex-wrap gap-2 mb-5" role="tablist" aria-label="Фильтр">
        {[
          ['all', `Все (${counts.all})`],
          ['missing', `Нет в библиотеке (${counts.missing})`],
          ['busy', `Есть, но все на руках (${counts.busy})`]
        ].map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={filter === k} onClick={() => setFilter(k)}
            className={`px-4 py-2 rounded-full text-[14px] font-medium transition-colors ${filter === k ? 'bg-[var(--color-brand)] text-white' : 'bg-[var(--color-bg-soft)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'}`}>
            {label}
          </button>
        ))}
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--color-border-strong)] p-10 text-center text-[15px] text-[var(--color-text-secondary)]">
          {counts.all === 0 ? 'Пока никто не составил список желаний. Ученики делают это в своём профиле, в блоке «Хочу прочитать».' : 'В этом фильтре книг нет.'}
        </div>
      ) : (
        <ul className="rounded-2xl bg-[var(--color-bg-card)] border border-[var(--color-border)] divide-y divide-[var(--color-border)]">
          {items.map(it => (
            <li key={it.key} className="flex items-center gap-4 px-4 sm:px-5 py-3.5">
              {it.cover_url
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={it.cover_url} alt="" className="w-10 h-14 object-cover rounded-[2px_4px_4px_2px] shrink-0" />
                : <span className="w-10 h-14 rounded-[2px_4px_4px_2px] shrink-0 border border-dashed border-[var(--color-border-strong)]" />}
              <div className="flex-1 min-w-0">
                <div className="text-[15px] font-semibold text-[var(--color-text-primary)] truncate">
                  {it.title}
                </div>
                <div className="text-[13px] text-[var(--color-text-secondary)] truncate">
                  {it.author && <>{it.author}. </>}
                  {it.book_id
                    ? it.available_copies > 0 ? `В библиотеке, свободно ${it.available_copies} из ${it.total_copies}` : `В библиотеке, все ${it.total_copies} на руках`
                    : <span className="text-[var(--color-danger)]">Нет в библиотеке</span>}
                  {it.classes?.length > 0 && <> · классы {it.classes.join(', ')}</>}
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-[20px] font-bold text-[var(--color-text-primary)] tabular-nums">{it.people}</div>
                <div className="text-[12px] text-[var(--color-text-tertiary)]">{plural(it.people, 'хочет', 'хотят', 'хотят')}{it.first_choice > 0 && `, №1 у ${it.first_choice}`}</div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
