'use client'

import Link from 'next/link'
import { use, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ChevronLeft, ChevronRight, Eye, Pause, Play, RotateCcw, Maximize2, Lightbulb, Crown } from 'lucide-react'
import { api } from '../../../../components/team/ui'

/* Сцена для проектора: тёмно-синий зал, золотой акцент */
const BG = '#0b1030'
const PANEL = 'rgba(255,255,255,0.06)'
const LINE = 'rgba(255,255,255,0.12)'
const SOFT = '#b9c3e6'
const GOLD = '#ffc93c'
const EASE = [0.22, 1, 0.36, 1]
const serif = { fontFamily: 'var(--font-literata), Georgia, serif' }
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F']

export default function QuizPlayPage({ params }) {
  const { id } = use(params)
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [st, setSt] = useState(null)
  const saveTimer = useRef(null)

  useEffect(() => {
    api(`/api/quiz/${id}`).then(d => {
      setData(d)
      const s = d.quiz.state || {}
      setSt({ step: s.step || 0, revealed: !!s.revealed, clue: s.clue || 1, awarded: s.awarded || {}, adjust: s.adjust || {} })
    }).catch(e => setError(e.message))
  }, [id])

  // Ход игры сохраняется на сервере — если вкладку закроют, можно продолжить с того же места
  const persist = useCallback(next => {
    clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => {
      api(`/api/quiz/${id}`, { method: 'PATCH', body: { state: next } }).catch(() => {})
    }, 400)
  }, [id])
  const update = useCallback(fn => setSt(prev => { const next = fn(prev); persist(next); return next }), [persist])

  const settings = data?.quiz.settings
  const questions = data?.quiz.questions
  const steps = useMemo(() => {
    if (!settings) return []
    const out = [{ t: 'intro' }]
    settings.rounds.forEach((r, ri) => {
      const list = questions.filter(q => q.round === r.id)
      if (!list.length) return
      out.push({ t: 'round', ri })
      list.forEach((q, qi) => out.push({ t: 'q', ri, qi, n: list.length, q }))
      out.push({ t: 'standings', ri })
    })
    out.push({ t: 'final' })
    return out
  }, [settings, questions])

  const scores = useMemo(() => {
    const sc = {}
    if (!settings || !st) return sc
    for (const t of settings.teams) sc[t.id] = st.adjust[t.id] || 0
    for (const teams of Object.values(st.awarded)) for (const [tid, p] of Object.entries(teams)) if (tid in sc) sc[tid] += p
    return sc
  }, [settings, st])

  const step = st ? steps[Math.min(st.step, steps.length - 1)] : null
  const round = step && step.ri != null ? settings.rounds[step.ri] : null
  const q = step?.t === 'q' ? step.q : null
  const isClues = round?.kind === 'clues'
  const clueCount = q ? Math.max(1, q.clues.filter(Boolean).length) : 1
  const ptsNow = round ? (isClues ? Math.max(1, round.points - ((st?.clue || 1) - 1)) : round.points) : 0

  const go = useCallback(d => update(s => ({ ...s, step: Math.max(0, Math.min(steps.length - 1, s.step + d)), revealed: false, clue: 1 })), [update, steps.length])
  const reveal = useCallback(() => update(s => ({ ...s, revealed: true, clue: isClues ? clueCount : s.clue })), [update, isClues, clueCount])
  const next = useCallback(() => {
    if (step?.t === 'q' && !st.revealed) reveal()
    else go(1)
  }, [step, st, reveal, go])
  const nextClue = useCallback(() => update(s => ({ ...s, clue: Math.min(clueCount, s.clue + 1) })), [update, clueCount])
  const award = useCallback(tid => {
    if (!q) return
    update(s => {
      const aw = { ...s.awarded, [q.id]: { ...(s.awarded[q.id] || {}) } }
      if (tid in aw[q.id]) delete aw[q.id][tid]
      else aw[q.id][tid] = ptsNow
      return { ...s, awarded: aw }
    })
  }, [q, ptsNow, update])
  const adjust = useCallback((tid, d) => update(s => ({ ...s, adjust: { ...s.adjust, [tid]: (s.adjust[tid] || 0) + d } })), [update])

  // Таймер вопроса
  const [timer, setTimer] = useState({ left: 0, running: false })
  useEffect(() => {
    if (step?.t !== 'q') return
    setTimer({ left: round.time, running: false })
    const start = setTimeout(() => setTimer(t => ({ ...t, running: true })), 1400)
    return () => clearTimeout(start)
  }, [st?.step, step?.t, round?.time])
  useEffect(() => {
    if (!timer.running) return
    if (timer.left <= 0) { setTimer(t => ({ ...t, running: false })); if (settings?.sound !== false) beep(); return }
    const t = setTimeout(() => setTimer(x => ({ ...x, left: x.left - 1 })), 1000)
    return () => clearTimeout(t)
  }, [timer, settings?.sound])
  const toggleTimer = useCallback(() => setTimer(t => (t.left <= 0 ? { left: round?.time || 0, running: true } : { ...t, running: !t.running })), [round?.time])
  const resetTimer = useCallback(() => setTimer({ left: round?.time || 0, running: true }), [round?.time])

  // Клавиши ведущего (и пульт-кликер: PageDown / PageUp)
  useEffect(() => {
    const onKey = e => {
      if (e.target.closest?.('input, textarea')) return
      const k = e.key
      if (k === 'ArrowRight' || k === 'PageDown') { e.preventDefault(); next() }
      else if (k === 'ArrowLeft' || k === 'PageUp') { e.preventDefault(); go(-1) }
      else if (k === 'Enter') { e.preventDefault(); if (step?.t === 'q') reveal() }
      else if (k === ' ') { e.preventDefault(); if (step?.t === 'q') toggleTimer() }
      else if (k === 'c' || k === 'с' || k === 'C' || k === 'С') { if (isClues) nextClue() }
      else if (k === 'r' || k === 'к') { if (step?.t === 'q') resetTimer() }
      else if (k === 'f' || k === 'а') fullscreen()
      else if (/^[1-6]$/.test(k) && settings) { const t = settings.teams[Number(k) - 1]; if (t) award(t.id) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [next, go, reveal, toggleTimer, nextClue, resetTimer, award, isClues, step, settings])

  if (error) {
    return (
      <Shell>
        <div className="m-auto text-center flex flex-col items-center gap-4 px-6">
          <p className="text-[22px]" style={serif}>{error === 'Не авторизован' ? 'Войдите в аккаунт команды или библиотекаря, чтобы открыть квиз.' : error}</p>
          <Link href="/login" className="px-6 py-3 rounded-full font-semibold" style={{ background: GOLD, color: BG }}>Войти</Link>
        </div>
      </Shell>
    )
  }
  if (!data || !st || !step) return <Shell><div className="m-auto w-10 h-10 rounded-full border-2 border-white/20 border-t-white animate-spin" /></Shell>

  const books = data.books || {}
  const qTotal = steps.filter(s => s.t === 'q').length
  const qDone = steps.slice(0, st.step + 1).filter(s => s.t === 'q').length

  return (
    <Shell>
      {/* Верхняя полоса */}
      <header className="flex items-center justify-between gap-6 px-8 pt-6">
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-[22px] font-semibold truncate" style={serif}>{data.quiz.title}</span>
          {round && <span className="hidden md:inline px-3 py-1 rounded-full text-[14px]" style={{ background: PANEL, color: SOFT }}>Раунд {step.ri + 1} · {round.title}</span>}
        </div>
        <div className="flex items-center gap-4">
          {step.t === 'q' && <TimerRing left={timer.left} total={round.time} running={timer.running} />}
          <div className="w-[160px] h-1.5 rounded-full overflow-hidden hidden sm:block" style={{ background: LINE }} aria-label={`Вопрос ${qDone} из ${qTotal}`}>
            <motion.div className="h-full rounded-full origin-left" style={{ background: GOLD }} animate={{ scaleX: qTotal ? qDone / qTotal : 0 }} transition={{ duration: 0.6, ease: EASE }} />
          </div>
        </div>
      </header>

      {/* Сцена */}
      <main className="flex-1 min-h-0 flex px-8 py-6">
        <AnimatePresence mode="wait">
          <motion.div key={st.step} className="flex-1 min-h-0 flex"
            initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -18 }} transition={{ duration: 0.45, ease: EASE }}>
            <FitBox>
            {step.t === 'intro' && <Intro quiz={data.quiz} />}
            {step.t === 'round' && <RoundIntro round={round} n={step.ri + 1} count={steps.filter(s => s.t === 'q' && s.ri === step.ri).length} />}
            {step.t === 'q' && !isClues && <ChoiceQuestion q={q} round={round} step={step} revealed={st.revealed} books={books} />}
            {step.t === 'q' && isClues && <CluesQuestion q={q} round={round} step={step} clue={st.clue} revealed={st.revealed} books={books} />}
            {step.t === 'standings' && <Standings teams={settings.teams} scores={scores} title={`Итоги раунда ${step.ri + 1}`} />}
            {step.t === 'final' && <Final teams={settings.teams} scores={scores} prize={settings.prize} />}
            </FitBox>
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Табло: нажми на команду — начислишь баллы за текущий вопрос */}
      <footer className="px-8 pb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap gap-3">
          {settings.teams.map((t, i) => {
            const got = q && st.awarded[q.id] && t.id in st.awarded[q.id]
            return (
              <div key={t.id} className="relative">
                <motion.button
                  type="button"
                  onClick={() => award(t.id)}
                  disabled={!q}
                  whileTap={{ scale: 0.96 }}
                  className="flex items-center gap-3 pl-2 pr-5 py-2 rounded-2xl border transition-colors disabled:cursor-default"
                  style={{ background: got ? t.color : PANEL, borderColor: got ? t.color : LINE }}
                  aria-pressed={!!got}
                  aria-label={`${t.name}: ${scores[t.id]} ${pl(scores[t.id])}${q ? `, нажмите, чтобы ${got ? 'убрать' : 'начислить'} ${ptsNow}` : ''}`}
                >
                  <span className="w-9 h-9 rounded-xl flex items-center justify-center text-[15px] font-bold" style={{ background: got ? 'rgba(255,255,255,0.25)' : t.color }}>{i + 1}</span>
                  <span className="text-[16px] font-medium">{t.name}</span>
                  <span className="relative w-[44px] h-[30px] overflow-hidden text-right">
                    <AnimatePresence initial={false}>
                      <motion.span key={scores[t.id]} className="absolute inset-0 text-[24px] font-bold tabular-nums"
                        initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -24, opacity: 0 }} transition={{ duration: 0.35, ease: EASE }}>
                        {scores[t.id]}
                      </motion.span>
                    </AnimatePresence>
                  </span>
                </motion.button>
                <AnimatePresence>
                  {got && (
                    <motion.span key="plus" className="absolute -top-7 right-3 text-[18px] font-bold pointer-events-none" style={{ color: GOLD }}
                      initial={{ opacity: 0, y: 8, scale: 0.6 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -10 }}>
                      +{st.awarded[q.id][t.id]}
                    </motion.span>
                  )}
                </AnimatePresence>
                {(step.t === 'standings' || step.t === 'final') && (
                  <div className="absolute -top-9 left-0 flex gap-1">
                    <SmallBtn label={`Снять балл у команды ${t.name}`} onClick={() => adjust(t.id, -1)}>−1</SmallBtn>
                    <SmallBtn label={`Добавить балл команде ${t.name}`} onClick={() => adjust(t.id, 1)}>+1</SmallBtn>
                  </div>
                )}
              </div>
            )
          })}
        </div>

        <div className="flex items-center gap-2">
          {step.t === 'q' && (
            <>
              <CtrlBtn label={timer.running ? 'Пауза (пробел)' : 'Таймер (пробел)'} onClick={toggleTimer}>{timer.running ? <Pause size={18} /> : <Play size={18} />}</CtrlBtn>
              <CtrlBtn label="Таймер заново (R)" onClick={resetTimer}><RotateCcw size={18} /></CtrlBtn>
              {isClues && !st.revealed && st.clue < clueCount && <CtrlBtn label="Следующая подсказка (C)" onClick={nextClue} wide><Lightbulb size={18} /> Подсказка</CtrlBtn>}
              {!st.revealed && <CtrlBtn label="Показать ответ (Enter)" onClick={reveal} wide gold><Eye size={18} /> Ответ</CtrlBtn>}
            </>
          )}
          <CtrlBtn label="Назад (←)" onClick={() => go(-1)}><ChevronLeft size={20} /></CtrlBtn>
          <CtrlBtn label="Дальше (→)" onClick={next} wide={step.t !== 'q'} gold={step.t !== 'q' || st.revealed}>
            {step.t === 'intro' ? 'Начать' : step.t === 'final' ? 'Конец' : 'Дальше'} <ChevronRight size={20} />
          </CtrlBtn>
          <CtrlBtn label="Во весь экран (F)" onClick={fullscreen}><Maximize2 size={18} /></CtrlBtn>
        </div>
      </footer>
    </Shell>
  )
}

