'use client'

import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import { X, Send, Sparkles, Cpu } from 'lucide-react'
import { ASSISTANT_NAME, AI_URL, LLM_MODEL, LLM_SIZE_LABEL, QUICK } from '../../lib/assistant'

const ENABLED_KEY = 'bookify.ai.enabled'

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

// Transformers.js кладёт файлы модели в Cache Storage браузера под этим именем
const MODEL_FILE = `https://huggingface.co/${LLM_MODEL}/resolve/main/onnx/model_q4f16.onnx`

/** Модель уже лежит в памяти браузера? Тогда второй раз она не скачивается, а читается с диска. */
async function modelCached() {
  try {
    if (!('caches' in window)) return false
    const cache = await caches.open('transformers-cache')
    return !!(await cache.match(MODEL_FILE))
  } catch {
    return false
  }
}

async function hasWebGPU() {
  try {
    if (!navigator.gpu) return false
    return !!(await navigator.gpu.requestAdapter())
  } catch {
    return false
  }
}

export default function Assistant() {
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState([
    { role: 'assistant', text: `Привет! Я ${ASSISTANT_NAME}. Выбери вопрос ниже или напиши свой — про книги, баллы или проблему с сайтом.` }
  ])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  // ИИ: off — не включён, nogpu — браузер не умеет, loading — качается, ready — работает, error
  const [ai, setAi] = useState({ state: 'off', progress: 0 })
  const workerRef = useRef(null)
  const pending = useRef(new Map())
  const listRef = useRef(null)
  const inputRef = useRef(null)

  const startWorker = useCallback(() => {
    if (workerRef.current) return workerRef.current
    const w = new Worker('/assistant-worker.js', { type: 'module' })
    w.onmessage = ({ data }) => {
      if (data.type === 'progress') setAi(a => ({ ...a, state: 'loading', progress: data.progress, loaded: data.loaded, total: data.total }))
      else if (data.type === 'ready') {
        setAi(a => ({ ...a, state: 'ready', progress: 1 }))
        // Проверяем, что браузер сохранил модель; иначе в следующий раз она скачается снова
        modelCached().then(ok => { if (!ok) setAi(a => ({ ...a, notSaved: true })) })
      }
      else if (data.type === 'token' || data.type === 'done' || data.type === 'error') {
        const cb = pending.current.get(data.id)
        if (data.type === 'error' && !cb) setAi({ state: 'error', progress: 0, message: data.message })
        cb?.(data)
        if (data.type !== 'token') pending.current.delete(data.id)
      }
    }
    w.onerror = e => setAi({ state: 'error', progress: 0, message: e?.message || 'Не загрузился модуль ИИ (проверь интернет)' })
    workerRef.current = w
    return w
  }, [])

  const enableAi = useCallback(async () => {
    if (!(await hasWebGPU())) { setAi({ state: 'nogpu', progress: 0 }); return }
    try { localStorage.setItem(ENABLED_KEY, '1') } catch {}
    const fromCache = await modelCached()
    // Просим браузер не удалять модель при нехватке места
    try { await navigator.storage?.persist?.() } catch {}
    setAi({ state: 'loading', progress: 0, fromCache })
    startWorker().postMessage({ type: 'load', model: LLM_MODEL })
  }, [startWorker])

  // Если ИИ уже включали на этом компьютере — модель в кеше, поднимаем её при первом открытии чата
  useEffect(() => {
    if (!open || ai.state !== 'off') return
    let on = false
    try { on = localStorage.getItem(ENABLED_KEY) === '1' } catch {}
    if (on) enableAi()
  }, [open, ai.state, enableAi])

  useEffect(() => () => workerRef.current?.terminate(), [])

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
        body: JSON.stringify({ question: q, history })
      })
      if (r.status === 429) throw new Error('Слишком много вопросов подряд. Подожди минуту.')
      if (!r.ok) throw new Error('Помощник сейчас недоступен. Попробуй позже или спроси библиотекаря.')
      const data = await r.json()

      if (ai.state !== 'ready') {
        patchLast({ text: data.fallback, books: data.books, thinking: false })
        return
      }
      const id = Math.random().toString(36).slice(2)
      await new Promise(resolve => {
        pending.current.set(id, msg => {
          if (msg.type === 'token') patchLast({ text: msg.text, thinking: false, books: data.books, fromAi: true })
          else if (msg.type === 'done') { patchLast({ text: msg.text || data.fallback, thinking: false, books: data.books, fromAi: true }); resolve() }
          else { patchLast({ text: data.fallback, thinking: false, books: data.books }); resolve() }
        })
        workerRef.current.postMessage({ type: 'generate', id, model: LLM_MODEL, messages: data.messages })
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
            <span className="w-9 h-9 rounded-full bg-white/10 grid place-items-center"><Mascot size={26} /></span>
            <div className="min-w-0 flex-1">
              <div className="font-semibold leading-tight">{ASSISTANT_NAME}</div>
              <div className="text-[12px] text-white/70 leading-tight">
                {ai.state === 'ready' ? (ai.notSaved ? 'ИИ включён, но браузер его не сохранил' : 'ИИ включён, работает на этом компьютере')
                  : ai.state === 'loading' ? `${ai.fromCache ? 'Включаю ИИ' : 'Скачиваю ИИ'}… ${Math.round(ai.progress * 100)}%`
                  : 'Без ИИ: отвечаю по базе знаний'}
              </div>
            </div>
            {(ai.state === 'off' || ai.state === 'error') && (
              <button type="button" onClick={enableAi} className="shrink-0 inline-flex items-center gap-1 h-7 px-2.5 rounded-full bg-white/15 hover:bg-white/25 text-[12px] font-medium">
                <Sparkles size={13} /> Включить ИИ
              </button>
            )}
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

            <AiCard ai={ai} onEnable={enableAi} />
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

function AiCard({ ai, onEnable }) {
  if (ai.state === 'ready') {
    if (!ai.notSaved) return null
    return (
      <p className="mt-2 p-3 rounded-[16px] bg-[var(--color-bg-soft)] text-[13px] text-[var(--color-text-secondary)]">
        ИИ работает, но браузер не сохранил модель, поэтому в следующий раз она скачается снова. Обычно причина — режим инкогнито или мало места на диске.
      </p>
    )
  }
  if (ai.state === 'loading') {
    return (
      <div className="mt-2 p-3 rounded-[16px] border border-[var(--color-border)] text-[13px] text-[var(--color-text-secondary)]">
        <div className="flex items-center gap-2 mb-1">
          <Cpu size={15} className="shrink-0" />
          {ai.fromCache
            ? 'Включаю ИИ из памяти компьютера — без интернета, это не скачивание. Обычно 10–30 секунд.'
            : 'Скачиваю ИИ один раз. Пока можно спрашивать — отвечу по базе знаний.'}
        </div>
        {!ai.fromCache && ai.total > 0 && (
          <div className="mb-2 text-[12px] tabular-nums text-[var(--color-text-tertiary)]">
            {Math.round(ai.loaded / 1048576)} из {Math.round(ai.total / 1048576)} МБ. Не закрывай вкладку до конца загрузки.
          </div>
        )}
        <div className="h-1.5 rounded-full bg-[var(--color-bg-soft)] overflow-hidden">
          <div className="h-full bg-[#1a56db] transition-[width] duration-300" style={{ width: `${Math.max(3, Math.round(ai.progress * 100))}%` }} />
        </div>
      </div>
    )
  }
  if (ai.state === 'nogpu') {
    return (
      <p className="mt-2 p-3 rounded-[16px] bg-[var(--color-bg-soft)] text-[13px] text-[var(--color-text-secondary)]">
        Этот браузер не умеет запускать ИИ (нужен WebGPU — есть в свежем Chrome или Edge). Я всё равно отвечу по базе знаний.
      </p>
    )
  }
  return (
    <div className="mt-2 p-3 rounded-[16px] border border-dashed border-[var(--color-border-strong)] text-[13px] text-[var(--color-text-secondary)]">
      <p className="mb-2">
        {ai.state === 'error' ? <>ИИ не запустился{ai.message ? <>: <span className="text-[var(--color-danger)]">{ai.message}</span></> : ''}. Частые причины: оборвался интернет во время загрузки (≈1,2 ГБ) или мало памяти на компьютере. Попробуй ещё раз.</> : `Чтобы я отвечал своими словами, включи ИИ. Модель Llama скачается один раз (${LLM_SIZE_LABEL}) и будет работать прямо на этом компьютере, бесплатно.`}
      </p>
      <button type="button" onClick={onEnable} className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-[#1f2a5c] text-white text-[13px] font-medium">
        <Sparkles size={14} /> {ai.state === 'error' ? 'Попробовать снова' : 'Включить ИИ'}
      </button>
    </div>
  )
}
