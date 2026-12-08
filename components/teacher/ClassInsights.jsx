'use client'

import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle, Clock, MessageSquareText, Moon, X, BookOpen, Coins, Star, Activity } from 'lucide-react'

/**
 * Кабинет классного руководителя: всё, что происходит с чтением в своём классе.
 * Данные — /api/teacher/class/insights и /api/teacher/class/student/:id.
 */

const card = 'rounded-3xl bg-[var(--color-bg-card)] border border-[var(--color-border)]'
const EASE = [0.22, 1, 0.36, 1]

function ago(iso) {
  if (!iso) return ''
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000))
  if (m < 1) return 'только что'
  if (m < 60) return `${m} мин назад`
  const h = Math.round(m / 60)
  if (h < 24) return `${h} ч назад`
  const d = Math.round(h / 24)
  if (d < 7) return `${d} дн назад`
  return new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })
}
const date = iso => (iso ? new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }) : '—')
const plural = (n, a, b, c) => { const m = n % 10, h = n % 100; return m === 1 && h !== 11 ? a : m >= 2 && m <= 4 && (h < 12 || h > 14) ? b : c }

/* ---------------- Кому нужно внимание ---------------- */
export function Attention({ data, onOpen }) {
  const { overdue = [], pending = [], inactive = [] } = data?.attention || {}
  if (!overdue.length && !pending.length && !inactive.length) {
    return <div className={`${card} p-5 mb-6 text-[14px] text-[var(--color-text-secondary)]`}>✨ Всё спокойно: просрочек нет, отзывы проверены, все читают.</div>
  }
  const cols = [
    { key: 'overdue', icon: Clock, title: 'Просрочили книгу', tone: 'var(--color-danger)', list: overdue, line: x => `«${x.title}» · ${x.days} ${plural(x.days, 'день', 'дня', 'дней')}` },
    { key: 'pending', icon: MessageSquareText, title: 'Отзыв ждёт проверки', tone: '#8e4ec6', list: pending, line: x => `«${x.title}» · ${ago(x.created_at)}` },
    { key: 'inactive', icon: Moon, title: 'Не брали книг 30+ дней', tone: '#b86e00', list: inactive, line: x => (x.last_at ? `последняя — ${date(x.last_at)}` : 'ещё ни одной книги') }
  ].filter(c => c.list.length)
  return (
    <section className="mb-6">
      <h2 className="flex items-center gap-2 text-[18px] font-bold text-[var(--color-text-primary)] mb-3"><AlertTriangle size={18} className="text-[#ff9500]" /> Нужно внимание</h2>
      <div className={`grid gap-3 ${cols.length === 3 ? 'md:grid-cols-3' : cols.length === 2 ? 'md:grid-cols-2' : ''}`}>
        {cols.map(c => (
          <div key={c.key} className={`${card} p-4`}>
            <div className="flex items-center justify-between mb-2">
              <span className="flex items-center gap-2 text-[13px] font-semibold" style={{ color: c.tone }}><c.icon size={15} /> {c.title}</span>
              <span className="text-[13px] font-bold tabular-nums" style={{ color: c.tone }}>{c.list.length}</span>
            </div>
            <ul className="flex flex-col max-h-[220px] overflow-auto -mx-2">
              {c.list.map((x, i) => (
                <li key={i}>
                  <button onClick={() => onOpen(x.user_id)} className="w-full text-left px-2 py-1.5 rounded-xl hover:bg-[var(--color-bg-soft)] transition-colors">
                    <div className="text-[14px] font-medium text-[var(--color-text-primary)] truncate">{x.name}</div>
                    <div className="text-[12px] text-[var(--color-text-tertiary)] truncate">{c.line(x)}</div>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  )
}

/* ---------------- Активность по неделям, что читают, жанры, лента ---------------- */
export function ClassActivity({ data, onOpen }) {
  return (
    <div className="flex flex-col gap-6 mb-10">
      <div className="grid lg:grid-cols-[1.4fr_1fr] gap-6">
        <Weekly weeks={data.weekly} />
        <Genres genres={data.genres} />
      </div>
      <ReadingNow list={data.reading_now} onOpen={onOpen} />
      <Feed feed={data.feed} onOpen={onOpen} />
    </div>
  )
}

function Weekly({ weeks = [] }) {
  const max = Math.max(1, ...weeks.map(w => Math.max(w.took, w.finished, w.reviews)))
  const series = [['took', 'Взяли', 'var(--color-brand)'], ['finished', 'Прочитали', '#34c759'], ['reviews', 'Отзывы', '#8e4ec6']]
  return (
    <section className={`${card} p-5`}>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <h2 className="flex items-center gap-2 text-[16px] font-bold text-[var(--color-text-primary)]"><Activity size={17} /> Активность по неделям</h2>
        <div className="flex gap-3 text-[12px] text-[var(--color-text-secondary)]">
          {series.map(([k, l, c]) => <span key={k} className="flex items-center gap-1.5"><i className="w-2.5 h-2.5 rounded-full" style={{ background: c }} />{l}</span>)}
        </div>
      </div>
      <div className="flex items-end gap-2 h-[170px]">
        {weeks.map((w, i) => (
          <div key={i} className="flex-1 flex flex-col items-center gap-2 h-full">
            <div className="flex-1 w-full flex items-end justify-center gap-[3px]">
              {series.map(([k, l, c], j) => (
                <motion.div key={k} className="w-full max-w-[14px] rounded-t-[4px] origin-bottom" style={{ background: c, height: `${Math.max(2, (w[k] / max) * 100)}%` }}
                  initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ duration: 0.6, ease: EASE, delay: i * 0.05 + j * 0.03 }}
                  title={`${l}: ${w[k]}`} />
              ))}
            </div>
            <span className={`text-[11px] tabular-nums ${i === weeks.length - 1 ? 'font-semibold text-[var(--color-text-primary)]' : 'text-[var(--color-text-tertiary)]'}`}>
              {i === weeks.length - 1 ? 'эта' : new Date(w.wk).toLocaleDateString('ru-RU', { day: 'numeric', month: 'numeric' })}
            </span>
          </div>
        ))}
      </div>
    </section>
  )
}

function Genres({ genres = [] }) {
  const total = genres.reduce((a, g) => a + g.n, 0)
  return (
    <section className={`${card} p-5`}>
      <h2 className="text-[16px] font-bold text-[var(--color-text-primary)] mb-4">Что любит читать класс</h2>
      {!genres.length ? <p className="text-[14px] text-[var(--color-text-tertiary)]">Пока нет выдач.</p> : (
        <ul className="flex flex-col gap-3">
          {genres.map((g, i) => (
            <li key={g.genre}>
              <div className="flex justify-between text-[13px] mb-1"><span className="text-[var(--color-text-primary)] truncate">{g.genre}</span><span className="tabular-nums text-[var(--color-text-tertiary)]">{Math.round((g.n / total) * 100)}%</span></div>
              <div className="h-2 rounded-full bg-[var(--color-bg-soft)] overflow-hidden">
                <motion.div className="h-full rounded-full bg-[var(--color-brand)] origin-left" style={{ width: `${(g.n / genres[0].n) * 100}%` }}
                  initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.7, ease: EASE, delay: i * 0.06 }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function ReadingNow({ list = [], onOpen }) {
  return (
    <section className={`${card} p-5`}>
      <h2 className="flex items-center gap-2 text-[16px] font-bold text-[var(--color-text-primary)] mb-4"><BookOpen size={17} /> Читают сейчас · {list.length}</h2>
      {!list.length ? <p className="text-[14px] text-[var(--color-text-tertiary)]">Сейчас никто не читает — можно посоветовать книги ниже.</p> : (
        <div className="flex gap-4 overflow-x-auto pb-2 -mx-1 px-1">
          {list.map((x, i) => {
            const late = x.due_date && new Date(x.due_date) < new Date()
            return (
              <motion.button key={`${x.user_id}-${x.book_id}`} onClick={() => onOpen(x.user_id)} className="shrink-0 w-[118px] text-left group"
                initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 12) * 0.03 }}>
                <div className="relative">
                  {x.cover_url
                    ? <img src={x.cover_url} alt="" loading="lazy" className="w-[118px] h-[168px] object-cover rounded-[4px_8px_8px_4px] shadow-md group-hover:-translate-y-1 transition-transform" />
                    : <div className="w-[118px] h-[168px] rounded-[4px_8px_8px_4px] bg-[var(--color-bg-soft)] p-2 text-[12px] text-[var(--color-text-secondary)] flex items-center">{x.title}</div>}
                  {late && <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-md bg-[var(--color-danger)] text-white text-[10px] font-semibold">просрочка</span>}
                </div>
                <div className="mt-2 text-[13px] font-medium text-[var(--color-text-primary)] truncate">{x.name}</div>
                <div className="text-[11px] text-[var(--color-text-tertiary)] truncate">{x.title}</div>
              </motion.button>
            )
          })}
        </div>
      )}
    </section>
  )
}

const KIND = {
  took: { icon: '📚', text: 'взял(а)' },
  returned: { icon: '✅', text: 'прочитал(а) и вернул(а)' },
  review_sent: { icon: '✍️', text: 'отправил(а) отзыв на' },
  review_ok: { icon: '🏅', text: 'получил(а) одобрение отзыва на' },
  review_back: { icon: '↩️', text: 'отзыв вернули на доработку —' }
}

function Feed({ feed = [], onOpen }) {
  const [all, setAll] = useState(false)
  const shown = all ? feed : feed.slice(0, 12)
  return (
    <section className={`${card} p-5`}>
      <h2 className="text-[16px] font-bold text-[var(--color-text-primary)] mb-3">Лента класса</h2>
      {!feed.length ? <p className="text-[14px] text-[var(--color-text-tertiary)]">Событий пока нет.</p> : (
        <>
          <ul className="flex flex-col">
            {shown.map((e, i) => (
              <motion.li key={`${e.kind}-${e.user_id}-${e.at}-${i}`} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: Math.min(i, 12) * 0.025 }}
                className="flex items-center gap-3 py-2.5 border-b border-[var(--color-border)] last:border-0">
                <span className="text-[18px] w-7 text-center" aria-hidden>{KIND[e.kind]?.icon}</span>
                <p className="flex-1 min-w-0 text-[14px] text-[var(--color-text-secondary)] leading-snug">
                  <button onClick={() => onOpen(e.user_id)} className="font-semibold text-[var(--color-text-primary)] hover:underline">{e.name}</button>{' '}
                  {KIND[e.kind]?.text} <span className="text-[var(--color-text-primary)]">«{e.title}»</span>
                  {e.coins ? <span className="ml-1.5 font-semibold text-[#c98a12]">+{e.coins} монет</span> : null}
                </p>
                <span className="text-[12px] text-[var(--color-text-tertiary)] whitespace-nowrap">{ago(e.at)}</span>
              </motion.li>
            ))}
          </ul>
          {feed.length > 12 && (
            <button onClick={() => setAll(v => !v)} className="mt-3 text-[13px] font-medium text-[var(--color-brand)] hover:underline">
              {all ? 'Свернуть' : `Показать все ${feed.length}`}
            </button>
          )}
        </>
      )}
    </section>
  )
}

/* ---------------- Карточка ученика (выезжает справа) ---------------- */
const REVIEW = {
  pending: { label: 'На проверке', cls: 'bg-[#8e4ec6]/10 text-[#8e4ec6]' },
  approved: { label: 'Одобрен', cls: 'bg-[#34c759]/10 text-[#248a3d]' },
  rejected: { label: 'На доработке', cls: 'bg-[#ff9500]/10 text-[#b86e00]' }
}

export function StudentDrawer({ id, onClose, api }) {
  const [d, setD] = useState(null)
  const [err, setErr] = useState('')
  const [tab, setTab] = useState('books')

  useEffect(() => {
    if (!id) return
    setD(null); setErr(''); setTab('books')
    api(`/api/teacher/class/student/${id}`).then(setD).catch(e => setErr(e.message))
  }, [id, api])
  useEffect(() => {
    if (!id) return
    const onKey = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [id, onClose])

  const active = d?.books.filter(b => b.status === 'active') || []
  const done = d?.books.filter(b => b.status !== 'active') || []

  return (
    <AnimatePresence>
      {id && (
        <motion.div className="fixed inset-0 z-[70] flex justify-end" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <button aria-label="Закрыть" className="absolute inset-0 bg-black/30" onClick={onClose} />
          <motion.aside role="dialog" aria-modal="true" aria-label="Чтение ученика"
            className="relative w-full max-w-[520px] h-full overflow-y-auto bg-[var(--color-bg)] border-l border-[var(--color-border)] shadow-2xl"
            initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 60, opacity: 0 }} transition={{ duration: 0.3, ease: EASE }}>
            <div className="sticky top-0 z-10 flex items-center justify-between gap-3 px-6 py-4 bg-[var(--color-bg)] border-b border-[var(--color-border)]">
              <div className="min-w-0">
                <div className="text-[18px] font-bold text-[var(--color-text-primary)] truncate">{d?.student.name || 'Ученик'}</div>
                {d && <div className="text-[13px] text-[var(--color-text-tertiary)]">{d.student.class_name} класс</div>}
              </div>
              <button onClick={onClose} aria-label="Закрыть" className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-[var(--color-bg-soft)]"><X size={18} /></button>
            </div>

            {err ? <p className="p-6 text-[14px] text-[var(--color-danger)]">{err}</p> : !d ? (
              <div className="p-6 flex flex-col gap-3">{[0, 1, 2].map(i => <div key={i} className="h-20 rounded-2xl bg-[var(--color-bg-soft)] animate-pulse" />)}</div>
            ) : (
              <div className="p-6 flex flex-col gap-5">
                <div className="grid grid-cols-4 gap-2">
                  <Stat v={active.length} l="читает" />
                  <Stat v={done.length} l="прочитал" />
                  <Stat v={d.reviews.filter(r => r.status === 'approved').length} l="отзывов" />
                  <Stat v={d.coins.month} l="монет/мес" gold />
                </div>

                <div className="flex gap-1 p-1 rounded-2xl bg-[var(--color-bg-soft)] w-fit">
                  {[['books', `Книги · ${d.books.length}`], ['reviews', `Отзывы · ${d.reviews.length}`]].map(([k, l]) => (
                    <button key={k} onClick={() => setTab(k)} className={`relative px-4 py-1.5 rounded-xl text-[13px] font-medium ${tab === k ? 'text-[var(--color-text-primary)]' : 'text-[var(--color-text-tertiary)]'}`}>
                      {tab === k && <motion.span layoutId="drawer-tab" className="absolute inset-0 rounded-xl bg-[var(--color-bg-card)] shadow-sm" />}
                      <span className="relative">{l}</span>
                    </button>
                  ))}
                </div>

                {tab === 'books' ? (
                  <ul className="flex flex-col gap-2.5">
                    {!d.books.length && <li className="text-[14px] text-[var(--color-text-tertiary)]">Ещё не брал(а) книг.</li>}
                    {d.books.map(b => {
                      const late = b.status === 'active' && b.due_date && new Date(b.due_date) < new Date()
                      return (
                        <li key={b.id} className="flex gap-3 p-2.5 rounded-2xl bg-[var(--color-bg-card)] border border-[var(--color-border)]">
                          {b.cover_url ? <img src={b.cover_url} alt="" loading="lazy" className="w-11 h-16 object-cover rounded-[3px] shrink-0" /> : <span className="w-11 h-16 rounded-[3px] bg-[var(--color-bg-soft)] shrink-0" />}
                          <div className="min-w-0 flex-1">
                            <div className="text-[14px] font-medium text-[var(--color-text-primary)] truncate">{b.title}</div>
                            <div className="text-[12px] text-[var(--color-text-tertiary)] truncate">{b.author}{b.own_book ? ' · своя книга' : ''}</div>
                            <div className="flex flex-wrap gap-1.5 mt-1.5 text-[11px]">
                              {b.status === 'active'
                                ? <span className={`px-2 py-0.5 rounded-md ${late ? 'bg-[var(--color-danger)]/10 text-[var(--color-danger)]' : 'bg-[var(--color-brand)]/10 text-[var(--color-brand)]'}`}>{late ? `просрочка с ${date(b.due_date)}` : `читает до ${date(b.due_date)}`}</span>
                                : <span className="px-2 py-0.5 rounded-md bg-[var(--color-bg-soft)] text-[var(--color-text-secondary)]">прочитал(а) {date(b.returned_at)}</span>}
                              {b.review_status && <span className={`px-2 py-0.5 rounded-md ${REVIEW[b.review_status]?.cls}`}>отзыв: {REVIEW[b.review_status]?.label.toLowerCase()}</span>}
                            </div>
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                ) : (
                  <ul className="flex flex-col gap-3">
                    {!d.reviews.length && <li className="text-[14px] text-[var(--color-text-tertiary)]">Отзывов пока нет.</li>}
                    {d.reviews.map(r => (
                      <li key={r.id} className="p-4 rounded-2xl bg-[var(--color-bg-card)] border border-[var(--color-border)]">
                        <div className="flex items-start justify-between gap-3 mb-2">
                          <div className="min-w-0">
                            <div className="text-[14px] font-semibold text-[var(--color-text-primary)] truncate">{r.title}</div>
                            <div className="flex items-center gap-0.5 mt-0.5" aria-label={`Оценка ${r.rating} из 5`}>
                              {[1, 2, 3, 4, 5].map(n => <Star key={n} size={12} className={n <= r.rating ? 'fill-[#ffc93c] text-[#ffc93c]' : 'text-[var(--color-border-strong)]'} />)}
                              <span className="ml-1.5 text-[11px] text-[var(--color-text-tertiary)]">{date(r.created_at)}</span>
                            </div>
                          </div>
                          <span className={`shrink-0 px-2 py-0.5 rounded-md text-[11px] font-medium ${REVIEW[r.status]?.cls}`}>{REVIEW[r.status]?.label}{r.coins ? ` · +${r.coins}` : ''}</span>
                        </div>
                        <ReviewText text={r.content} />
                        {r.status === 'rejected' && r.review_note && <p className="mt-2 text-[12px] text-[#b86e00]">Комментарий команды: {r.review_note}</p>}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function ReviewText({ text = '' }) {
  const [open, setOpen] = useState(false)
  const long = text.length > 280
  return (
    <div>
      <p className="text-[13px] leading-relaxed text-[var(--color-text-secondary)] whitespace-pre-line">{open || !long ? text : `${text.slice(0, 280)}…`}</p>
      {long && <button onClick={() => setOpen(v => !v)} className="mt-1 text-[12px] font-medium text-[var(--color-brand)] hover:underline">{open ? 'Свернуть' : 'Читать полностью'}</button>}
    </div>
  )
}

function Stat({ v, l, gold }) {
  return (
    <div className="rounded-2xl bg-[var(--color-bg-card)] border border-[var(--color-border)] py-2.5 text-center">
      <div className={`text-[20px] font-bold tabular-nums ${gold ? 'text-[#c98a12]' : 'text-[var(--color-text-primary)]'}`}>{v}</div>
      <div className="text-[10px] text-[var(--color-text-tertiary)]">{l}</div>
    </div>
  )
}