/* ------------------------------------------------------------------ */
/** Сцена подстраивается под любой проектор: если вопрос не влезает по высоте — плавно уменьшаем, а не обрезаем. */
function FitBox({ children }) {
  const outer = useRef(null)
  const inner = useRef(null)
  const [scale, setScale] = useState(1)
  useLayoutEffect(() => {
    const fit = () => {
      const o = outer.current, i = inner.current
      if (!o || !i) return
      const k = Math.min(1, o.clientHeight / Math.max(1, i.scrollHeight), o.clientWidth / Math.max(1, i.scrollWidth))
      setScale(prev => (Math.abs(prev - k) > 0.01 ? k : prev))
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(outer.current); ro.observe(inner.current)
    return () => ro.disconnect()
  }, [])
  return (
    <div ref={outer} className="flex-1 min-h-0 min-w-0 relative">
      <div ref={inner} className="absolute inset-x-0 top-0 min-h-full flex" style={{ transform: `scale(${scale})`, transformOrigin: 'top center' }}>
        {children}
      </div>
    </div>
  )
}

function Shell({ children }) {
  return (
    <div className="fixed inset-0 z-[80] flex flex-col overflow-hidden text-white select-none"
      style={{ background: `radial-gradient(1200px 700px at 50% -10%, #1d2c7a 0%, ${BG} 60%)`, fontFamily: 'var(--font-onest), system-ui, sans-serif' }}>
      {children}
    </div>
  )
}

function CtrlBtn({ label, onClick, children, wide, gold }) {
  return (
    <button type="button" onClick={onClick} title={label} aria-label={label}
      className={`h-11 ${wide ? 'px-4 gap-2' : 'w-11'} rounded-xl flex items-center justify-center text-[15px] font-semibold transition-transform hover:-translate-y-px`}
      style={gold ? { background: GOLD, color: BG } : { background: PANEL, border: `1px solid ${LINE}` }}>
      {children}
    </button>
  )
}

function SmallBtn({ label, onClick, children }) {
  return <button type="button" onClick={onClick} aria-label={label} className="px-2 h-7 rounded-lg text-[13px] font-semibold" style={{ background: PANEL, border: `1px solid ${LINE}` }}>{children}</button>
}

function TimerRing({ left, total, running }) {
  const r = 22, c = 2 * Math.PI * r
  const frac = total ? Math.max(0, left) / total : 0
  const danger = left <= 5
  return (
    <motion.div className="relative w-[58px] h-[58px]" animate={danger && running ? { scale: [1, 1.08, 1] } : { scale: 1 }} transition={danger && running ? { duration: 1, repeat: Infinity } : {}}
      role="timer" aria-label={`Осталось ${left} секунд`}>
      <svg width="58" height="58" viewBox="0 0 58 58" className="-rotate-90">
        <circle cx="29" cy="29" r={r} fill="none" stroke={LINE} strokeWidth="5" />
        <circle cx="29" cy="29" r={r} fill="none" stroke={left <= 0 ? '#ff5a4f' : danger ? '#ff8a3c' : GOLD} strokeWidth="5" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - frac)} style={{ transition: 'stroke-dashoffset 1s linear, stroke .3s' }} />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[18px] font-bold tabular-nums">{Math.max(0, left)}</span>
    </motion.div>
  )
}

