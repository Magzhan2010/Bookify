'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { X, Send } from 'lucide-react'
import { ASSISTANT_NAME, AI_URL, QUICK } from '../../lib/assistant'

/** Персонаж: открытая книга с глазами. Своя картинка, не чужой бренд. */
function Mascot({ size = 30 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <path d="M6 13c6-2.5 12-2.5 18 1v24c-6-3.5-12-3.5-18-1z" fill="#fff" />
      <path d="M42 13c-6-2.5-12-2.5-18 1v24c6-3.5 12-3.5 18-1z" fill="#E3ECFB" />
      <circle cx="16" cy="22" r="3.2" fill="#1f2a5c" />
      <circle cx="32" cy="22" r="3.2" fill="#1f2a5c" />
      <circle cx="17" cy="21" r="1" fill="#fff" />
      <circle cx="33" cy="21" r="1" fill="#fff" />
      <path d="M20 29c2.4 2 5.6 2 8 0" stroke="#1f2a5c" strokeWidth="2" fill="none" strokeLinecap="round" />
    </svg>
  )
}

// Раньше модель работала в браузере и занимала ≈1,2 ГБ на диске. Теперь она в облаке — освобождаем место.
function cleanupBrowserModel() {
  try {
    if (localStorage.getItem('bookify.ai.enabled')) {
      localStorage.removeItem('bookify.ai.enabled')
      if ('caches' in window) caches.delete('transformers-cache').catch(() => {})
    }
  } catch {}
}

/** Анонимный номер устройства — для лимита вопросов в день (вся школа выходит в интернет с одного IP). */
function clientId() {
  try {
    let id = localStorage.getItem('bookify.ai.client')
    if (!id) {
      id = (crypto.randomUUID?.() || Math.random().toString(36).slice(2) + Date.now().toString(36))
      localStorage.setItem('bookify.ai.client', id)
    }
    return id
  } catch {
    return ''
  }
}

