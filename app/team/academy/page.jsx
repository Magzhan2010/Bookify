'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Settings2, Check } from 'lucide-react'
import { Button } from '../../../components/ui'
import { Skeleton } from '../../../components/ui/Skeleton'
import { PageHeader, Surface, Avatar, api, timeAgo } from '../../../components/team/ui'
import { fmtMinutes } from '../../../components/academy/kinds'

export default function AcademyPage() {
  const [data, setData] = useState(null)

  useEffect(() => {
    api('/api/academy').then(setData).catch(e => { toast.error(e.message); setData({ courses: [], team: [], recent: [] }) })
  }, [])

  const courses = data?.courses || []
  const totalLessons = courses.reduce((s, c) => s + c.lessons_count, 0)
  const myDone = courses.reduce((s, c) => s + c.done_count, 0)
  // Продолжаем начатый курс; если такого нет — первый непройденный по порядку
  const next = courses.find(c => c.done_count > 0 && c.done_count < c.lessons_count) || courses.find(c => c.done_count < c.lessons_count)

  return (
    <div>
      <PageHeader
        eyebrow="Развитие команды"
        title="Академия"
        subtitle="Книги, видео и практика, чтобы расти вместе. Все курсы и уроки открыты — начинай с любого и пропускай, что не подходит сейчас. Прошёл урок — напиши конспект и нажми «Сдать». Конспекты остальных откроются после твоего."
        actions={data?.is_lead && (
          <Link href="/team/academy/manage">
            <Button variant="secondary" size="sm"><Settings2 size={16} /> Редактировать курсы</Button>
          </Link>
        )}
      />

      {!data ? (
        <div className="grid sm:grid-cols-2 gap-4">
          {[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-[190px] rounded-[22px]" />)}
        </div>
      ) : (
        <>
          {totalLessons > 0 && (
            <Surface className="p-5 sm:p-6 mb-6 flex flex-wrap items-center gap-x-8 gap-y-4">
              <div>
                <div className="text-[13px] text-[var(--color-text-secondary)]">Мой путь</div>
                <div className="text-[30px] font-semibold tabular-nums leading-tight text-[var(--color-text-primary)]">
                  {myDone} <span className="text-[var(--color-text-tertiary)] text-[20px]">из {totalLessons} уроков</span>
                </div>
              </div>
              <div className="flex-1 min-w-[180px]">
                <div className="h-2 rounded-full bg-[var(--color-bg-soft)] overflow-hidden">
                  <div className="h-full rounded-full bg-[var(--color-brand)] transition-[width] duration-500" style={{ width: `${Math.round((myDone / totalLessons) * 100)}%` }} />
                </div>
              </div>
              {next && (
                <Link href={`/team/academy/${next.id}`}>
                  <Button size="sm">{myDone ? 'Продолжить' : 'Начать'}: {next.title}</Button>
                </Link>
              )}
            </Surface>
          )}

          {courses.length === 0 ? (
            <Surface className="p-8 text-center text-[var(--color-text-secondary)]">
              Курсов пока нет.{data.is_lead && <> <Link className="text-[var(--color-brand)] underline" href="/team/academy/manage">Создай первый</Link>.</>}
            </Surface>
          ) : (
            <div className="grid sm:grid-cols-2 gap-4">
              {courses.map(c => {
                const pct = c.lessons_count ? Math.round((c.done_count / c.lessons_count) * 100) : 0
                const done = c.lessons_count > 0 && c.done_count === c.lessons_count
                return (
                  <Link key={c.id} href={`/team/academy/${c.id}`} className="group rounded-[22px] focus-visible:outline-2 focus-visible:outline-[var(--color-brand)]">
                    <Surface className="h-full overflow-hidden flex flex-col transition-colors group-hover:border-[var(--color-border-strong)]">
                      <div className="px-5 pt-5 pb-4 text-white" style={{ background: c.color || '#1f2a5c' }}>
                        <div className="flex items-start justify-between gap-3">
                          <h2 className="text-[20px] font-semibold leading-snug text-white">{c.title}</h2>
                          {done && <span className="shrink-0 w-7 h-7 rounded-full bg-white/20 grid place-items-center"><Check size={16} /></span>}
                        </div>
                        <div className="mt-1 text-[13px] text-white/75">
                          {c.lessons_count} {plural(c.lessons_count, 'урок', 'урока', 'уроков')}{c.minutes ? `, около ${fmtMinutes(c.minutes)}` : ''}
                        </div>
                      </div>
                      <div className="p-5 flex-1 flex flex-col gap-4">
                        {c.description && <p className="text-[14px] text-[var(--color-text-secondary)] leading-relaxed">{c.description}</p>}
                        <div className="mt-auto">
                          <div className="flex justify-between text-[12px] text-[var(--color-text-tertiary)] mb-1.5 tabular-nums">
                            <span>{done ? 'Пройден' : c.done_count ? 'В процессе' : 'Не начат'}</span>
                            <span>{c.done_count}/{c.lessons_count}</span>
                          </div>
                          <div className="h-1.5 rounded-full bg-[var(--color-bg-soft)] overflow-hidden">
                            <div className="h-full rounded-full" style={{ width: `${pct}%`, background: c.color || 'var(--color-brand)' }} />
                          </div>
                        </div>
                      </div>
                    </Surface>
                  </Link>
                )
              })}
            </div>
          )}

          {data.team?.length > 0 && courses.length > 0 && (
            <div className="grid lg:grid-cols-[1.4fr_1fr] gap-4 mt-6">
              <Surface className="p-5 sm:p-6">
                <h2 className="text-[17px] font-semibold text-[var(--color-text-primary)] mb-4">Команда</h2>
                <div className="overflow-x-auto -mx-1">
                  <table className="w-full text-[13px] min-w-[420px]">
                    <thead>
                      <tr className="text-left text-[var(--color-text-tertiary)]">
                        <th className="font-medium pb-2 px-1">Участник</th>
                        {courses.map(c => (
                          <th key={c.id} className="font-medium pb-2 px-1 text-center" title={c.title}>
                            <span className="inline-block w-2.5 h-2.5 rounded-full" style={{ background: c.color || '#1f2a5c' }} />
                          </th>
                        ))}
                        <th className="font-medium pb-2 px-1 text-right">Всего</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.team.map(m => (
                        <tr key={m.id} className="border-t border-[var(--color-border)]">
                          <td className="py-2 px-1">
                            <div className="flex items-center gap-2 min-w-0">
                              <Avatar name={m.name} src={m.avatar_url} size={26} />
                              <span className="truncate text-[var(--color-text-primary)]">{m.name}</span>
                            </div>
                          </td>
                          {courses.map(c => {
                            const n = m.by_course?.[c.id] || 0
                            return (
                              <td key={c.id} className="py-2 px-1 text-center tabular-nums text-[var(--color-text-secondary)]">
                                {n === c.lessons_count && n > 0 ? <Check size={15} className="inline text-[var(--color-success)]" /> : `${n}/${c.lessons_count}`}
                              </td>
                            )
                          })}
                          <td className="py-2 px-1 text-right font-semibold tabular-nums text-[var(--color-text-primary)]">{m.total}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 mt-4 text-[12px] text-[var(--color-text-tertiary)]">
                  {courses.map(c => (
                    <span key={c.id} className="inline-flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full" style={{ background: c.color || '#1f2a5c' }} />{c.title}
                    </span>
                  ))}
                </div>
              </Surface>

              <Surface className="p-5 sm:p-6">
                <h2 className="text-[17px] font-semibold text-[var(--color-text-primary)] mb-4">Недавно сдали</h2>
                {data.recent.length === 0 ? (
                  <p className="text-[14px] text-[var(--color-text-secondary)]">Пока никто. Будь первым.</p>
                ) : (
                  <ul className="space-y-3">
                    {data.recent.map(r => (
                      <li key={r.id}>
                        <Link href={`/team/academy/${r.course_id}?lesson=${r.lesson_id}`} className="flex items-start gap-3 group">
                          <Avatar name={r.name} src={r.avatar_url} size={30} />
                          <div className="min-w-0">
                            <div className="text-[14px] text-[var(--color-text-primary)] leading-snug">
                              <span className="font-medium">{r.name}</span> сдал «<span className="group-hover:underline">{r.lesson_title}</span>»
                            </div>
                            <div className="text-[12px] text-[var(--color-text-tertiary)]">{timeAgo(r.updated_at)}</div>
                          </div>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </Surface>
            </div>
          )}
        </>
      )}
    </div>
  )
}

function plural(n, one, few, many) {
  const m10 = n % 10, m100 = n % 100
  if (m10 === 1 && m100 !== 11) return one
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few
  return many
}