/* ------------------------------ Заставки ------------------------------ */
function Intro({ quiz }) {
  const s = quiz.settings
  return (
    <div className="m-auto w-full max-w-[1200px] flex flex-col items-center text-center gap-10">
      <div className="flex flex-col items-center gap-4">
        <motion.div className="text-[64px]" initial={{ scale: 0, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 220, damping: 14, delay: 0.1 }} aria-hidden>📚</motion.div>
        <h1 className="text-[56px] sm:text-[84px] leading-[1] font-medium" style={serif}>{quiz.title}</h1>
        <motion.span className="h-1 rounded-full" style={{ background: GOLD }} initial={{ width: 0 }} animate={{ width: 160 }} transition={{ delay: 0.4, duration: 0.8, ease: EASE }} />
        <p className="text-[20px]" style={{ color: SOFT }}>{[s.date, s.place].filter(Boolean).join(' · ') || 'Игра по книгам нашей библиотеки'}</p>
      </div>
      <div className="grid gap-4 w-full" style={{ gridTemplateColumns: `repeat(${Math.min(s.teams.length, 3)}, minmax(0, 1fr))` }}>
        {s.teams.map((t, i) => (
          <motion.div key={t.id} className="rounded-3xl p-6 text-left" style={{ background: PANEL, border: `1px solid ${LINE}` }}
            initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 + i * 0.12, duration: 0.6, ease: EASE }}>
            <div className="flex items-center gap-3 mb-4">
              <span className="w-4 h-4 rounded-full" style={{ background: t.color }} />
              <span className="text-[26px] font-medium" style={serif}>{t.name}</span>
            </div>
            <ul className="flex flex-col gap-1.5 text-[16px]" style={{ color: SOFT }}>
              {t.members.map((m, k) => (
                <li key={k} className="flex gap-3"><span className="w-12 shrink-0 opacity-70">{m.grade ? `${m.grade} кл.` : ''}</span><span className="text-white">{m.name || '—'}</span></li>
              ))}
            </ul>
          </motion.div>
        ))}
      </div>
    </div>
  )
}

