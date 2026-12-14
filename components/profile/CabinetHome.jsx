'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Link from 'next/link'
import { Camera, Plus, X } from 'lucide-react'
import CoinCard from '../game/CoinCard'

/**
 * Главная кабинета ученика: приветствие с аватаром, книга на руках, полка года,
 * отзывы за монеты, рекомендации и момент награды. Стиль — «бумага» главной страницы,
 * движение только в ответ на действие.
 */

const plural = (n, one, few, many) => {
  const a = Math.abs(n) % 100, b = a % 10
  if (a > 10 && a < 20) return many
  if (b === 1) return one
  if (b >= 2 && b <= 4) return few
  return many
}
const books = n => plural(n, 'книга', 'книги', 'книг')
const coinsWord = n => plural(n, 'монета', 'монеты', 'монет')
const dateRu = d => new Date(d).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })
const DAY = 86_400_000

function greeting() {
  const h = new Date().getHours()
  if (h >= 5 && h < 12) return 'Доброе утро'
  if (h >= 12 && h < 18) return 'Добрый день'
  if (h >= 18 && h < 23) return 'Добрый вечер'
  return 'Доброй ночи'
}

/** Книги, прочитанные в этом году (одобренные). */
export function readThisYear(shelf) {
  const y = new Date().getFullYear()
  return (shelf || []).filter(b => new Date(b.returned_at || b.borrowed_at).getFullYear() === y)
}

export function CabinetHeader({ user, balance, readCount, onAvatar }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-5 mb-7">
      <div className="flex items-center gap-5 min-w-0">
        <button type="button" onClick={onAvatar} aria-label="Сменить фото профиля"
          className="group relative shrink-0 w-[76px] h-[76px] rounded-full bg-[var(--color-brand-soft)] text-[#13306e] dark:text-white flex items-center justify-center text-[30px] font-semibold shadow-[0_0_0_4px_var(--color-bg-card),0_8px_20px_rgba(31,42,92,0.15)]">
          <span className="absolute inset-0 rounded-full overflow-hidden flex items-center justify-center">
            {user.avatar_url
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={user.avatar_url} alt="" className="w-full h-full object-cover" />
              : <span className="font-book">{user.name?.charAt(0).toUpperCase()}</span>}
          </span>
          <span className="absolute -right-1 -bottom-1 w-8 h-8 rounded-full bg-[#1f2a5c] text-white border-[3px] border-[var(--color-bg)] flex items-center justify-center transition-transform group-hover:scale-105">
            <Camera size={14} />
          </span>
        </button>
        <div className="min-w-0">
          <h1 className="text-[30px] sm:text-[38px] leading-[1.1] text-[var(--color-text-primary)]">{greeting()}, {user.name}</h1>
          <p className="mt-1.5 text-[15px] sm:text-[16px] text-[var(--color-text-secondary)]">
            {user.class_name ? `${user.class_name} класс. ` : ''}
            {readCount > 0 ? `В этом году прочитано ${readCount} ${books(readCount)}.` : 'Первая книга года ждёт тебя в каталоге.'}
          </p>
        </div>
      </div>
      {balance != null && (
        <Link href="/shop" className="flex items-center gap-2.5 pl-2.5 pr-4 py-2 rounded-full bg-[var(--color-bg-card)] text-[var(--color-text-primary)] shadow-[0_1px_2px_rgba(31,42,92,0.08)] hover:shadow-[0_4px_14px_rgba(31,42,92,0.1)] transition-shadow">
          <CoinCard value={10} size="xs" className="rounded-[5px]" />
          <span className="font-book text-[20px] font-semibold">{balance}</span>
          <span className="text-[14px] text-[var(--color-text-secondary)]">{coinsWord(balance)}</span>
        </Link>
      )}
    </header>
  )
}

