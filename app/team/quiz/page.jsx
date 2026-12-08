'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import { toast } from 'sonner'
import { Sparkles, Plus, Play, Settings2, Trash2, Users2, Layers, HelpCircle } from 'lucide-react'
import { PageHeader, Surface, api } from '../../../components/team/ui'

const btn = 'inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-[14px] font-medium transition-colors'

export default function QuizListPage() {
  const router = useRouter()
  const [list, setList] = useState(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    try { setList((await api('/api/quiz')).quizzes) } catch (e) { toast.error(e.message); setList([]) }
  }, [])
  useEffect(() => { load() }, [load])

  const create = async template => {
    setBusy(true)
    try {
      const { id } = await api('/api/quiz', { method: 'POST', body: { template, title: template === 'blank' ? 'Новый квиз' : 'Quiz Books' } })
      router.push(`/team/quiz/${id}`)
    } catch (e) { toast.error(e.message); setBusy(false) }
  }

  const remove = async q => {
    if (!window.confirm(`Удалить квиз «${q.title}»? Вопросы и результаты пропадут.`)) return
    try { await api(`/api/quiz/${q.id}`, { method: 'DELETE' }); toast.success('Квиз удалён'); load() } catch (e) { toast.error(e.message) }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Мероприятия"
        title="Quiz Books"
        subtitle="Игра по книгам нашей библиотеки: команды, раунды, таймер и экран для проектора. Ученики играют без телефонов — ответы пишут на листах, баллы начисляет ведущий."
        actions={<>
          <button disabled={busy} onClick={() => create('books')} className={`${btn} bg-[var(--color-brand)] text-white hover:opacity-90 disabled:opacity-60`}>
            <Sparkles size={16} /> Квиз из готовых вопросов
          </button>
          <button disabled={busy} onClick={() => create('blank')} className={`${btn} bg-[var(--color-bg-card)] border border-[var(--color-border)] text-[var(--color-text-primary)] hover:border-[var(--color-border-strong)]`}>
            <Plus size={16} /> Пустой квиз
          </button>
        </>}
      />

      {list === null ? (
        <div className="grid sm:grid-cols-2 gap-4">{[0, 1].map(i => <div key={i} className="h-[170px] rounded-[22px] bg-[var(--color-bg-soft)] animate-pulse" />)}</div>
      ) : list.length === 0 ? (
        <Surface className="p-10 text-center">
          <div className="text-[40px] mb-3" aria-hidden>📚🧠🏆</div>
          <h2 className="text-[20px] font-semibold text-[var(--color-text-primary)]">Квизов пока нет</h2>
          <p className="text-[14px] text-[var(--color-text-secondary)] mt-2 max-w-md mx-auto">
            Начните с готового: 3 раунда, 24 вопроса по книгам, которые ученики берут чаще всего. Всё можно поменять под себя.
          </p>
          <button disabled={busy} onClick={() => create('books')} className={`${btn} mt-6 bg-[var(--color-brand)] text-white hover:opacity-90`}>
            <Sparkles size={16} /> Создать Quiz Books
          </button>
        </Surface>
      ) : (
        <div className="grid sm:grid-cols-2 gap-4">
          {list.map((q, i) => (
            <motion.div key={q.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
              <Surface className="p-5 flex flex-col gap-4 h-full">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-[18px] font-semibold text-[var(--color-text-primary)] truncate">{q.title}</h2>
                    <p className="text-[13px] text-[var(--color-text-tertiary)] mt-1">
                      {q.date || 'Дата не указана'}{q.created_by_name ? ` · ${q.created_by_name}` : ''}
                    </p>
                  </div>
                  {q.step > 0 && <span className="shrink-0 px-2.5 py-1 rounded-full text-[12px] font-medium bg-[var(--color-brand-soft)] text-[var(--color-brand)]">Игра идёт</span>}
                </div>
                <div className="flex flex-wrap gap-4 text-[13px] text-[var(--color-text-secondary)]">
                  <span className="flex items-center gap-1.5"><Users2 size={14} /> {q.teams} команды</span>
                  <span className="flex items-center gap-1.5"><Layers size={14} /> {q.rounds} раунда</span>
                  <span className="flex items-center gap-1.5"><HelpCircle size={14} /> {q.questions} вопросов</span>
                </div>
                <div className="flex flex-wrap gap-2 mt-auto">
                  <Link href={`/quiz/${q.id}/play`} target="_blank" className={`${btn} bg-[var(--color-brand)] text-white hover:opacity-90`}>
                    <Play size={15} /> Запустить
                  </Link>
                  <Link href={`/team/quiz/${q.id}`} className={`${btn} bg-[var(--color-bg-soft)] text-[var(--color-text-primary)] hover:bg-[var(--color-bg-elevated)]`}>
                    <Settings2 size={15} /> Настроить
                  </Link>
                  <button onClick={() => remove(q)} aria-label={`Удалить квиз ${q.title}`} className={`${btn} ml-auto text-[var(--color-text-tertiary)] hover:text-[var(--color-danger)]`}>
                    <Trash2 size={15} />
                  </button>
                </div>
              </Surface>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  )
}