const KIND_ICON = { emoji: '😀', plot: '📖', clues: '🔍' }
const pl = n => (n % 10 === 1 && n % 100 !== 11 ? 'балл' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'балла' : 'баллов')

function RoundIntro({ round, n, count }) {
  return (
    <div className="m-auto flex flex-col items-center text-center gap-6 max-w-[900px]">
      <motion.div className="text-[22px] tracking-[0.3em] font-semibold" style={{ color: GOLD }} initial={{ opacity: 0, letterSpacing: '0.6em' }} animate={{ opacity: 1, letterSpacing: '0.3em' }} transition={{ duration: 0.8 }}>
        РАУНД {n}
      </motion.div>
      <motion.div className="text-[110px] leading-none" initial={{ scale: 0.3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 200, damping: 13, delay: 0.15 }} aria-hidden>
        {KIND_ICON[round.kind] || '📚'}
      </motion.div>
      <motion.h2 className="text-[56px] sm:text-[72px] leading-[1.05] font-medium" style={serif} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35, duration: 0.7, ease: EASE }}>{round.title}</motion.h2>
      {round.rules && <motion.p className="text-[22px] leading-[1.5]" style={{ color: SOFT }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.7 }}>{round.rules}</motion.p>}
      <motion.div className="flex gap-3 text-[16px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.9 }}>
        {[`${count} ${count % 10 === 1 && count % 100 !== 11 ? 'вопрос' : count % 10 >= 2 && count % 10 <= 4 && (count % 100 < 12 || count % 100 > 14) ? 'вопроса' : 'вопросов'}`, `${round.time} сек на ответ`, round.kind === 'clues' ? `до ${round.points} ${pl(round.points)}` : `${round.points} ${pl(round.points)} за ответ`].map(x => (
          <span key={x} className="px-4 py-2 rounded-full" style={{ background: PANEL, border: `1px solid ${LINE}` }}>{x}</span>
        ))}
      </motion.div>
    </div>
  )
}