export default function Assistant() {
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState([
    { role: 'assistant', text: `Привет! Я ${ASSISTANT_NAME}. Выбери вопрос ниже или напиши свой — про книги, баллы или проблему с сайтом.` }
  ])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const listRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => { cleanupBrowserModel() }, [])

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, open])

  useEffect(() => {
    if (!open) return
    const onKey = e => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    setTimeout(() => inputRef.current?.focus(), 50)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const push = m => setMessages(ms => [...ms, m])
  const patchLast = patch => setMessages(ms => ms.map((m, i) => (i === ms.length - 1 ? { ...m, ...patch } : m)))

  const ask = async question => {
    const q = question.trim()
    if (!q || busy) return
    setInput('')
    const history = messages
      .filter(m => m.role === 'user' || (m.role === 'assistant' && m.fromAi))
      .slice(-4)
      .map(m => ({ role: m.role, content: m.text }))
    push({ role: 'user', text: q })
    push({ role: 'assistant', text: '', thinking: true })
    setBusy(true)
    try {
      const r = await fetch(`${AI_URL}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: q, history, client_id: clientId() })
      })
      if (r.status === 429) throw new Error('Слишком много вопросов подряд. Подожди минуту.')
      if (!r.ok) throw new Error('Помощник сейчас недоступен. Попробуй позже или спроси библиотекаря.')
      const data = await r.json()
      patchLast({
        text: data.answer || data.fallback,
        books: data.books,
        thinking: false,
        fromAi: !!data.answer,
        note: !data.answer && data.limit_reached ? 'Лимит вопросов к ИИ на сегодня закончился — отвечаю по базе знаний.' : null
      })
    } catch (e) {
      patchLast({ text: e.message || 'Не получилось ответить. Попробуй ещё раз.', thinking: false, error: true })
    } finally {
      setBusy(false)
    }
  }

  const quick = item => {
    if (item.ask) return ask(item.ask)
    push({ role: 'user', text: item.q })
    push({ role: 'assistant', text: item.a, link: item.link })
  }

  const showQuick = messages.length <= 1

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
        aria-label={open ? `Закрыть чат с ${ASSISTANT_NAME}` : `Спросить ${ASSISTANT_NAME}`}
        title={`Спросить ${ASSISTANT_NAME}`}
        className="fixed z-[1500] right-3 bottom-[calc(140px+env(safe-area-inset-bottom))] lg:right-6 lg:bottom-6 w-14 h-14 rounded-full bg-[#1f2a5c] text-white grid place-items-center shadow-[0_10px_30px_rgba(31,42,92,0.35)] transition-transform hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1a56db]"
      >
        {open ? <X size={22} /> : <Mascot />}
      </button>

      {open && (
        <section
          role="dialog"
          aria-label={`Чат с ${ASSISTANT_NAME}`}
          className="fixed z-[1500] right-3 left-3 sm:left-auto bottom-[calc(206px+env(safe-area-inset-bottom))] lg:right-6 lg:bottom-24 sm:w-[370px] h-[min(560px,calc(100dvh-240px))] lg:h-[min(580px,calc(100dvh-140px))] flex flex-col rounded-[22px] overflow-hidden bg-[var(--color-bg-card)] border border-[var(--color-border)] shadow-[0_24px_60px_rgba(31,42,92,0.22)]"
        >
          <header className="flex items-center gap-3 px-4 py-3 bg-[#1f2a5c] text-white">
            <span className="w-10 h-10 rounded-full bg-white/10 grid place-items-center"><Mascot size={30} /></span>
            <div className="min-w-0 flex-1">
              <div className="font-semibold leading-tight">{ASSISTANT_NAME}</div>
              <div className="text-[12px] text-white/70 leading-tight">ИИ-помощник библиотеки</div>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Закрыть" className="w-8 h-8 grid place-items-center rounded-full hover:bg-white/10">
              <X size={18} />
            </button>
          </header>

          <div ref={listRef} className="flex-1 overflow-y-auto px-3 py-3 space-y-2.5" aria-live="polite">
            {messages.map((m, i) => (
              <Bubble key={i} m={m} />
            ))}

            {showQuick && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {QUICK.map(item => (
                  <button
                    key={item.q}
                    type="button"
                    onClick={() => quick(item)}
                    className="px-3 py-1.5 rounded-full text-[13px] border border-[var(--color-border)] text-[var(--color-text-primary)] hover:bg-[var(--color-bg-soft)] transition-colors"
                  >
                    {item.q}
                  </button>
                ))}
              </div>
            )}
          </div>

          <form
            onSubmit={e => { e.preventDefault(); ask(input) }}
            className="flex items-center gap-2 p-2.5 border-t border-[var(--color-border)]"
          >
            <label htmlFor="assistant-input" className="sr-only">Вопрос</label>
            <input
              id="assistant-input"
              ref={inputRef}
              value={input}
              onChange={e => setInput(e.target.value)}
              maxLength={500}
              placeholder="Напиши вопрос"
              autoComplete="off"
              className="flex-1 min-w-0 h-10 px-3.5 rounded-full bg-[var(--color-bg-soft)] text-[14px] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-tertiary)] outline-none focus:ring-2 focus:ring-[#1a56db]/40"
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              aria-label="Отправить"
              className="w-10 h-10 shrink-0 rounded-full bg-[#1a56db] text-white grid place-items-center disabled:opacity-40"
            >
              <Send size={17} />
            </button>
          </form>
        </section>
      )}
    </>
  )
}

function Bubble({ m }) {
  const mine = m.role === 'user'
  return (
    <div className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
      <div className={`max-w-[88%] ${mine ? '' : 'space-y-2'}`}>
        <div
          className={`px-3.5 py-2 rounded-[18px] text-[14px] leading-relaxed whitespace-pre-line ${
            mine
              ? 'bg-[#1a56db] text-white rounded-br-[6px]'
              : m.error
                ? 'bg-[var(--color-bg-soft)] text-[var(--color-danger)] rounded-bl-[6px]'
                : 'bg-[var(--color-bg-soft)] text-[var(--color-text-primary)] rounded-bl-[6px]'
          }`}
        >
          {m.thinking ? <Dots /> : m.text}
          {m.note && <span className="block mt-1.5 text-[12px] text-[var(--color-text-tertiary)]">{m.note}</span>}
          {m.link && (
            <Link href={m.link.href} className="block mt-1.5 text-[13px] font-medium text-[#1a56db] underline underline-offset-2">
              {m.link.label}
            </Link>
          )}
        </div>
        {!mine && m.books?.length > 0 && !m.thinking && (
          <div className="space-y-1.5">
            {m.books.map(b => (
              <Link
                key={b.id}
                href={b.url}
                className="flex items-center gap-2.5 p-2 rounded-[14px] border border-[var(--color-border)] bg-[var(--color-bg-card)] hover:bg-[var(--color-bg-soft)] transition-colors"
              >
                {b.cover_url
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={b.cover_url} alt="" className="w-9 h-12 rounded-[4px] object-cover shrink-0 bg-[var(--color-bg-soft)]" loading="lazy" />
                  : <span className="w-9 h-12 rounded-[4px] shrink-0 bg-[#1f2a5c]" />}
                <span className="min-w-0">
                  <span className="block text-[13px] font-medium text-[var(--color-text-primary)] truncate">{b.title}</span>
                  <span className="block text-[12px] text-[var(--color-text-tertiary)] truncate">
                    {b.author}{b.available ? '' : ', сейчас всё на руках'}
                  </span>
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function Dots() {
  return (
    <span className="inline-flex gap-1 py-1" aria-label="Печатает">
      {[0, 1, 2].map(i => (
        <span key={i} className="w-1.5 h-1.5 rounded-full bg-[var(--color-text-tertiary)] animate-pulse" style={{ animationDelay: `${i * 150}ms` }} />
      ))}
    </span>
  )
}