export function NowReading({ active }) {
  const list = (active || []).filter(b => !b.own_book)
  const b = list[0]
  if (!b) {
    return (
      <section className="rounded-[24px] bg-[var(--color-bg-card)] p-7 flex flex-col justify-center gap-3 shadow-[0_1px_2px_rgba(31,42,92,0.06),0_16px_40px_rgba(31,42,92,0.06)]">
        <h2 className="text-[26px] text-[var(--color-text-primary)]">Сейчас ничего не читаешь</h2>
        <p className="text-[15px] text-[var(--color-text-secondary)]">Выбери книгу в каталоге и забери её в библиотеке.</p>
        <Link href="/library" className="self-start mt-1 px-5 py-3 rounded-full bg-[#1f2a5c] text-white text-[15px] font-medium hover:bg-[#2a3770] transition-colors">Открыть каталог</Link>
      </section>
    )
  }
  const start = new Date(b.borrowed_at).getTime()
  const due = b.due_date ? new Date(b.due_date).getTime() : null
  const now = Date.now()
  const pct = due ? Math.min(100, Math.max(4, Math.round(((now - start) / Math.max(DAY, due - start)) * 100))) : null
  const daysLeft = due ? Math.ceil((due - now) / DAY) : null
  const overdue = daysLeft !== null && daysLeft < 0
  return (
    <section aria-label="Сейчас читаешь" className="rounded-[24px] bg-[var(--color-bg-card)] p-6 sm:p-7 flex gap-6 sm:gap-7 shadow-[0_1px_2px_rgba(31,42,92,0.06),0_16px_40px_rgba(31,42,92,0.06)]">
      <Link href={`/books/${b.book_id}`} className="shrink-0">
        {b.cover_url
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={b.cover_url} alt={`Обложка книги «${b.title}»`} className="w-[96px] sm:w-[132px] aspect-[2/3] object-cover rounded-[3px_8px_8px_3px] shadow-[0_14px_30px_rgba(31,42,92,0.22)]" />
          : <div className="w-[96px] sm:w-[132px] aspect-[2/3] rounded-[3px_8px_8px_3px] bg-[var(--color-bg-soft)]" />}
      </Link>
      <div className="flex-1 min-w-0 flex flex-col gap-3.5">
        <span className="text-[14px] font-medium text-[var(--color-brand)]">Сейчас читаешь</span>
        <div>
          <h2 className="text-[24px] sm:text-[30px] leading-[1.15] text-[var(--color-text-primary)]">{b.title}</h2>
          {b.author && <div className="mt-1 text-[15px] text-[var(--color-text-secondary)]">{b.author}</div>}
        </div>
        {due && (
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-[14px] text-[var(--color-text-secondary)]">
              <span>Выдана {dateRu(b.borrowed_at)}</span>
              <span className={`font-medium ${overdue ? 'text-[var(--color-danger)]' : 'text-[var(--color-text-primary)]'}`}>
                {overdue
                  ? `Просрочено на ${-daysLeft} ${plural(-daysLeft, 'день', 'дня', 'дней')}`
                  : `Вернуть до ${dateRu(b.due_date)}, ${daysLeft === 0 ? 'сегодня' : `осталось ${daysLeft} ${plural(daysLeft, 'день', 'дня', 'дней')}`}`}
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-[var(--color-bg-soft)] overflow-hidden">
              <div className={`h-full rounded-full ${overdue ? 'bg-[var(--color-danger)]' : 'bg-[#1f2a5c] dark:bg-[var(--color-brand)]'}`} style={{ width: `${overdue ? 100 : pct}%` }} />
            </div>
          </div>
        )}
        <Link href={`/books/${b.book_id}`} className="self-start mt-auto px-5 py-3 rounded-full bg-[#1f2a5c] text-white text-[15px] font-medium hover:bg-[#2a3770] transition-colors">Открыть книгу</Link>
        {list.length > 1 && (
          <p className="pt-3.5 border-t border-[var(--color-border)] text-[14px] text-[var(--color-text-secondary)]">
            Ещё на руках: {list.slice(1, 3).map((x, i) => (
              <span key={x.borrow_id}>{i > 0 && ', '}<span className="font-book italic text-[var(--color-text-primary)]">«{x.title}»</span>{x.due_date && ` до ${dateRu(x.due_date)}`}</span>
            ))}{list.length > 3 && ` и ещё ${list.length - 3}`}
          </p>
        )}
      </div>
    </section>
  )
}

// Книга без обложки — цветной переплёт с названием, в тон бумаги
const SPINES = [
  ['#1f2a5c', '#F2EFE7'], ['#3d5a8a', '#ffffff'], ['#7a3b2e', '#F6E7D8'], ['#2f5f5b', '#EAF2EF'], ['#5b4b8a', '#F1EEF8']
]
const hash = s => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)