/* ------------------------------ Вопросы ------------------------------ */
function splitEmoji(s) {
  try {
    const seg = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    return [...seg.segment(s)].map(x => x.segment).filter(x => x.trim())
  } catch { return Array.from(s).filter(x => x.trim()) }
}

function QuestionHead({ step, round }) {
  return (
    <div className="text-[16px] font-medium mb-5" style={{ color: SOFT }}>
      Вопрос {step.qi + 1} из {step.n}
    </div>
  )
}

function ChoiceQuestion({ q, round, step, revealed, books }) {
  const still = useReducedMotion()
  const emoji = round.kind === 'emoji'
  const parts = emoji ? splitEmoji(q.prompt) : []
  const optDelay = emoji ? 0.25 + parts.length * 0.18 : 0.6
  return (
    <div className="w-full max-w-[1400px] mx-auto flex flex-col justify-center">
      <QuestionHead step={step} round={round} />
      {emoji ? (
        <div className="flex flex-wrap justify-center gap-4 sm:gap-8 mb-10" aria-label={q.prompt}>
          {parts.map((e, i) => (
            <motion.span key={i} className="text-[80px] sm:text-[112px] leading-none" aria-hidden
              initial={still ? { opacity: 0 } : { scale: 0, rotate: -25, y: 30 }}
              animate={still ? { opacity: 1 } : { scale: 1, rotate: 0, y: 0 }}
              transition={{ type: 'spring', stiffness: 260, damping: 14, delay: 0.2 + i * 0.18 }}>
              <motion.span className="inline-block" animate={still ? {} : { y: [0, -8, 0] }} transition={{ duration: 3 + (i % 3) * 0.4, repeat: Infinity, ease: 'easeInOut', delay: 1 + i * 0.3 }}>{e}</motion.span>
            </motion.span>
          ))}
        </div>
      ) : (
        <motion.p className="text-[30px] sm:text-[38px] leading-[1.4] mb-10 max-w-[1200px]" style={serif}
          initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: EASE, delay: 0.1 }}>
          {q.prompt}
        </motion.p>
      )}
      <div className="grid grid-cols-2 gap-4">
        {q.options.map((o, k) => {
          if (!o) return null
          const right = k === q.correct
          return (
            <motion.div key={k}
              className="relative flex items-center gap-5 p-4 rounded-3xl"
              style={{ background: revealed && right ? 'rgba(255,201,60,0.14)' : PANEL, border: `2px solid ${revealed && right ? GOLD : LINE}` }}
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: revealed && !right ? 0.28 : 1, y: 0, scale: revealed && right ? 1.03 : 1 }}
              transition={{ duration: 0.5, ease: EASE, delay: revealed ? 0 : optDelay + k * 0.1 }}>
              <span className="w-11 h-11 shrink-0 rounded-xl flex items-center justify-center text-[20px] font-bold" style={revealed && right ? { background: GOLD, color: BG } : { background: 'rgba(255,255,255,0.1)' }}>
                {revealed && right ? '✓' : LETTERS[k]}
              </span>
              <Cover book={o} books={books} className="w-[70px] h-[100px]" />
              <span className="min-w-0">
                <span className="block text-[24px] leading-[1.2] font-medium" style={serif}>{o.title}</span>
                {o.author && <span className="block text-[16px] mt-1" style={{ color: SOFT }}>{o.author}</span>}
              </span>
            </motion.div>
          )
        })}
      </div>
    </div>
  )
}

