'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { X, ArrowRight, BookOpen } from 'lucide-react'
import SanaOrb from '../sana/SanaOrb'
import { ASSISTANT_NAME, ASSISTANT_MODEL, AI_URL, QUICK } from '../../lib/assistant'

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
      id = crypto.randomUUID?.() || Math.random().toString(36).slice(2) + Date.now().toString(36)
      localStorage.setItem('bookify.ai.client', id)
    }
    return id
  } catch {
    return ''
  }
}

const HINT_KEY = 'bookify.sana.hintSeen'

export default function Assistant() {
  const [open, setOpen] = useState(false)
  const [hint, setHint] = useState(false)
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [offline, setOffline] = useState(false)
  const listRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => {
    cleanupBrowserModel()
    try { if (!localStorage.getItem(HINT_KEY)) setHint(true) } catch {}
  }, [])

  const closeHint = () => {
    setHint(false)
    try { localStorage.setItem(HINT_KEY, '1') } catch {}
  }

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, open])

  useEffect(() => {
    if (!open) return
    closeHint()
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
      if (!r.ok) throw new Error('Sana сейчас недоступна. Попробуй позже или спроси библиотекаря.')
      const data = await r.json()
      setOffline(!data.answer)
      patchLast({
        text: data.answer || data.fallback,
        books: data.books,
        layout: data.layout,
        thinking: false,
        fromAi: !!data.answer,
        fromRules: !data.answer && (data.sources || []).length > 0,
        note: !data.answer && data.limit_reached
          ? 'Лимит вопросов к ИИ на сегодня закончился — отвечаю готовыми фактами из правил.'
          : !data.answer && data.busy
            ? 'Sana сейчас перегружена, поэтому ответ попроще — без описаний книг. Попробуй спросить чуть позже.'
            : null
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

  return (
    <>
      {hint && !open && (
        <div className="fixed z-[1500] right-3 lg:right-6 bottom-[calc(206px+env(safe-area-inset-bottom))] lg:bottom-[92px] max-w-[230px] rounded-[16px] rounded-br-[4px] bg-white px-3.5 py-3 pr-8 text-[13px] leading-snug text-[#14172B] shadow-[0_10px_30px_rgba(20,24,60,0.16)]">
          <b className="font-semibold">Не знаешь, что почитать?</b> Спроси {ASSISTANT_NAME} — подберу книгу из каталога.
          <button type="button" onClick={closeHint} aria-label="Скрыть подсказку" className="absolute top-1.5 right-1.5 w-6 h-6 grid place-items-center rounded-full text-[#7a809c] hover:bg-[#F2F3F8]">
            <X size={14} />
          </button>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
        aria-label={open ? `Закрыть чат с ${ASSISTANT_NAME}` : `Спросить ${ASSISTANT_NAME}`}
        className="fixed z-[1500] right-3 bottom-[calc(140px+env(safe-area-inset-bottom))] lg:right-6 lg:bottom-6 h-14 rounded-full bg-white text-[#14172B] flex items-center gap-2.5 pl-1.5 pr-1.5 lg:pr-5 shadow-[0_12px_32px_rgba(75,36,242,0.25)] border border-[#E6E8F0] transition-transform hover:-translate-y-0.5 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4B24F2]"
      >
        {open
          ? <span className="w-11 h-11 grid place-items-center"><X size={22} /></span>
          : <SanaOrb size={44} />}
        <span className="hidden lg:inline text-[15px] font-semibold">{open ? 'Закрыть' : `Спросить ${ASSISTANT_NAME}`}</span>
      </button>

      {open && (
        <section
          role="dialog"
          aria-label={`Чат с ${ASSISTANT_NAME}`}
          className="fixed z-[1500] right-3 left-3 sm:left-auto bottom-[calc(206px+env(safe-area-inset-bottom))] lg:right-6 lg:bottom-24 sm:w-[380px] h-[min(600px,calc(100dvh-240px))] lg:h-[min(620px,calc(100dvh-130px))] flex flex-col rounded-[26px] overflow-hidden bg-white text-[#14172B] shadow-[0_24px_70px_rgba(20,24,60,0.22)] border border-[#E6E8F0]"
        >
          <header className="flex items-center gap-3 px-4 py-3.5 border-b border-[#EEF0F6]">
            <SanaOrb size={40} />
            <div className="min-w-0 flex-1">
              <div className="text-[17px] font-semibold leading-tight">{ASSISTANT_NAME}</div>
              <div className={`text-[12px] leading-tight flex items-center gap-1.5 ${offline ? 'text-[#9a6a12]' : 'text-[#3d7a4c]'}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${offline ? 'bg-[#d29a2c]' : 'bg-[#3f9a52]'}`} />
                {offline ? 'Отвечаю по базе знаний' : ASSISTANT_MODEL}
              </div>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Закрыть" className="w-9 h-9 grid place-items-center rounded-full bg-[#F2F3F8] hover:bg-[#E8EAF2]">
              <X size={17} />
            </button>
          </header>

          <div ref={listRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-3" aria-live="polite">
            {messages.length === 0 && (
              <div className="space-y-3">
                <p className="text-[22px] leading-[1.25] font-semibold tracking-[-0.01em]">Привет! Я {ASSISTANT_NAME}. Помогу найти книгу и разобраться с сайтом.</p>
                <p className="text-[13px] text-[#5d6587]">С чего начнём?</p>
                <div className="flex flex-col gap-2">
                  {QUICK.map(item => (
                    <button
                      key={item.q}
                      type="button"
                      onClick={() => quick(item)}
                      className="text-left px-3.5 py-3 rounded-[14px] border border-[#E6E8F0] text-[14px] font-medium hover:border-[#4B24F2]/40 hover:bg-[#F7F8FC] transition-colors"
                    >
                      {item.q}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((m, i) => <Bubble key={i} m={m} />)}
          </div>

          {messages.some(m => m.fromAi) && (
            <p className="px-4 pb-1 text-[11px] text-[#8a8fa8]">Ответ пишет ИИ и может ошибаться.</p>
          )}
          <form onSubmit={e => { e.preventDefault(); ask(input) }} className="flex items-center gap-2 p-3 border-t border-[#EEF0F6]">
            <label htmlFor="assistant-input" className="sr-only">Вопрос</label>
            <input
              id="assistant-input"
              ref={inputRef}
              value={input}
              onChange={e => setInput(e.target.value)}
              maxLength={500}
              placeholder="Спроси что угодно о книгах"
              autoComplete="off"
              className="flex-1 min-w-0 h-11 px-4 rounded-full bg-[#F5F6FA] border border-[#E6E8F0] text-[14px] placeholder:text-[#8a8fa8] outline-none focus:border-[#4B24F2]/50 focus:ring-2 focus:ring-[#4B24F2]/20"
            />
            <button type="submit" disabled={busy || !input.trim()} aria-label="Отправить" className="w-11 h-11 shrink-0 rounded-full bg-[#4B24F2] text-white grid place-items-center disabled:opacity-40">
              <ArrowRight size={18} />
            </button>
          </form>
        </section>
      )}
    </>
  )
}

function Bubble({ m }) {
  if (m.role === 'assistant' && !m.thinking && m.layout?.picks?.length) return <PicksAnswer layout={m.layout} />
  if (m.role === 'user') {
    return (
      <div className="flex justify-end">
        <div className="max-w-[82%] px-3.5 py-2.5 rounded-[18px] rounded-br-[6px] bg-[#4B24F2] text-white text-[14px] leading-relaxed whitespace-pre-line">{m.text}</div>
      </div>
    )
  }
  return (
    <div className="space-y-2">
      <div className="flex items-end gap-2">
        <SanaOrb size={26} />
        <div className={`max-w-[85%] px-3.5 py-2.5 rounded-[18px] rounded-bl-[6px] bg-[#F2F3F8] text-[14px] leading-relaxed whitespace-pre-line ${m.error ? 'text-[var(--color-danger)]' : 'text-[#14172B]'}`}>
          {m.fromRules && !m.thinking && <span className="block text-[11px] font-semibold text-[#5d6587] mb-1">Из правил Bookify</span>}
          {m.thinking ? <Dots /> : m.text}
          {m.link && (
            <Link href={m.link.href} className="block mt-1.5 text-[13px] font-semibold text-[#4B24F2] underline underline-offset-2">{m.link.label}</Link>
          )}
        </div>
      </div>
      {m.note && <p className="ml-[34px] px-3 py-2.5 rounded-[12px] bg-[#FBF3E2] text-[12px] leading-snug text-[#6b4d10]">{m.note}</p>}
      {m.books?.length > 0 && !m.thinking && (
        <div className="ml-[34px] flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
          {m.books.map(b => (
            <Link key={b.id} href={b.url} className="shrink-0 w-[96px] group">
              <div className="h-[136px] rounded-[8px] overflow-hidden bg-[#E8EAF2] shadow-[0_6px_14px_rgba(20,24,60,0.16)] transition-transform group-hover:-translate-y-0.5">
                <Cover book={b} />
              </div>
              <div className="mt-1.5 text-[12px] font-semibold leading-tight line-clamp-2">{b.title}</div>
              <div className={`text-[11px] ${b.available ? 'text-[#3d7a4c]' : 'text-[#9a5b3f]'}`}>{b.available ? 'Есть в наличии' : 'Все на руках'}</div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}

const hasAuthor = a => !!a && !/^[\s—–-]*$/.test(a)

// Обложка книги. Если её нет или картинка не загрузилась — аккуратная заглушка в цветах Sana, а не серый прямоугольник
const COVER_TONES = [
  ['#4B24F2', '#7B5CFF'],
  ['#7B5CFF', '#9D85FF'],
  ['#B9A8FF', '#4B24F2'],
  ['#9D85FF', '#7B5CFF']
]
function Cover({ book }) {
  const [broken, setBroken] = useState(false)
  if (book.cover_url && !broken) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={book.cover_url} alt="" className="w-full h-full object-cover" loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(true)} />
  }
  const [a, b] = COVER_TONES[Math.abs(Number(book.id) || 0) % COVER_TONES.length]
  return (
    <div className="relative w-full h-full flex flex-col justify-between p-1.5 text-white" style={{ background: `linear-gradient(150deg, ${a}, ${b})` }}>
      <span className="absolute left-0 top-0 bottom-0 w-[5px] bg-black/15" aria-hidden="true" />
      <BookOpen size={14} className="ml-1 opacity-80" aria-hidden="true" />
      <span lang="ru" className="ml-1 text-[9px] font-semibold leading-tight line-clamp-4 hyphens-auto break-words">{book.title}</span>
    </div>
  )
}

// Совет книг: рассказ о каждой книге стоит рядом с её обложкой
function PicksAnswer({ layout }) {
  return (
    <div className="flex items-start gap-2">
      <SanaOrb size={26} />
      <div className="flex-1 min-w-0 space-y-2">
        {layout.intro && (
          <div className="w-fit max-w-full px-3.5 py-2.5 rounded-[18px] rounded-tl-[6px] bg-[#F2F3F8] text-[14px] leading-relaxed text-[#14172B]">{layout.intro}</div>
        )}
        {layout.picks.map(({ book: b, note }) => (
          <Link
            key={b.id}
            href={b.url}
            className="group flex gap-3 p-2.5 rounded-[18px] bg-[#F2F3F8] transition-colors hover:bg-[#EAECF5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4B24F2]"
          >
            <div className="shrink-0 w-[64px] h-[92px] rounded-[8px] overflow-hidden bg-[#E2E5EF] shadow-[0_4px_10px_rgba(20,24,60,0.14)] transition-transform group-hover:-translate-y-0.5">
              <Cover book={b} />
            </div>
            <div className="min-w-0 flex-1 py-0.5">
              <div className="text-[14px] font-semibold leading-snug text-[#14172B] line-clamp-2">{b.title}</div>
              {hasAuthor(b.author) && <div className="mt-0.5 text-[12px] text-[#5d6587] truncate">{b.author}</div>}
              {note && <p className="mt-1.5 text-[13px] leading-snug text-[#2a2f4a]">{note}</p>}
              <div className="mt-2 flex items-center justify-between gap-2">
                <span className={`text-[11px] font-medium ${b.available ? 'text-[#3d7a4c]' : 'text-[#9a5b3f]'}`}>{b.available ? 'Есть в наличии' : 'Все на руках'}</span>
                {/* вся карточка — ссылка, поэтому «кнопка» здесь — подсказка, куда нажать, а не отдельный элемент */}
                <span className="shrink-0 rounded-full bg-white px-3 py-1 text-[12px] font-semibold text-[#4B24F2] shadow-[0_1px_2px_rgba(20,24,60,0.08)] transition-colors group-hover:bg-[#4B24F2] group-hover:text-white">Посмотреть</span>
              </div>
            </div>
          </Link>
        ))}
        {layout.outro && <p className="px-1 text-[13px] leading-snug text-[#5d6587]">{layout.outro}</p>}
      </div>
    </div>
  )
}

function Dots() {
  return (
    <span className="inline-flex gap-1 py-1" aria-label="Печатает">
      {[0, 1, 2].map(i => (
        <span key={i} className="w-1.5 h-1.5 rounded-full bg-[#8a8fa8] animate-pulse" style={{ animationDelay: `${i * 150}ms` }} />
      ))}
    </span>
  )
}