/** Полка года: обложки прочитанных книг стоят на полке, дальше — свободные места до цели. */
export function YearShelf({ read, goal, onEditGoal }) {
  const year = new Date().getFullYear()
  const n = read.length
  const left = Math.max(0, goal - n)
  const books = [...read].reverse() // слева — прочитанные раньше
  const slots = Math.min(left, 3)
  const rest = left - slots
  const cover = 'h-[132px] sm:h-[164px] aspect-[2/3] rounded-[2px_6px_6px_2px]'
  return (
    <section aria-label={`Полка ${year} года`} className="pt-2">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-4">
        <div>
          <h2 className="text-[26px] sm:text-[28px] text-[var(--color-text-primary)]">Твоя полка {year} года</h2>
          <p className="mt-1 text-[15px] text-[var(--color-text-secondary)]">
            {left > 0 ? <>Цель — {goal} {plural(goal, 'книга', 'книги', 'книг')}. Ещё {left} — и полка заполнена.</> : <>Цель {goal} {plural(goal, 'книга', 'книги', 'книг')} выполнена. Можно поставить новую.</>}
            {' '}<button type="button" onClick={onEditGoal} className="text-[var(--color-brand)] font-medium hover:underline">Изменить цель</button>
          </p>
        </div>
        <div className="font-book leading-none text-[var(--color-text-primary)]"><span className="text-[52px]">{n}</span><span className="text-[24px] text-[var(--color-text-tertiary)]"> / {goal}</span></div>
      </div>
      <div className="relative">
        <div className="overflow-x-auto no-scrollbar">
          <ul className="flex items-end gap-3 sm:gap-4 px-3 sm:px-5 pt-3 w-max min-w-full">
            {books.map(b => {
              const [bg, fg] = SPINES[hash(b.title) % SPINES.length]
              return (
                <li key={b.borrow_id} className="shrink-0">
                  <Link href={`/books/${b.book_id}`} title={b.title} className="block hover:-translate-y-1.5 transition-transform duration-200">
                    {b.cover_url
                      // eslint-disable-next-line @next/next/no-img-element
                      ? <img src={b.cover_url} alt={`Обложка книги «${b.title}»`} loading="lazy" className={`${cover} object-cover shadow-[0_10px_22px_rgba(31,42,92,0.22)]`} />
                      : <span className={`${cover} flex items-center justify-center p-2 text-center font-book text-[13px] leading-tight shadow-[0_10px_22px_rgba(31,42,92,0.22)]`} style={{ background: bg, color: fg }}>{b.title}</span>}
                  </Link>
                </li>
              )
            })}
            {Array.from({ length: slots }).map((_, i) => (
              <li key={`e${i}`} className="shrink-0">
                <Link href="/library" aria-label="Выбрать следующую книгу"
                  className={`${cover} flex items-center justify-center border-2 border-dashed border-[var(--color-border-strong)] text-[var(--color-text-tertiary)] hover:border-[var(--color-brand)] hover:text-[var(--color-brand)] transition-colors`}>
                  <Plus size={20} />
                </Link>
              </li>
            ))}
            {rest > 0 && (
              <li className="shrink-0">
                <Link href="/library" className={`${cover} flex flex-col items-center justify-center gap-1 rounded-[2px_6px_6px_2px] bg-[var(--color-bg-soft)] text-[var(--color-text-secondary)] hover:text-[var(--color-brand)] transition-colors`}>
                  <span className="font-book text-[28px] leading-none">+{rest}</span>
                  <span className="text-[12px] text-center px-2">{plural(rest, 'место', 'места', 'мест')} на полке</span>
                </Link>
              </li>
            )}
          </ul>
        </div>
        <div className="h-3.5 rounded-[4px] bg-[#1f2a5c] dark:bg-[#2a3770] shadow-[0_10px_20px_rgba(31,42,92,0.15)]" />
      </div>
    </section>
  )
}