function CluesQuestion({ q, round, step, clue, revealed, books }) {
  const list = q.clues.filter(Boolean)
  return (
    <div className="w-full max-w-[1400px] mx-auto grid lg:grid-cols-[1.4fr_1fr] gap-10 items-center">
      <div>
        <QuestionHead step={step} round={round} />
        <div className="flex flex-col gap-4">
          {list.map((c, k) => {
            const open = k < clue
            const pts = Math.max(1, round.points - k)
            return (
              <motion.div key={k} layout className="rounded-3xl p-6 flex gap-5 items-start"
                style={{ background: open ? PANEL : 'transparent', border: `2px ${open ? 'solid' : 'dashed'} ${open ? LINE : 'rgba(255,255,255,0.14)'}` }}
                initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.5, ease: EASE, delay: k * 0.08 }}>
                <span className="shrink-0 w-12 h-12 rounded-2xl flex flex-col items-center justify-center leading-none" style={open ? { background: GOLD, color: BG } : { background: 'rgba(255,255,255,0.06)', color: SOFT }}>
                  <span className="text-[20px] font-bold">{pts}</span><span className="text-[10px] font-semibold mt-0.5">балл.</span>
                </span>
                <AnimatePresence mode="wait" initial={false}>
                  {open ? (
                    <motion.p key="open" className="text-[26px] sm:text-[30px] leading-[1.4]" style={serif}
                      initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE }}>
                      {c}
                    </motion.p>
                  ) : (
                    <motion.p key="closed" className="text-[22px] pt-2" style={{ color: SOFT }} exit={{ opacity: 0 }}>Подсказка {k + 1} — откроется позже</motion.p>
                  )}
                </AnimatePresence>
              </motion.div>
            )
          })}
        </div>
      </div>
      <div className="flex items-center justify-center min-h-[380px]" style={{ perspective: 1200 }}>
        <AnimatePresence mode="wait">
          {revealed && q.answer ? (
            <motion.div key="ans" className="flex flex-col items-center gap-5 text-center"
              initial={{ rotateY: 90, opacity: 0 }} animate={{ rotateY: 0, opacity: 1 }} transition={{ duration: 0.8, ease: EASE }}>
              <Cover book={q.answer} books={books} className="w-[230px] h-[330px] shadow-[0_30px_60px_rgba(0,0,0,0.5)]" />
              <div>
                <div className="text-[34px] leading-[1.15] font-medium" style={serif}>{q.answer.title}</div>
                {q.answer.author && <div className="text-[18px] mt-1" style={{ color: SOFT }}>{q.answer.author}</div>}
              </div>
            </motion.div>
          ) : (
            <motion.div key="q" className="w-[230px] h-[330px] rounded-[10px] flex items-center justify-center text-[120px] font-medium" style={{ ...serif, background: PANEL, border: `2px dashed ${LINE}`, color: 'rgba(255,255,255,0.35)' }}
              animate={{ rotate: [0, -2, 2, 0] }} transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }} exit={{ rotateY: -90, opacity: 0, transition: { duration: 0.3 } }}>
              ?
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

