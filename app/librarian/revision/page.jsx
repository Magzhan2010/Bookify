'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { ClipboardCheck, Search, Check, Undo2, RotateCcw, BookCheck, Loader2, Flag, PackageCheck } from 'lucide-react'
import { parseJwt } from '../../../lib/jwt'
import { useArea } from '../../../lib/useArea'

/**
 * Ревизия: все книги, что были на руках, сдают в библиотеку (даже недочитанные).
 * 1) «Сдача» — отмечаем, кто что принёс; видно, кто ещё не сдал.
 * 2) «Пересчёт фонда» — сколько экземпляров должно стоять на полке и сколько насчитали.
 * 3) «Возврат ученикам» — после проверки отдаём книги обратно, срок сдвигается на дни ревизии.
 */
const auth = () => ({ Authorization: `Bearer ${localStorage.getItem('token')}` })
const plural = (n, a, b, c) => { const x = n % 100, y = n % 10; return x > 10 && x < 20 ? c : y === 1 ? a : y >= 2 && y <= 4 ? b : c }
const books = n => `${n} ${plural(n, 'книга', 'книги', 'книг')}`
const dateRu = d => new Date(d).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })

async function post(url, body) {
  const r = await fetch(url, { method: 'POST', headers: { ...auth(), 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  const d = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(d.error || 'Ошибка')
  return d
}

export default function RevisionPage() {
  const { team } = useArea()
  const [data, setData] = useState(null)
  const [tab, setTab] = useState('in')
  const [isLib, setIsLib] = useState(false)

  const load = useCallback(() =>
    fetch('/api/librarian/revision', { headers: auth() }).then(r => r.json()).then(setData).catch(() => setData({ revision: null, history: [] })), [])
  useEffect(() => { load(); setIsLib(parseJwt(localStorage.getItem('token') || '')?.role === 'librarian') }, [load])

  if (!data) return <div className="flex justify-center py-24"><Loader2 className="w-7 h-7 animate-spin text-[var(--color-brand)]" /></div>
  if (!data.revision) return <Start history={data.history} canStart={isLib && !team} onStarted={load} />

  const { revision, stats } = data
  const handed = stats.in + stats.given_back + stats.closed
  const pct = stats.total ? Math.round((handed / stats.total) * 100) : 100

  return (
    <div className="max-w-[1100px] mx-auto">
      <header className="flex flex-wrap items-start justify-between gap-4 mb-5">
        <div>
          <h1 className="text-[26px] sm:text-[30px] font-bold text-[var(--color-text-primary)] flex items-center gap-2.5"><ClipboardCheck size={26} className="text-[var(--color-brand)]" /> {revision.title}</h1>
          <p className="mt-1 text-[14px] text-[var(--color-text-secondary)]">Идёт с {dateRu(revision.started_at)}. Выдачи не закрываются: монеты, отзывы и сроки сохраняются, напоминания о просрочке по сданным книгам не приходят.</p>
        </div>
        {isLib && !team && <Finish stats={stats} onDone={load} />}
      </header>

      <section className="rounded-2xl bg-[var(--color-bg-card)] border border-[var(--color-border)] p-5 mb-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2.5">
          <span className="text-[15px] text-[var(--color-text-primary)]"><b className="text-[22px]">{handed}</b> из {books(stats.total)} пришли в библиотеку</span>
          <span className="text-[14px] font-semibold text-[var(--color-brand)]">{pct}%</span>
        </div>
        <div className="h-2.5 rounded-full bg-[var(--color-bg-soft)] overflow-hidden"><div className="h-full rounded-full bg-[var(--color-brand)] transition-[width] duration-500" style={{ width: `${pct}%` }} /></div>
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-[var(--color-text-secondary)]">
          <span>Ещё у учеников: <b className="text-[var(--color-danger)]">{stats.out}</b></span>
          <span>Лежат в библиотеке: <b className="text-[var(--color-text-primary)]">{stats.in}</b></span>
          <span>Возвращены ученикам: <b className="text-[var(--color-text-primary)]">{stats.given_back}</b></span>
          <span>Сданы насовсем: <b className="text-[var(--color-text-primary)]">{stats.closed}</b></span>
        </div>
      </section>

      <div className="flex flex-wrap gap-1 p-1 mb-5 rounded-xl bg-[var(--color-bg-soft)] w-fit max-w-full overflow-x-auto" role="tablist">
        {[['in', 'Сдача книг'], ['count', 'Пересчёт фонда'], ['back', `Возврат ученикам${stats.in ? ` (${stats.in})` : ''}`]].map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={`px-4 py-2 rounded-lg text-[14px] font-medium whitespace-nowrap transition-colors ${tab === k ? 'bg-[var(--color-bg-card)] text-[var(--color-text-primary)] shadow-sm' : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'}`}>{l}</button>
        ))}
      </div>

      {tab === 'in' && <CheckIn items={data.items} me={data.me} isLib={isLib} onChange={load} />}
      {tab === 'count' && <Count />}
      {tab === 'back' && <GiveBack items={data.items} me={data.me} isLib={isLib} onChange={load} />}
    </div>
  )
}

function Start({ history, canStart, onStarted }) {
  const [title, setTitle] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const start = async () => {
    setBusy(true)
    try {
      const d = await post('/api/librarian/revision', { action: 'start', title })
      toast.success(`Ревизия началась: ${books(d.total)} на руках. Ученики получили уведомление`)
      onStarted()
    } catch (e) { toast.error(e.message) } finally { setBusy(false) }
  }
  return (
    <div className="max-w-[760px] mx-auto">
      <h1 className="text-[26px] sm:text-[30px] font-bold text-[var(--color-text-primary)] flex items-center gap-2.5"><ClipboardCheck size={26} className="text-[var(--color-brand)]" /> Ревизия</h1>
      <p className="mt-2 text-[15px] leading-relaxed text-[var(--color-text-secondary)]">
        Во время ревизии ученики сдают в библиотеку все книги, что у них на руках, даже недочитанные. Здесь видно, кто что принёс и кто ещё не сдал. Можно пересчитать фонд и сравнить с тем, что должно стоять на полках. В конце книги возвращаются ученикам, а срок сдвигается на дни ревизии.
      </p>
      {canStart ? (
        <div className="mt-6 rounded-2xl bg-[var(--color-bg-card)] border border-[var(--color-border)] p-5 flex flex-col gap-3">
          <label htmlFor="rev-title" className="text-[14px] font-medium text-[var(--color-text-primary)]">Название</label>
          <input id="rev-title" value={title} onChange={e => setTitle(e.target.value)} maxLength={80} placeholder="Например: Ревизия декабрь 2026"
            className="bg-[var(--color-bg-soft)] px-4 py-3 rounded-xl text-[15px] text-[var(--color-text-primary)] outline-none border border-transparent focus:border-[var(--color-brand)]/40" />
          {!confirm ? (
            <button onClick={() => setConfirm(true)} className="self-start px-5 py-3 rounded-xl bg-[var(--color-brand)] text-white text-[15px] font-medium hover:bg-[var(--color-brand-hover)]">Начать ревизию</button>
          ) : (
            <div className="flex flex-wrap items-center gap-2 text-[14px] text-[var(--color-text-primary)]">
              Всем ученикам с книгами придёт уведомление «сдай все книги». Начать?
              <button onClick={start} disabled={busy} className="px-4 py-2 rounded-lg bg-[var(--color-brand)] text-white font-medium disabled:opacity-60">{busy ? 'Начинаю…' : 'Да, начать'}</button>
              <button onClick={() => setConfirm(false)} className="px-4 py-2 rounded-lg bg-[var(--color-bg-soft)]">Отмена</button>
            </div>
          )}
        </div>
      ) : (
        <p className="mt-6 text-[14px] text-[var(--color-text-tertiary)]">Сейчас ревизии нет. Начать её может библиотекарь.</p>
      )}
      {history?.length > 0 && (
        <section className="mt-8">
          <h2 className="text-[17px] font-semibold text-[var(--color-text-primary)] mb-2">Прошлые ревизии</h2>
          <ul className="rounded-2xl bg-[var(--color-bg-card)] border border-[var(--color-border)] divide-y divide-[var(--color-border)]">
            {history.map(h => (
              <li key={h.id} className="px-5 py-3 flex flex-wrap justify-between gap-2 text-[14px]">
                <span className="font-medium text-[var(--color-text-primary)]">{h.title}</span>
                <span className="text-[var(--color-text-secondary)]">{dateRu(h.started_at)} — {h.finished_at ? dateRu(h.finished_at) : '…'}. {books(h.total)}{h.never_in > 0 && <span className="text-[var(--color-danger)]">, не сдали {h.never_in}</span>}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

function Finish({ stats, onDone }) {
  const [ask, setAsk] = useState(false)
  const [busy, setBusy] = useState(false)
  const finish = async () => {
    setBusy(true)
    try {
      const d = await post('/api/librarian/revision', { action: 'finish', giveBackAll: true })
      toast.success(d.given_back ? `Ревизия завершена. Ученикам вернули ${books(d.given_back)}` : 'Ревизия завершена')
      onDone()
    } catch (e) { toast.error(e.message) } finally { setBusy(false); setAsk(false) }
  }
  if (!ask) return <button onClick={() => setAsk(true)} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[var(--color-border-strong)] text-[14px] font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-bg-soft)]"><Flag size={15} /> Завершить ревизию</button>
  return (
    <div className="rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border)] p-3 max-w-[360px] text-[13px] text-[var(--color-text-primary)]">
      {stats.in > 0 ? `${books(stats.in)} ещё лежат в библиотеке — их вернут ученикам, срок сдвинется.` : 'Все сданные книги уже вернули.'}
      {stats.out > 0 && ` ${stats.out} так и не сдали — они останутся в отчёте.`}
      <div className="flex gap-2 mt-2">
        <button onClick={finish} disabled={busy} className="px-3 py-1.5 rounded-lg bg-[var(--color-brand)] text-white font-medium disabled:opacity-60">{busy ? 'Завершаю…' : 'Завершить'}</button>
        <button onClick={() => setAsk(false)} className="px-3 py-1.5 rounded-lg bg-[var(--color-bg-soft)]">Отмена</button>
      </div>
    </div>
  )
}

/** Группировка по ученику с поиском и фильтром класса. */
function useGroups(items, statuses) {
  const [q, setQ] = useState('')
  const [cls, setCls] = useState('')
  const [show, setShow] = useState('all')
  const classes = useMemo(() => {
    const m = new Map()
    for (const i of items) {
      const c = m.get(i.class_name) || { name: i.class_name, total: 0, done: 0 }
      c.total++; if (i.status !== 'out') c.done++
      m.set(i.class_name, c)
    }
    return [...m.values()].sort((a, b) => (parseInt(a.name) || 99) - (parseInt(b.name) || 99) || a.name.localeCompare(b.name))
  }, [items])
  const groups = useMemo(() => {
    const s = q.trim().toLowerCase()
    const m = new Map()
    for (const i of items) {
      if (!statuses.includes(i.status)) continue
      if (cls && i.class_name !== cls) continue
      if (s && !`${i.student} ${i.title} ${i.class_name}`.toLowerCase().includes(s)) continue
      const g = m.get(i.user_id) || { user_id: i.user_id, student: i.student, class_name: i.class_name, items: [] }
      g.items.push(i); m.set(i.user_id, g)
    }
    let list = [...m.values()]
    if (show === 'out') list = list.filter(g => g.items.some(i => i.status === 'out'))
    if (show === 'done') list = list.filter(g => g.items.every(i => i.status !== 'out'))
    return list
  }, [items, statuses, q, cls, show])
  return { q, setQ, cls, setCls, show, setShow, classes, groups }
}

function Filters({ g, withShow }) {
  return (
    <div className="flex flex-col gap-3 mb-4">
      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[220px]">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--color-text-tertiary)]" />
          <input value={g.q} onChange={e => g.setQ(e.target.value)} placeholder="Ученик, класс или книга" aria-label="Поиск"
            className="w-full bg-[var(--color-bg-card)] border border-[var(--color-border)] pl-10 pr-4 py-2.5 rounded-xl text-[15px] text-[var(--color-text-primary)] outline-none focus:border-[var(--color-brand)]/40" />
        </div>
        {withShow && (
          <select value={g.show} onChange={e => g.setShow(e.target.value)} aria-label="Показать"
            className="bg-[var(--color-bg-card)] border border-[var(--color-border)] px-3 py-2.5 rounded-xl text-[14px] text-[var(--color-text-primary)]">
            <option value="all">Все ученики</option>
            <option value="out">Ещё не сдали</option>
            <option value="done">Сдали всё</option>
          </select>
        )}
      </div>
      <div className="flex flex-wrap gap-1.5">
        <button onClick={() => g.setCls('')} className={`px-3 py-1.5 rounded-full text-[13px] font-medium ${!g.cls ? 'bg-[var(--color-brand)] text-white' : 'bg-[var(--color-bg-soft)] text-[var(--color-text-secondary)]'}`}>Все классы</button>
        {g.classes.map(c => (
          <button key={c.name} onClick={() => g.setCls(c.name === g.cls ? '' : c.name)}
            className={`px-3 py-1.5 rounded-full text-[13px] font-medium tabular-nums ${g.cls === c.name ? 'bg-[var(--color-brand)] text-white' : c.done === c.total ? 'bg-[var(--color-success)]/12 text-[var(--color-success)]' : 'bg-[var(--color-bg-soft)] text-[var(--color-text-secondary)]'}`}>
            {c.name} · {c.done}/{c.total}
          </button>
        ))}
      </div>
    </div>
  )
}

function CheckIn({ items, me, isLib, onChange }) {
  const g = useGroups(items, ['out', 'in', 'given_back', 'closed'])
  const [busy, setBusy] = useState(null)
  const act = async (ids, action, key) => {
    setBusy(key)
    try {
      const d = await post('/api/librarian/revision/items', { ids, action })
      if (d.skipped_own) toast.error('Свои книги отметит другой участник команды или библиотекарь')
      await onChange()
    } catch (e) { toast.error(e.message) } finally { setBusy(null) }
  }
  if (!items.length) return <Empty text="Когда ревизия началась, книг на руках не было." />
  return (
    <>
      <Filters g={g} withShow />
      {g.groups.length === 0 ? <Empty text="Никого не нашли." /> : (
        <div className="flex flex-col gap-3">
          {g.groups.map(gr => {
            const out = gr.items.filter(i => i.status === 'out')
            const mine = !isLib && Number(gr.user_id) === Number(me)
            return (
              <section key={gr.user_id} className="rounded-2xl bg-[var(--color-bg-card)] border border-[var(--color-border)] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div className="min-w-0">
                    <span className="text-[15px] font-semibold text-[var(--color-text-primary)]">{gr.student}</span>
                    <span className="ml-2 text-[13px] text-[var(--color-text-tertiary)]">{gr.class_name}</span>
                  </div>
                  {out.length > 1 && !mine && (
                    <button onClick={() => act(out.map(i => i.id), 'in', `all-${gr.user_id}`)} disabled={busy === `all-${gr.user_id}`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--color-brand)] text-white text-[13px] font-medium disabled:opacity-60">
                      <PackageCheck size={15} /> Сдал все ({out.length})
                    </button>
                  )}
                  {out.length === 0 && <span className="text-[13px] font-medium text-[var(--color-success)] flex items-center gap-1"><Check size={15} /> Всё сдано</span>}
                </div>
                <ul className="divide-y divide-[var(--color-border)]">
                  {gr.items.map(i => (
                    <li key={i.id} className="flex items-center gap-3 py-2.5">
                      {i.cover_url
                        // eslint-disable-next-line @next/next/no-img-element
                        ? <img src={i.cover_url} alt="" className="w-8 h-11 object-cover rounded-[2px_3px_3px_2px] shrink-0" />
                        : <span className="w-8 h-11 rounded-[2px_3px_3px_2px] bg-[var(--color-bg-soft)] shrink-0" />}
                      <span className="flex-1 min-w-0 text-[14px] text-[var(--color-text-primary)] truncate">{i.title}</span>
                      {i.status === 'out' && (mine
                        ? <span className="text-[12px] text-[var(--color-text-tertiary)]">отметит другой участник</span>
                        : <button onClick={() => act([i.id], 'in', i.id)} disabled={busy === i.id}
                            className="shrink-0 px-3 py-1.5 rounded-lg border border-[var(--color-border-strong)] text-[13px] font-medium text-[var(--color-text-primary)] hover:border-[var(--color-brand)] hover:text-[var(--color-brand)] disabled:opacity-60">Сдана</button>)}
                      {i.status === 'in' && (
                        <span className="shrink-0 flex items-center gap-2">
                          <span className="text-[13px] font-medium text-[var(--color-success)] flex items-center gap-1"><Check size={14} /> сдана</span>
                          {!mine && <button onClick={() => act([i.id], 'out', i.id)} disabled={busy === i.id} aria-label="Отменить отметку" title="Отменить отметку"
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--color-text-tertiary)] hover:bg-[var(--color-bg-soft)]"><Undo2 size={14} /></button>}
                        </span>
                      )}
                      {i.status === 'given_back' && <span className="shrink-0 text-[13px] text-[var(--color-text-secondary)]">снова у ученика</span>}
                      {i.status === 'closed' && <span className="shrink-0 text-[13px] text-[var(--color-text-secondary)]">сдана насовсем</span>}
                    </li>
                  ))}
                </ul>
              </section>
            )
          })}
        </div>
      )}
    </>
  )
}

function GiveBack({ items, me, isLib, onChange }) {
  const g = useGroups(items, ['in'])
  const [busy, setBusy] = useState(null)
  const give = async (ids, key) => {
    setBusy(key)
    try {
      const d = await post('/api/librarian/revision/items', { ids, action: 'give_back' })
      if (d.skipped_own) toast.error('Свою книгу вернёт другой участник команды или библиотекарь')
      if (d.done) toast.success(`Вернули ${books(d.done)}`)
      await onChange()
    } catch (e) { toast.error(e.message) } finally { setBusy(null) }
  }
  const finishedReading = async (i) => {
    setBusy(`r${i.id}`)
    try {
      await post('/api/librarian/return', { borrowId: i.borrow_id })
      toast.success('Возврат принят: книга осталась в библиотеке, ученик может писать отзыв')
      await onChange()
    } catch (e) { toast.error(e.message) } finally { setBusy(null) }
  }
  const all = g.groups.flatMap(gr => gr.items).filter(i => isLib || Number(i.user_id) !== Number(me))
  if (!items.some(i => i.status === 'in')) return <Empty text="Сданных книг сейчас нет: все уже вернули ученикам или ещё не принесли." />
  return (
    <>
      <p className="mb-3 text-[14px] text-[var(--color-text-secondary)]">«Вернуть» — книга снова у ученика, срок сдвигается на дни ревизии. «Дочитал» — ученик больше её не берёт: обычный возврат, дальше отзыв и монеты.</p>
      <Filters g={g} />
      {all.length > 1 && (
        <button onClick={() => give(all.map(i => i.id), 'all')} disabled={busy === 'all'}
          className="mb-4 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--color-brand)] text-white text-[14px] font-medium disabled:opacity-60">
          <RotateCcw size={15} /> Вернуть все показанные ({all.length})
        </button>
      )}
      <div className="flex flex-col gap-3">
        {g.groups.map(gr => {
          const mine = !isLib && Number(gr.user_id) === Number(me)
          return (
            <section key={gr.user_id} className="rounded-2xl bg-[var(--color-bg-card)] border border-[var(--color-border)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <span><span className="text-[15px] font-semibold text-[var(--color-text-primary)]">{gr.student}</span><span className="ml-2 text-[13px] text-[var(--color-text-tertiary)]">{gr.class_name}</span></span>
                {gr.items.length > 1 && !mine && (
                  <button onClick={() => give(gr.items.map(i => i.id), `u${gr.user_id}`)} disabled={busy === `u${gr.user_id}`}
                    className="px-3.5 py-2 rounded-lg bg-[var(--color-bg-soft)] text-[13px] font-medium text-[var(--color-text-primary)] disabled:opacity-60">Вернуть все ({gr.items.length})</button>
                )}
              </div>
              <ul className="divide-y divide-[var(--color-border)]">
                {gr.items.map(i => (
                  <li key={i.id} className="flex flex-wrap items-center gap-3 py-2.5">
                    <span className="flex-1 min-w-[160px] text-[14px] text-[var(--color-text-primary)] truncate">{i.title}</span>
                    {mine ? <span className="text-[12px] text-[var(--color-text-tertiary)]">вернёт другой участник</span> : (
                      <span className="flex gap-2 shrink-0">
                        <button onClick={() => give([i.id], i.id)} disabled={busy === i.id}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--color-brand)] text-white text-[13px] font-medium disabled:opacity-60"><RotateCcw size={13} /> Вернуть</button>
                        <button onClick={() => finishedReading(i)} disabled={busy === `r${i.id}`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--color-border-strong)] text-[13px] font-medium text-[var(--color-text-primary)] disabled:opacity-60"><BookCheck size={13} /> Дочитал</button>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )
        })}
      </div>
    </>
  )
}

function Count() {
  const [list, setList] = useState(null)
  const [q, setQ] = useState('')
  const [show, setShow] = useState('all')
  useEffect(() => {
    fetch('/api/librarian/revision/count', { headers: auth() }).then(r => r.json()).then(d => setList(d.books || [])).catch(() => setList([]))
  }, [])
  const save = async (b, value) => {
    const v = value === '' ? null : Number(value)
    if (v === b.counted || (v !== null && (!Number.isInteger(v) || v < 0))) return
    try {
      const d = await post('/api/librarian/revision/count', { bookId: b.id, counted: v })
      setList(l => l.map(x => x.id === b.id ? { ...x, counted: d.counted } : x))
    } catch (e) { toast.error(e.message) }
  }
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase()
    return (list || []).filter(b => {
      if (s && !`${b.title} ${b.author || ''}`.toLowerCase().includes(s)) return false
      if (show === 'todo') return b.counted == null
      if (show === 'diff') return b.counted != null && b.counted !== b.expected
      return true
    })
  }, [list, q, show])
  if (!list) return <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-[var(--color-brand)]" /></div>
  const done = list.filter(b => b.counted != null).length
  const diff = list.filter(b => b.counted != null && b.counted !== b.expected)
  const missing = diff.reduce((s, b) => s + Math.max(0, b.expected - b.counted), 0)
  return (
    <>
      <p className="mb-3 text-[14px] text-[var(--color-text-secondary)]">
        Пересчитайте экземпляры на полках и впишите число. «Должно быть» — все экземпляры минус те, что ещё у учеников. Посчитано {done} из {list.length}.
        {diff.length > 0 && <> Расхождения у {diff.length}, не хватает <b className="text-[var(--color-danger)]">{missing}</b> экз.</>}
      </p>
      <div className="flex flex-wrap gap-2 mb-4">
        <div className="relative flex-1 min-w-[220px]">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--color-text-tertiary)]" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Название или автор" aria-label="Поиск книги"
            className="w-full bg-[var(--color-bg-card)] border border-[var(--color-border)] pl-10 pr-4 py-2.5 rounded-xl text-[15px] text-[var(--color-text-primary)] outline-none focus:border-[var(--color-brand)]/40" />
        </div>
        <select value={show} onChange={e => setShow(e.target.value)} aria-label="Показать"
          className="bg-[var(--color-bg-card)] border border-[var(--color-border)] px-3 py-2.5 rounded-xl text-[14px] text-[var(--color-text-primary)]">
          <option value="all">Все книги</option>
          <option value="todo">Ещё не посчитаны</option>
          <option value="diff">С расхождением</option>
        </select>
      </div>
      <div className="rounded-2xl bg-[var(--color-bg-card)] border border-[var(--color-border)] overflow-x-auto">
        <table className="w-full min-w-[640px] text-[14px]">
          <thead>
            <tr className="text-left text-[12px] text-[var(--color-text-tertiary)] border-b border-[var(--color-border)]">
              <th className="px-4 py-2.5 font-medium">Книга</th>
              <th className="px-3 py-2.5 font-medium text-right">Всего</th>
              <th className="px-3 py-2.5 font-medium text-right">У учеников</th>
              <th className="px-3 py-2.5 font-medium text-right">Должно быть</th>
              <th className="px-3 py-2.5 font-medium text-right">Насчитали</th>
              <th className="px-4 py-2.5 font-medium text-right">Разница</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, 400).map(b => {
              const d = b.counted == null ? null : b.counted - b.expected
              return (
                <tr key={b.id} className="border-b border-[var(--color-border)] last:border-0">
                  <td className="px-4 py-2"><div className="font-medium text-[var(--color-text-primary)] line-clamp-1">{b.title}</div><div className="text-[12px] text-[var(--color-text-tertiary)] line-clamp-1">{b.author}</div></td>
                  <td className="px-3 py-2 text-right tabular-nums">{b.total_copies}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{b.away}</td>
                  <td className="px-3 py-2 text-right tabular-nums font-semibold">{b.expected}</td>
                  <td className="px-3 py-2 text-right">
                    <input type="number" min="0" inputMode="numeric" defaultValue={b.counted ?? ''} aria-label={`Насчитали: ${b.title}`}
                      onBlur={e => save(b, e.target.value)} onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()}
                      className="w-20 text-right bg-[var(--color-bg-soft)] px-2 py-1.5 rounded-lg outline-none border border-transparent focus:border-[var(--color-brand)]/40 tabular-nums" />
                  </td>
                  <td className={`px-4 py-2 text-right tabular-nums font-semibold ${d == null ? 'text-[var(--color-text-tertiary)]' : d === 0 ? 'text-[var(--color-success)]' : 'text-[var(--color-danger)]'}`}>
                    {d == null ? '—' : d === 0 ? 'сходится' : d > 0 ? `+${d}` : d}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {rows.length > 400 && <p className="mt-2 text-[13px] text-[var(--color-text-tertiary)]">Показаны первые 400 — уточните поиск.</p>}
    </>
  )
}

function Empty({ text }) {
  return <div className="rounded-2xl border border-dashed border-[var(--color-border-strong)] p-10 text-center text-[15px] text-[var(--color-text-secondary)]">{text}</div>
}