export function WaitingReviews({ items, onWrite }) {
  const list = (items || []).filter(b => b.review_status !== 'approved')
  if (!list.length) return null
  const toWrite = list.filter(b => !b.review_status || b.review_status === 'rejected').length
  return (
    <section aria-label="Ждут отзыва" className="rounded-[24px] bg-[var(--color-bg-card)] px-6 sm:px-7 pt-6 pb-3 shadow-[0_1px_2px_rgba(31,42,92,0.06),0_16px_40px_rgba(31,42,92,0.06)]">
      <div className="flex items-baseline justify-between gap-3 mb-2">
        <h2 className="text-[22px] sm:text-[24px] text-[var(--color-text-primary)]">Напиши отзыв — получи монеты</h2>
        {toWrite > 0 && <span className="text-[14px] text-[var(--color-text-secondary)] whitespace-nowrap">{toWrite} {books(toWrite)}</span>}
      </div>
      <ul>
        {list.slice(0, 4).map(b => {
          const canWrite = !b.review_status || b.review_status === 'rejected'
          const note = b.review_status === 'pending'
            ? 'Отзыв у библиотекаря на проверке'
            : b.review_status === 'rejected'
            ? `Нужно доработать${b.review_note ? `: ${b.review_note}` : ''}`
            : `${b.returned_at ? `Сдана ${dateRu(b.returned_at)}. ` : ''}${b.coins_max ? `До ${b.coins_max} монет за отзыв` : 'Монеты за отзыв'}`
          return (
            <li key={b.borrow_id} className="flex items-center gap-4 py-3.5 border-t border-[var(--color-border)]">
              {b.cover_url
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={b.cover_url} alt="" className="w-10 h-[58px] object-cover rounded-[2px_4px_4px_2px] shrink-0 shadow-[0_4px_10px_rgba(31,42,92,0.18)]" />
                : <div className="w-10 h-[58px] rounded-[2px_4px_4px_2px] bg-[var(--color-bg-soft)] shrink-0" />}
              <div className="flex-1 min-w-0">
                <div className="font-book text-[17px] truncate text-[var(--color-text-primary)]">{b.title}</div>
                <div className={`text-[14px] ${b.review_status === 'rejected' ? 'text-[var(--color-danger)]' : b.review_status === 'pending' ? 'text-[var(--color-text-secondary)]' : 'text-[#1a4fc4] dark:text-[var(--color-brand)]'} line-clamp-2`}>{note}</div>
              </div>
              {canWrite && (
                <button type="button" onClick={() => onWrite(b)} className="shrink-0 px-4 py-2.5 rounded-full bg-[var(--color-brand)] text-white text-[14px] font-medium hover:bg-[var(--color-brand-hover)] transition-colors">
                  {b.review_status === 'rejected' ? 'Исправить' : 'Написать'}
                </button>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export function Recommendations({ recs }) {
  if (!recs?.length) return null
  return (
    <section aria-label="Рекомендации" className="rounded-[24px] bg-[var(--color-bg-soft)] p-6 sm:p-7 flex flex-col gap-4">
      <div>
        <h2 className="text-[22px] sm:text-[24px] text-[var(--color-text-primary)]">Тебе может понравиться</h2>
        <p className="mt-1 text-[14px] text-[var(--color-text-secondary)]">Из жанров, которые ты читаешь. Их чаще всего берут в школе.</p>
      </div>
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        {recs.map(r => (
          <Link key={r.book_id} href={`/books/${r.book_id}`} className="group flex flex-col gap-2.5 text-[var(--color-text-primary)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={r.cover_url} alt={`Обложка книги «${r.title}»`} loading="lazy" className="w-full aspect-[2/3] object-cover rounded-[3px_8px_8px_3px] shadow-[0_12px_24px_rgba(31,42,92,0.2)] group-hover:-translate-y-1 transition-transform duration-200" />
            <span className="font-book text-[15px] leading-[1.3] line-clamp-3">{r.title}</span>
            <span className="-mt-1 text-[13px] text-[var(--color-text-secondary)]">{r.available_copies > 0 ? 'Есть на полке' : 'Все экземпляры на руках'}</span>
          </Link>
        ))}
      </div>
    </section>
  )
}

/**
 * Момент награды: показывается один раз, когда за книгу пришли новые монеты
 * (отзыв одобрен). Монеты улетают к балансу, число растёт. Что уже показано — помним по id записи.
 */
export function RewardMoment({ userId, history, balance, onDone }) {
  const [reward, setReward] = useState(null)
  const [claimed, setClaimed] = useState(false)
  const [shown, setShown] = useState(balance)
  const btn = useRef(null)
  const key = `bookify.rewardSeen.${userId}`

  useEffect(() => {
    if (!userId || !history?.length) return
    const rows = history.filter(h => !h.reverted && h.points > 0 && h.book_id)
    const maxId = Math.max(0, ...history.map(h => Number(h.id) || 0))
    let seen = null
    try { seen = localStorage.getItem(key) } catch {}
    if (seen === null) { try { localStorage.setItem(key, String(maxId)) } catch {} return }
    const fresh = rows.filter(h => Number(h.id) > Number(seen))
    if (!fresh.length) return
    const latest = fresh[0]
    const total = fresh.reduce((s, h) => s + Number(h.points), 0)
    const others = new Set(fresh.map(h => h.book_id)).size - 1
    setReward({ title: latest.book_title, cover: latest.book_cover, total, others, maxId })
    setShown(Math.max(0, balance - total))
  }, [userId, history]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (reward) btn.current?.focus() }, [reward])

  if (!reward) return null

  const close = () => {
    try { localStorage.setItem(key, String(reward.maxId)) } catch {}
    setReward(null); setClaimed(false)
    onDone?.()
  }
  const claim = () => {
    if (claimed) return close()
    setClaimed(true)
    const from = Math.max(0, balance - reward.total), to = balance
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduce) { setShown(to); return }
    const t0 = performance.now() + 650
    const step = t => {
      const k = Math.min(1, Math.max(0, (t - t0) / 700))
      setShown(Math.round(from + (to - from) * k))
      if (k < 1) requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  }
  const stack = reward.total >= 25 ? [5, 10, 25] : reward.total >= 10 ? [5, 10] : [5]

  // Не внутри страницы: у её обёртки бывает transform, и тогда fixed считается от неё, а не от окна.
  // Корень кабинета — без transform и со шрифтами «бумажного» стиля
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#1f2a5c]/30 backdrop-blur-[2px]" onKeyDown={e => e.key === 'Escape' && close()}>
      <div role="dialog" aria-modal="true" aria-labelledby="reward-title" className="relative w-full max-w-[460px] rounded-[28px] bg-[var(--color-bg-card)] p-6 sm:p-7 shadow-[0_24px_60px_rgba(31,42,92,0.25)]">
        <button type="button" onClick={close} aria-label="Закрыть" className="absolute right-4 top-4 w-9 h-9 rounded-full flex items-center justify-center text-[var(--color-text-tertiary)] hover:bg-[var(--color-bg-soft)]"><X size={18} /></button>
        <div className="flex items-center justify-end gap-2 mb-4 mr-10">
          <span className="flex items-center gap-2 pl-2 pr-3.5 py-1.5 rounded-full bg-[var(--color-bg-soft)]">
            <CoinCard value={10} size="xs" className="rounded-[4px]" />
            <span className="font-book text-[18px] font-semibold tabular-nums text-[var(--color-text-primary)]">{shown}</span>
          </span>
        </div>
        <div className="flex gap-5 items-start">
          {reward.cover
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={reward.cover} alt="" className="w-[84px] aspect-[2/3] object-cover rounded-[3px_7px_7px_3px] shrink-0 shadow-[0_12px_24px_rgba(31,42,92,0.22)]" />
            : <div className="w-[84px] aspect-[2/3] rounded-[3px_7px_7px_3px] bg-[var(--color-bg-soft)] shrink-0" />}
          <div className="min-w-0">
            <h2 id="reward-title" className="text-[26px] leading-[1.15] text-[var(--color-text-primary)]">Отзыв одобрен</h2>
            <p className="mt-1 text-[15px] text-[var(--color-text-secondary)]">«{reward.title}»{reward.others > 0 && ` и ещё ${reward.others} ${books(reward.others)}`}</p>
            <span className="stamp-in inline-block mt-3 px-3 py-1 border-2 border-[var(--color-brand)] rounded-lg text-[13px] font-semibold text-[var(--color-brand)]">Проверено библиотекарем</span>
          </div>
        </div>
        <div className="relative h-[96px] mt-5 flex items-center justify-center">
          <div className="flex items-center">
            {stack.map((v, i) => (
              <span key={v} className={`inline-block ${i ? '-ml-12' : ''} ${claimed ? 'coin-fly' : ''}`}
                style={{ '--dx': `${150 - i * 30}px`, '--r': `${[-40, 30, 60][i]}deg`, animationDelay: `${i * 0.08}s`, transform: `rotate(${[-8, 0, 8][i]}deg)` }}>
                <CoinCard value={v} size="sm" className="rounded-[8px] block" />
              </span>
            ))}
            {!claimed && <span className="ml-4 font-book text-[40px] font-semibold text-[#13306e] dark:text-white">+{reward.total}</span>}
          </div>
        </div>
        <button ref={btn} type="button" onClick={claim}
          className={`mt-3 w-full h-[52px] rounded-full text-[16px] font-semibold transition-colors ${claimed ? 'bg-[var(--color-bg-soft)] text-[var(--color-text-primary)]' : 'bg-[var(--color-brand)] text-white hover:bg-[var(--color-brand-hover)]'}`}>
          {claimed ? 'Отлично, закрыть' : `Забрать ${reward.total} ${coinsWord(reward.total)}`}
        </button>
      </div>
    </div>,
    document.querySelector('.cabinet-paper') || document.body
  )
}