function Cover({ book, books, className = '' }) {
  const src = book?.book_id ? books[book.book_id]?.cover_url : null
  if (src) return <img src={src} alt={`Обложка книги «${book.title}»`} className={`object-cover rounded-[6px] shrink-0 ${className}`} />
  return (
    <span className={`rounded-[6px] shrink-0 flex items-center justify-center p-2 text-center text-[12px] leading-tight ${className}`} style={{ background: 'rgba(255,255,255,0.1)', ...serif }}>
      {book?.title}
    </span>
  )
}

/* ------------------------------ Таблица и финал ------------------------------ */
function Standings({ teams, scores, title }) {
  const sorted = [...teams].sort((a, b) => scores[b.id] - scores[a.id])
  const max = Math.max(1, ...teams.map(t => scores[t.id]))
  return (
    <div className="m-auto w-full max-w-[1100px] flex flex-col gap-8">
      <h2 className="text-[52px] font-medium text-center" style={serif}>{title}</h2>
      <div className="flex flex-col gap-4">
        {sorted.map((t, i) => (
          <motion.div key={t.id} layout className="flex items-center gap-5" transition={{ type: 'spring', stiffness: 200, damping: 24 }}>
            <span className="w-10 text-[28px] font-bold text-right tabular-nums" style={{ color: i === 0 ? GOLD : SOFT }}>{i + 1}</span>
            <div className="flex-1 h-[72px] rounded-2xl overflow-hidden relative" style={{ background: PANEL }}>
              <motion.div className="absolute inset-y-0 left-0 rounded-2xl origin-left w-full" style={{ background: t.color }}
                initial={{ scaleX: 0 }} animate={{ scaleX: Math.max(0.04, scores[t.id] / max) }} transition={{ duration: 1.1, ease: EASE, delay: 0.2 + i * 0.12 }} />
              <div className="relative h-full flex items-center justify-between px-6">
                <span className="flex items-center gap-3 text-[26px] font-medium" style={serif}>
                  {i === 0 && scores[t.id] > 0 && <Crown size={26} color={GOLD} />}{t.name}
                </span>
                <span className="text-[32px] font-bold tabular-nums">{scores[t.id]}</span>
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  )
}

function Final({ teams, scores, prize }) {
  const still = useReducedMotion()
  const sorted = [...teams].sort((a, b) => scores[b.id] - scores[a.id])
  const top = sorted[0]
  const tie = sorted.length > 1 && scores[sorted[1].id] === scores[top.id]
  return (
    <div className="m-auto w-full max-w-[1200px] flex flex-col items-center text-center gap-8 relative">
      {!still && !tie && <Confetti color={top.color} />}
      <motion.div className="text-[22px] tracking-[0.3em] font-semibold" style={{ color: GOLD }} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
        {tie ? 'НИЧЬЯ — НУЖЕН ДОПОЛНИТЕЛЬНЫЙ ВОПРОС' : 'ПОБЕДИТЕЛЬ'}
      </motion.div>
      {!tie && (
        <>
          <motion.div initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 180, damping: 12, delay: 0.2 }}>
            <Crown size={90} color={GOLD} />
          </motion.div>
          <motion.h2 className="text-[80px] sm:text-[110px] leading-[1] font-medium" style={{ ...serif, color: top.color === '#1f2a5c' ? '#fff' : top.color }}
            initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 150, damping: 14, delay: 0.4 }}>
            {top.name}
          </motion.h2>
          <motion.p className="text-[28px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8 }}>{scores[top.id]} {pl(scores[top.id])}</motion.p>
          <motion.div className="flex flex-wrap justify-center gap-3" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1 }}>
            {top.members.filter(m => m.name).map((m, k) => (
              <span key={k} className="px-4 py-2 rounded-full text-[18px]" style={{ background: PANEL, border: `1px solid ${LINE}` }}>{m.name}{m.grade ? ` · ${m.grade} кл.` : ''}</span>
            ))}
          </motion.div>
          {prize && <motion.p className="text-[22px] max-w-[800px]" style={{ color: GOLD }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.3 }}>🏆 {prize}</motion.p>}
        </>
      )}
      <div className="flex flex-wrap justify-center gap-6 mt-4 text-[18px]" style={{ color: SOFT }}>
        {sorted.map((t, i) => <span key={t.id}>{i + 1}. {t.name} — <b className="text-white">{scores[t.id]}</b></span>)}
      </div>
    </div>
  )
}

