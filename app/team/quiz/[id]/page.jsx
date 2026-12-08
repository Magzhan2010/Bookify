'use client'

import Link from 'next/link'
import { use, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { toast } from 'sonner'
import {
  ArrowLeft, Play, Save, Plus, Trash2, ChevronUp, ChevronDown, Search, X, Check, Loader2,
  Settings2, Users2, Layers, HelpCircle, Minus, RotateCcw
} from 'lucide-react'
import { Surface, Field, inputCls, api } from '../../../../components/team/ui'
import { ROUND_KINDS, TEAM_COLORS, makeTeam, uid } from '../../../../lib/quiz'

const btn = 'inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-[14px] font-medium transition-colors disabled:opacity-60'
const TABS = [
  { id: 'main', label: 'Основное', icon: Settings2 },
  { id: 'teams', label: 'Команды', icon: Users2 },
  { id: 'rounds', label: 'Раунды', icon: Layers },
  { id: 'questions', label: 'Вопросы', icon: HelpCircle }
]

export default function QuizEditorPage({ params }) {
  const { id } = use(params)
  const [title, setTitle] = useState('')
  const [s, setS] = useState(null)
  const [qs, setQs] = useState([])
  const [books, setBooks] = useState({})
  const [tab, setTab] = useState('main')
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const [hasGame, setHasGame] = useState(false)

  useEffect(() => {
    api(`/api/quiz/${id}`).then(d => {
      setTitle(d.quiz.title); setS(d.quiz.settings); setQs(d.quiz.questions); setBooks(d.books || {})
      setHasGame((d.quiz.state?.step || 0) > 0)
    }).catch(e => toast.error(e.message))
  }, [id])

  useEffect(() => {
    if (!dirty) return
    const warn = e => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const edit = fn => { setS(prev => { const next = structuredClone(prev); fn(next); return next }); setDirty(true) }
  const editQs = fn => { setQs(prev => { const next = structuredClone(prev); fn(next); return next }); setDirty(true) }
  const rememberBook = b => b?.id && setBooks(m => ({ ...m, [b.id]: { id: b.id, title: b.title, author: b.author, cover_url: b.cover_url } }))

  const save = async () => {
    setSaving(true)
    try {
      const r = await api(`/api/quiz/${id}`, { method: 'PUT', body: { title, settings: s, questions: qs } })
      setS(r.settings); setQs(r.questions); setDirty(false)
      toast.success('Квиз сохранён')
    } catch (e) { toast.error(e.message) } finally { setSaving(false) }
  }

  const resetGame = async () => {
    if (!window.confirm('Начать игру заново? Баллы команд обнулятся.')) return
    try { await api(`/api/quiz/${id}`, { method: 'PATCH', body: { reset: true } }); setHasGame(false); toast.success('Игра сброшена — можно начинать заново') } catch (e) { toast.error(e.message) }
  }

  if (!s) return <div className="h-[60vh] rounded-[22px] bg-[var(--color-bg-soft)] animate-pulse" />

  const totalQ = qs.length
  return (
    <div className="pb-16">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <Link href="/team/quiz" className="inline-flex items-center gap-1.5 text-[14px] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]">
          <ArrowLeft size={16} /> Все квизы
        </Link>
        <div className="flex flex-wrap gap-2">
          {hasGame && (
            <button onClick={resetGame} className={`${btn} text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]`}>
              <RotateCcw size={15} /> Начать заново
            </button>
          )}
          <Link href={`/quiz/${id}/play`} target="_blank"
            onClick={e => { if (dirty && !window.confirm('Есть несохранённые изменения — на экране будет старая версия. Всё равно открыть?')) e.preventDefault() }}
            className={`${btn} bg-[var(--color-bg-card)] border border-[var(--color-border)] text-[var(--color-text-primary)] hover:border-[var(--color-border-strong)]`}>
            <Play size={15} /> Экран ведущего
          </Link>
          <button onClick={save} disabled={saving || !dirty} className={`${btn} bg-[var(--color-brand)] text-white hover:opacity-90`}>
            {saving ? <Loader2 size={15} className="animate-spin" /> : dirty ? <Save size={15} /> : <Check size={15} />}
            {dirty ? 'Сохранить' : 'Сохранено'}
          </button>
        </div>
      </div>

      <input
        value={title}
        onChange={e => { setTitle(e.target.value); setDirty(true) }}
        aria-label="Название квиза"
        className="w-full bg-transparent text-[30px] sm:text-[36px] font-semibold tracking-tight text-[var(--color-text-primary)] outline-none border-b border-transparent focus:border-[var(--color-border)] pb-1"
      />
      <p className="text-[14px] text-[var(--color-text-secondary)] mt-1 mb-6">
        {s.teams.length} {plural(s.teams.length, 'команда', 'команды', 'команд')} по {s.players} · {s.rounds.length} {plural(s.rounds.length, 'раунд', 'раунда', 'раундов')} · {totalQ} {plural(totalQ, 'вопрос', 'вопроса', 'вопросов')}
      </p>

      <div role="tablist" className="flex gap-1 p-1 rounded-2xl bg-[var(--color-bg-soft)] w-fit mb-6 overflow-x-auto max-w-full">
        {TABS.map(t => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
            className={`relative inline-flex items-center gap-2 px-4 py-2 rounded-xl text-[14px] font-medium whitespace-nowrap transition-colors ${tab === t.id ? 'text-[var(--color-text-primary)]' : 'text-[var(--color-text-tertiary)] hover:text-[var(--color-text-secondary)]'}`}>
            {tab === t.id && <motion.span layoutId="quiz-tab" className="absolute inset-0 rounded-xl bg-[var(--color-bg-card)] shadow-sm" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
            <t.icon size={15} className="relative" /><span className="relative">{t.label}</span>
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }}>
          {tab === 'main' && <MainTab s={s} edit={edit} />}
          {tab === 'teams' && <TeamsTab s={s} edit={edit} />}
          {tab === 'rounds' && <RoundsTab s={s} edit={edit} qs={qs} editQs={editQs} />}
          {tab === 'questions' && <QuestionsTab s={s} qs={qs} editQs={editQs} books={books} rememberBook={rememberBook} />}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

function plural(n, one, few, many) {
  const m10 = n % 10, m100 = n % 100
  if (m10 === 1 && m100 !== 11) return one
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few
  return many
}

function Stepper({ value, min, max, onChange, label }) {
  return (
    <div className="inline-flex items-center gap-1 rounded-xl bg-[var(--color-bg-soft)] p-1" role="group" aria-label={label}>
      <button type="button" onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label="Меньше"
        className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-[var(--color-bg-card)] disabled:opacity-40"><Minus size={15} /></button>
      <span className="w-10 text-center text-[16px] font-semibold tabular-nums text-[var(--color-text-primary)]">{value}</span>
      <button type="button" onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label="Больше"
        className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-[var(--color-bg-card)] disabled:opacity-40"><Plus size={15} /></button>
    </div>
  )
}

/* ---------------- Основное ---------------- */
function MainTab({ s, edit }) {
  return (
    <Surface className="p-6 grid sm:grid-cols-2 gap-5">
      <Field label="Дата и время" hint="Например: 12 декабря, 15:00">
        <input className={inputCls} value={s.date} onChange={e => edit(x => { x.date = e.target.value })} />
      </Field>
      <Field label="Место">
        <input className={inputCls} value={s.place} onChange={e => edit(x => { x.place = e.target.value })} />
      </Field>
      <Field label="Приз победителям" className="sm:col-span-2" hint="Показывается на финальном экране">
        <input className={inputCls} value={s.prize} onChange={e => edit(x => { x.prize = e.target.value })} />
      </Field>
      <label className="sm:col-span-2 flex items-center gap-3 text-[14px] text-[var(--color-text-primary)] cursor-pointer select-none">
        <input type="checkbox" className="w-4 h-4 accent-[var(--color-brand)]" checked={s.sound !== false} onChange={e => edit(x => { x.sound = e.target.checked })} />
        Звуковой сигнал, когда заканчивается время
      </label>
    </Surface>
  )
}

/* ---------------- Команды ---------------- */
function TeamsTab({ s, edit }) {
  const setTeamCount = n => edit(x => {
    while (x.teams.length < n) {
      const t = makeTeam(x.teams.length, x.players, x.grades)
      let k = x.teams.length + 1
      while (x.teams.some(o => o.id === t.id)) t.id = `t${++k}`
      x.teams.push(t)
    }
    x.teams.length = n
  })
  const setPlayers = n => edit(x => {
    x.players = n
    while (x.grades.length < n) x.grades.push('')
    x.grades.length = n
    x.teams.forEach(t => {
      while (t.members.length < n) t.members.push({ grade: x.grades[t.members.length] || '', name: '' })
      t.members.length = n
    })
  })
  const setGrade = (k, v) => edit(x => { x.grades[k] = v; x.teams.forEach(t => { if (t.members[k]) t.members[k].grade = v }) })

  return (
    <div className="flex flex-col gap-5">
      <Surface className="p-6 flex flex-wrap gap-8">
        <div className="flex flex-col gap-2">
          <span className="text-[12px] font-medium text-[var(--color-text-secondary)]">Количество команд</span>
          <Stepper label="Количество команд" value={s.teams.length} min={2} max={6} onChange={setTeamCount} />
        </div>
        <div className="flex flex-col gap-2">
          <span className="text-[12px] font-medium text-[var(--color-text-secondary)]">Игроков в команде</span>
          <Stepper label="Игроков в команде" value={s.players} min={1} max={10} onChange={setPlayers} />
        </div>
        <div className="flex flex-col gap-2 min-w-[240px] flex-1">
          <span className="text-[12px] font-medium text-[var(--color-text-secondary)]">Из каких классов игроки (по порядку)</span>
          <div className="flex flex-wrap gap-2">
            {s.grades.map((g, k) => (
              <input key={k} value={g} onChange={e => setGrade(k, e.target.value)} aria-label={`Класс игрока ${k + 1}`}
                className={`${inputCls} !w-[64px] text-center`} placeholder="—" />
            ))}
          </div>
        </div>
      </Surface>

      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        {s.teams.map((t, i) => (
          <Surface key={t.id} className="p-5 flex flex-col gap-4 overflow-hidden relative">
            <span aria-hidden className="absolute inset-x-0 top-0 h-1.5" style={{ background: t.color }} />
            <Field label={`Команда ${i + 1}`}>
              <input className={inputCls} value={t.name} onChange={e => edit(x => { x.teams[i].name = e.target.value })} />
            </Field>
            <div className="flex gap-2" role="radiogroup" aria-label="Цвет команды">
              {TEAM_COLORS.map(c => (
                <button key={c} type="button" role="radio" aria-checked={t.color === c} aria-label={`Цвет ${c}`}
                  onClick={() => edit(x => { x.teams[i].color = c })}
                  className={`w-8 h-8 rounded-full transition-transform ${t.color === c ? 'scale-110 ring-2 ring-offset-2 ring-offset-[var(--color-bg-card)]' : 'hover:scale-105'}`}
                  style={{ background: c, '--tw-ring-color': c }} />
              ))}
            </div>
            <div className="flex flex-col gap-2">
              {t.members.map((m, k) => (
                <div key={k} className="flex items-center gap-2">
                  <span className="w-12 shrink-0 text-[12px] text-[var(--color-text-tertiary)] text-right">{m.grade ? `${m.grade} кл.` : `№${k + 1}`}</span>
                  <input className={inputCls} value={m.name} placeholder="Имя ученика" aria-label={`Игрок ${k + 1} команды ${t.name}`}
                    onChange={e => edit(x => { x.teams[i].members[k].name = e.target.value })} />
                </div>
              ))}
            </div>
          </Surface>
        ))}
      </div>
    </div>
  )
}

/* ---------------- Раунды ---------------- */
function RoundsTab({ s, edit, qs, editQs }) {
  const addRound = () => edit(x => {
    const kind = 'emoji'
    x.rounds.push({ id: uid('r'), kind, title: `Раунд ${x.rounds.length + 1}`, rules: '', time: 30, points: 1 })
  })
  const removeRound = i => {
    const r = s.rounds[i]
    const n = qs.filter(q => q.round === r.id).length
    if (n && !window.confirm(`Удалить раунд «${r.title}» вместе с ${n} вопросами?`)) return
    edit(x => { x.rounds.splice(i, 1) })
    editQs(list => { for (let k = list.length - 1; k >= 0; k--) if (list[k].round === r.id) list.splice(k, 1) })
  }
  const move = (i, d) => edit(x => { const j = i + d; if (j < 0 || j >= x.rounds.length) return; [x.rounds[i], x.rounds[j]] = [x.rounds[j], x.rounds[i]] })

  return (
    <div className="flex flex-col gap-4">
      {s.rounds.map((r, i) => (
        <Surface key={r.id} className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <span className="text-[13px] font-semibold text-[var(--color-brand)]">Раунд {i + 1} · {qs.filter(q => q.round === r.id).length} вопросов</span>
            <div className="flex gap-1">
              <IconBtn label="Выше" onClick={() => move(i, -1)} disabled={i === 0}><ChevronUp size={16} /></IconBtn>
              <IconBtn label="Ниже" onClick={() => move(i, 1)} disabled={i === s.rounds.length - 1}><ChevronDown size={16} /></IconBtn>
              <IconBtn label="Удалить раунд" onClick={() => removeRound(i)} disabled={s.rounds.length <= 1} danger><Trash2 size={16} /></IconBtn>
            </div>
          </div>
          <div className="grid sm:grid-cols-[1.4fr_1fr_110px_110px] gap-4">
            <Field label="Название">
              <input className={inputCls} value={r.title} onChange={e => edit(x => { x.rounds[i].title = e.target.value })} />
            </Field>
            <Field label="Тип" hint={ROUND_KINDS[r.kind]?.hint}>
              <select className={inputCls} value={r.kind} onChange={e => edit(x => { x.rounds[i].kind = e.target.value })}>
                {Object.entries(ROUND_KINDS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </select>
            </Field>
            <Field label="Время, сек">
              <input type="number" min={5} max={600} className={inputCls} value={r.time} onChange={e => edit(x => { x.rounds[i].time = Number(e.target.value) || 0 })} />
            </Field>
            <Field label={r.kind === 'clues' ? 'Макс. баллов' : 'Баллов'}>
              <input type="number" min={1} max={10} className={inputCls} value={r.points} onChange={e => edit(x => { x.rounds[i].points = Number(e.target.value) || 0 })} />
            </Field>
            <Field label="Правила раунда" className="sm:col-span-4" hint="Ведущий показывает их на заставке раунда">
              <textarea rows={2} className={`${inputCls} resize-y`} value={r.rules} onChange={e => edit(x => { x.rounds[i].rules = e.target.value })} />
            </Field>
          </div>
        </Surface>
      ))}
      {s.rounds.length < 6 && (
        <button onClick={addRound} className={`${btn} self-start bg-[var(--color-bg-soft)] text-[var(--color-text-primary)] hover:bg-[var(--color-bg-elevated)]`}>
          <Plus size={15} /> Добавить раунд
        </button>
      )}
    </div>
  )
}

function IconBtn({ label, onClick, disabled, danger, children }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-label={label} title={label}
      className={`w-9 h-9 rounded-lg flex items-center justify-center text-[var(--color-text-tertiary)] hover:bg-[var(--color-bg-soft)] disabled:opacity-30 ${danger ? 'hover:text-[var(--color-danger)]' : 'hover:text-[var(--color-text-primary)]'}`}>
      {children}
    </button>
  )
}

/* ---------------- Вопросы ---------------- */
function QuestionsTab({ s, qs, editQs, books, rememberBook }) {
  const [ri, setRi] = useState(0)
  const round = s.rounds[Math.min(ri, s.rounds.length - 1)]
  const list = qs.filter(q => q.round === round.id)
  const isClues = round.kind === 'clues'

  const add = () => editQs(all => {
    all.push(isClues
      ? { id: uid('q'), round: round.id, prompt: '', options: [], correct: 0, clues: ['', '', ''], answer: null }
      : { id: uid('q'), round: round.id, prompt: '', options: [null, null, null, null], correct: 0, clues: [], answer: null })
  })
  const patch = (qid, fn) => editQs(all => { const q = all.find(x => x.id === qid); if (q) fn(q) })
  const remove = qid => { if (window.confirm('Удалить вопрос?')) editQs(all => { const k = all.findIndex(x => x.id === qid); if (k >= 0) all.splice(k, 1) }) }
  const move = (qid, d) => editQs(all => {
    const idx = all.map((q, k) => (q.round === round.id ? k : -1)).filter(k => k >= 0)
    const pos = idx.findIndex(k => all[k].id === qid)
    const to = pos + d
    if (to < 0 || to >= idx.length) return
    const a = idx[pos], b = idx[to];
    [all[a], all[b]] = [all[b], all[a]]
  })

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap gap-2">
        {s.rounds.map((r, i) => (
          <button key={r.id} onClick={() => setRi(i)}
            className={`px-4 py-2 rounded-full text-[14px] font-medium transition-colors ${i === ri ? 'bg-[var(--color-brand)] text-white' : 'bg-[var(--color-bg-soft)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'}`}>
            {i + 1}. {r.title} <span className="opacity-70">· {qs.filter(q => q.round === r.id).length}</span>
          </button>
        ))}
      </div>
      <p className="text-[13px] text-[var(--color-text-secondary)] -mt-1">{ROUND_KINDS[round.kind]?.hint} · {round.time} сек · {round.points} {plural(round.points, 'балл', 'балла', 'баллов')}{isClues ? ' за первую подсказку' : ''}</p>

      {list.length === 0 && (
        <Surface className="p-8 text-center text-[14px] text-[var(--color-text-secondary)]">В этом раунде пока нет вопросов. Добавьте первый.</Surface>
      )}

      {list.map((q, n) => (
        <Surface key={q.id} className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <span className="text-[13px] font-semibold text-[var(--color-text-tertiary)]">Вопрос {n + 1}</span>
            <div className="flex gap-1">
              <IconBtn label="Выше" onClick={() => move(q.id, -1)} disabled={n === 0}><ChevronUp size={16} /></IconBtn>
              <IconBtn label="Ниже" onClick={() => move(q.id, 1)} disabled={n === list.length - 1}><ChevronDown size={16} /></IconBtn>
              <IconBtn label="Удалить вопрос" onClick={() => remove(q.id)} danger><Trash2 size={16} /></IconBtn>
            </div>
          </div>

          {isClues ? (
            <div className="flex flex-col gap-3">
              {(q.clues.length ? q.clues : ['', '', '']).map((c, k) => (
                <Field key={k} label={`Подсказка ${k + 1} · ${Math.max(1, round.points - k)} ${plural(Math.max(1, round.points - k), 'балл', 'балла', 'баллов')}`}>
                  <textarea rows={2} className={`${inputCls} resize-y`} value={c}
                    placeholder={k === 0 ? 'Самая сложная — почти без зацепок' : k === 2 ? 'Самая лёгкая' : ''}
                    onChange={e => patch(q.id, x => { if (!x.clues.length) x.clues = ['', '', '']; x.clues[k] = e.target.value })} />
                </Field>
              ))}
              <div className="flex gap-2">
                {q.clues.length < 5 && <button type="button" onClick={() => patch(q.id, x => { x.clues.push('') })} className="text-[13px] font-medium text-[var(--color-brand)] hover:underline">+ подсказка</button>}
                {q.clues.length > 1 && <button type="button" onClick={() => patch(q.id, x => { x.clues.pop() })} className="text-[13px] font-medium text-[var(--color-text-tertiary)] hover:underline">− убрать последнюю</button>}
              </div>
              <span className="text-[12px] font-medium text-[var(--color-text-secondary)] mt-1">Ответ — книга из каталога</span>
              <BookPicker value={q.answer} books={books} rememberBook={rememberBook} onChange={b => patch(q.id, x => { x.answer = b })} />
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <Field label={round.kind === 'emoji' ? 'Эмодзи' : 'Описание сюжета'} hint={round.kind === 'emoji' ? 'Через пробел, 3–6 эмодзи' : 'Без имён героев и названия'}>
                {round.kind === 'emoji'
                  ? <input className={`${inputCls} text-[22px]`} value={q.prompt} onChange={e => patch(q.id, x => { x.prompt = e.target.value })} />
                  : <textarea rows={3} className={`${inputCls} resize-y`} value={q.prompt} onChange={e => patch(q.id, x => { x.prompt = e.target.value })} />}
              </Field>
              <div>
                <span className="block text-[12px] font-medium text-[var(--color-text-secondary)] mb-2">Варианты — отметьте правильный</span>
                <div className="grid sm:grid-cols-2 gap-3">
                  {[0, 1, 2, 3].map(k => (
                    <div key={k} className={`flex items-start gap-2 p-2 rounded-2xl border transition-colors ${q.correct === k ? 'border-[var(--color-success)] bg-[var(--color-success)]/5' : 'border-[var(--color-border)]'}`}>
                      <button type="button" onClick={() => patch(q.id, x => { x.correct = k })} aria-label={`Вариант ${k + 1} правильный`} aria-pressed={q.correct === k}
                        className={`mt-2 w-6 h-6 shrink-0 rounded-full border-2 flex items-center justify-center ${q.correct === k ? 'bg-[var(--color-success)] border-[var(--color-success)] text-white' : 'border-[var(--color-border-strong)]'}`}>
                        {q.correct === k && <Check size={13} />}
                      </button>
                      <div className="flex-1 min-w-0">
                        <BookPicker value={q.options[k]} books={books} rememberBook={rememberBook}
                          onChange={b => patch(q.id, x => { while (x.options.length < 4) x.options.push(null); x.options[k] = b })} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </Surface>
      ))}

      <button onClick={add} className={`${btn} self-start bg-[var(--color-bg-soft)] text-[var(--color-text-primary)] hover:bg-[var(--color-bg-elevated)]`}>
        <Plus size={15} /> Добавить вопрос
      </button>
    </div>
  )
}

/** Выбор книги из каталога: поиск по названию или автору. */
function BookPicker({ value, books, rememberBook, onChange }) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [res, setRes] = useState([])
  const [loading, setLoading] = useState(false)
  const timer = useRef(null)

  useEffect(() => {
    if (!open) return
    clearTimeout(timer.current)
    if (q.trim().length < 2) { setRes([]); return }
    timer.current = setTimeout(async () => {
      setLoading(true)
      try {
        const d = await api(`/api/books?q=${encodeURIComponent(q.trim())}&limit=8`)
        setRes((Array.isArray(d) ? d : d.books || []).filter(b => !b.owner_id))
      } catch { setRes([]) } finally { setLoading(false) }
    }, 250)
    return () => clearTimeout(timer.current)
  }, [q, open])

  const cover = value?.book_id ? books[value.book_id]?.cover_url : null

  if (!open) {
    return value ? (
      <button type="button" onClick={() => setOpen(true)} className="w-full flex items-center gap-3 p-1.5 rounded-xl text-left hover:bg-[var(--color-bg-soft)] transition-colors">
        {cover ? <img src={cover} alt="" className="w-9 h-12 object-cover rounded-[3px] shrink-0" /> : <span className="w-9 h-12 rounded-[3px] bg-[var(--color-bg-soft)] shrink-0" />}
        <span className="min-w-0">
          <span className="block text-[14px] font-medium text-[var(--color-text-primary)] truncate">{value.title}</span>
          {value.author && <span className="block text-[12px] text-[var(--color-text-tertiary)] truncate">{value.author}</span>}
        </span>
      </button>
    ) : (
      <button type="button" onClick={() => setOpen(true)} className="w-full flex items-center gap-2 px-3.5 py-3 rounded-xl border border-dashed border-[var(--color-border-strong)] text-[14px] text-[var(--color-text-tertiary)] hover:text-[var(--color-text-primary)]">
        <Search size={15} /> Выбрать книгу
      </button>
    )
  }

  return (
    <div className="relative">
      <div className="flex items-center gap-2">
        <input autoFocus className={inputCls} value={q} onChange={e => setQ(e.target.value)} placeholder="Название или автор"
          onKeyDown={e => { if (e.key === 'Escape') setOpen(false) }} />
        <IconBtn label="Закрыть поиск" onClick={() => setOpen(false)}><X size={16} /></IconBtn>
      </div>
      {(loading || res.length > 0) && (
        <ul className="absolute z-20 left-0 right-0 mt-2 max-h-[300px] overflow-auto rounded-2xl bg-[var(--color-bg-elevated)] border border-[var(--color-border)] shadow-xl p-1.5">
          {loading && <li className="px-3 py-2 text-[13px] text-[var(--color-text-tertiary)]">Ищем…</li>}
          {res.map(b => (
            <li key={b.id}>
              <button type="button" onClick={() => { rememberBook(b); onChange({ book_id: b.id, title: b.title, author: b.author || '' }); setOpen(false); setQ('') }}
                className="w-full flex items-center gap-3 p-2 rounded-xl text-left hover:bg-[var(--color-bg-soft)]">
                {b.cover_url ? <img src={b.cover_url} alt="" className="w-8 h-11 object-cover rounded-[3px] shrink-0" /> : <span className="w-8 h-11 rounded-[3px] bg-[var(--color-bg-soft)] shrink-0" />}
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
  )
}