function Confetti({ color }) {
  const pieces = useMemo(() => Array.from({ length: 70 }, (_, i) => ({
    left: Math.random() * 100,
    delay: Math.random() * 1.6,
    dur: 2.6 + Math.random() * 2,
    rot: Math.random() * 720 - 360,
    w: 6 + Math.random() * 8,
    c: [GOLD, color, '#ffffff', '#4f7df0'][i % 4]
  })), [color])
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden">
      {pieces.map((p, i) => (
        <motion.span key={i} className="absolute top-0 rounded-[2px]" style={{ left: `${p.left}%`, width: p.w, height: p.w * 0.45, background: p.c }}
          initial={{ y: -40, rotate: 0, opacity: 1 }} animate={{ y: '105vh', rotate: p.rot, opacity: [1, 1, 0.8] }}
          transition={{ duration: p.dur, delay: p.delay, ease: 'easeIn', repeat: Infinity, repeatDelay: 1.5 }} />
      ))}
    </div>
  )
}

/* ------------------------------ Помощники ------------------------------ */
function fullscreen() {
  if (document.fullscreenElement) document.exitFullscreen?.()
  else document.documentElement.requestFullscreen?.().catch(() => {})
}

let audioCtx = null
function beep() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)()
    const play = (freq, at, len) => {
      const o = audioCtx.createOscillator(), g = audioCtx.createGain()
      o.type = 'sine'; o.frequency.value = freq
      g.gain.setValueAtTime(0.0001, audioCtx.currentTime + at)
      g.gain.exponentialRampToValueAtTime(0.25, audioCtx.currentTime + at + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + at + len)
      o.connect(g).connect(audioCtx.destination)
      o.start(audioCtx.currentTime + at); o.stop(audioCtx.currentTime + at + len + 0.05)
    }
    play(880, 0, 0.18); play(660, 0.22, 0.18); play(440, 0.44, 0.4)
  } catch {}
}
