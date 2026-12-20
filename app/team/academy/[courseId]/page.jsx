'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { ArrowLeft, Check, ExternalLink, Lock, Clock, Users2, Pencil } from 'lucide-react'
import { Button } from '../../../../components/ui'
import { Skeleton } from '../../../../components/ui/Skeleton'
import { Surface, Avatar, api, timeAgo, inputCls } from '../../../../components/team/ui'
import { kindOf, fmtMinutes, isExternal } from '../../../../components/academy/kinds'

export default function CoursePage() {
  const { courseId } = useParams()
  const [data, setData] = useState(null)
  const [activeId, setActiveId] = useState(null)

  const load = useCallback(async () => {
    try {
      const d = await api(`/api/academy/courses/${courseId}`)
      setData(d)
      return d
    } catch (e) {
      toast.error(e.message)
      setData({ error: e.message, lessons: [] })
    }
  }, [courseId])

  useEffect(() => {
    load().then(d => {
      if (!d) return
      const fromUrl = parseInt(new URLSearchParams(window.location.search).get('lesson'), 10)
      const first = d.lessons.find(l => l.id === fromUrl) || d.lessons.find(l => !l.my_text) || d.lessons[0]
      if (first) setActiveId(first.id)
    })
  }, [load])

  const lessons = data?.lessons || []
  const active = lessons.find(l => l.id === activeId)
  const idx = lessons.findIndex(l => l.id === activeId)
  const done = lessons.filter(l => l.my_text).length
  const color = data?.course?.color || '#1f2a5c'

  const pick = id => {
    setActiveId(id)
    const url = new URL(window.location.href)
    url.searchParams.set('lesson', id)
    window.history.replaceState(null, '', url)
    if (window.innerWidth < 1024) document.getElementById('lesson-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const onSaved = (lessonId, text) => {
    setData(d => ({
      ...d,
      lessons: d.lessons.map(l => l.id === lessonId
        ? { ...l, my_text: text, my_at: text ? new Date().toISOString() : null, done_by: l.done_by + (text && !l.my_text ? 1 : !text && l.my_text ? -1 : 0) }
        : l)
    }))
  }

  if (!data) {
    return (
      <div className="grid lg:grid-cols-[260px_1fr] xl:grid-cols-[300px_1fr] gap-5">
        <Skeleton className="h-[420px] rounded-[22px]" />
        <Skeleton className="h-[520px] rounded-[22px]" />
      </div>
    )
  }
  if (data.error) {
    return (
      <Surface className="p-8 text-center">
        <p className="text-[var(--color-text-secondary)] mb-4">{data.error}</p>
        <Link href="/team/academy"><Button variant="secondary" size="sm">К курсам</Button></Link>
      </Surface>
    )
  }

  return (
    <div>
      <Link href="/team/academy" className="inline-flex items-center gap-1.5 text-[13px] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] mb-4">
        <ArrowLeft size={15} /> Все курсы
      </Link>

      <div className="rounded-[22px] px-5 sm:px-7 py-6 mb-5 text-white" style={{ background: color }}>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0 max-w-2xl">
            <h1 className="text-[26px] sm:text-[32px] font-semibold leading-tight text-white">{data.course.title}</h1>
            {data.course.description && <p className="mt-2 text-[14px] text-white/80 leading-relaxed">{data.course.description}</p>}
          </div>
          <div className="text-right">
            <div className="text-[28px] font-semibold tabular-nums leading-none">{done}/{lessons.length}</div>
            <div className="text-[12px] text-white/70 mt-1">уроков сдано</div>
          </div>
        </div>
        <div className="mt-5 h-1.5 rounded-full bg-white/20 overflow-hidden">
          <div className="h-full rounded-full bg-white transition-[width] duration-500" style={{ width: `${lessons.length ? (done / lessons.length) * 100 : 0}%` }} />
        </div>
      </div>

      {lessons.length === 0 ? (
        <Surface className="p-8 text-center text-[var(--color-text-secondary)]">
          В этом курсе пока нет уроков.
          {data.is_lead && <> <Link href="/team/academy/manage" className="text-[var(--color-brand)] underline">Добавить</Link></>}
        </Surface>
      ) : (
        <div className="grid lg:grid-cols-[260px_1fr] xl:grid-cols-[300px_1fr] gap-5 items-start">
          <Surface className="p-2 lg:sticky lg:top-4">
            <p className="px-3 pt-2 pb-1 text-[12px] text-[var(--color-text-tertiary)]">Все уроки открыты, порядок любой</p>
            <ol>
              {lessons.map((l, i) => {
                const K = kindOf(l.kind)
                const isActive = l.id === activeId
                return (
                  <li key={l.id}>
                    <button
                      type="button"
                      onClick={() => pick(l.id)}
                      aria-current={isActive ? 'step' : undefined}
                      className={`w-full text-left flex items-start gap-3 px-3 py-3 rounded-[16px] transition-colors ${isActive ? 'bg-[var(--color-bg-soft)]' : 'hover:bg-[var(--color-bg-soft)]/60'}`}
                    >
                      <span
                        className={`mt-0.5 w-7 h-7 shrink-0 rounded-full grid place-items-center text-[12px] font-semibold tabular-nums ${l.my_text ? 'text-white' : 'text-[var(--color-text-secondary)] border border-[var(--color-border-strong)]'}`}
                        style={l.my_text ? { background: color } : undefined}
                      >
                        {l.my_text ? <Check size={15} /> : i + 1}
                      </span>
                      <span className="min-w-0">
                        <span className={`block text-[14px] leading-snug ${isActive ? 'font-semibold text-[var(--color-text-primary)]' : 'text-[var(--color-text-primary)]'}`}>{l.title}</span>
                        <span className="flex items-center gap-1.5 text-[12px] text-[var(--color-text-tertiary)] mt-0.5">
                          <K.icon size={13} /> {K.label}{l.minutes ? `, ${fmtMinutes(l.minutes)}` : ''}
                        </span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ol>
          </Surface>

          <div id="lesson-panel" className="scroll-mt-4 min-w-0">
            {active && (
              <LessonPanel
                key={active.id}
                lesson={active}
                index={idx}
                total={lessons.length}
                color={color}
                isLead={data.is_lead}
                onSaved={onSaved}
                onNext={idx < lessons.length - 1 ? () => pick(lessons[idx + 1].id) : null}
              />
            )}
          </div>
        </div>
      )}
    </div>
  )
}

function LessonPanel({ lesson, index, total, color, isLead, onSaved, onNext }) {
  const K = kindOf(lesson.kind)
  const submitted = !!lesson.my_text
  const [editing, setEditing] = useState(!submitted)
  const [text, setText] = useState(lesson.my_text || '')
  const [saving, setSaving] = useState(false)
  const [others, setOthers] = useState(null)
  const draftKey = `bookify.academy.draft.${lesson.id}`

  // Черновик, чтобы текст не пропал при переходе между уроками
  useEffect(() => {
    if (submitted) return
    try { const d = localStorage.getItem(draftKey); if (d) setText(d) } catch {}
  }, [draftKey, submitted])
  useEffect(() => {
    if (!editing || submitted) return
    try { text ? localStorage.setItem(draftKey, text) : localStorage.removeItem(draftKey) } catch {}
  }, [text, editing, submitted, draftKey])

  const loadOthers = useCallback(() => {
    api(`/api/academy/lessons/${lesson.id}/submission`).then(setOthers).catch(() => setOthers({ locked: true, items: [] }))
  }, [lesson.id])
  useEffect(() => { loadOthers() }, [loadOthers, submitted])

  const save = async () => {
    const t = text.trim()
    if (t.length < 20) return toast.error('Напиши хотя бы пару предложений')
    setSaving(true)
    try {
      await api(`/api/academy/lessons/${lesson.id}/submission`, { method: 'POST', body: { text: t } })
      try { localStorage.removeItem(draftKey) } catch {}
      toast.success(submitted ? 'Конспект обновлён' : 'Урок сдан')
      onSaved(lesson.id, t)
      setEditing(false)
    } catch (e) {
      toast.error(e.message)
    } finally {
      setSaving(false)
    }
  }

  const unsubmit = async () => {
    setSaving(true)
    try {
      await api(`/api/academy/lessons/${lesson.id}/submission`, { method: 'DELETE' })
      onSaved(lesson.id, null)
      setEditing(true)
      toast.success('Сдача отменена, текст остался в поле')
    } catch (e) {
      toast.error(e.message)
    } finally {
      setSaving(false)
    }
  }

  const words = text.trim() ? text.trim().split(/\s+/).length : 0

  return (
    <div className="space-y-4">
      <Surface className="p-5 sm:p-7">
        <div className="flex flex-wrap items-center gap-2 text-[12px] text-[var(--color-text-tertiary)] mb-3">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-medium text-white" style={{ background: color }}>
            <K.icon size={13} /> {K.label}
          </span>
          <span>Урок {index + 1} из {total}</span>
          {lesson.minutes && <span className="inline-flex items-center gap-1"><Clock size={13} /> {fmtMinutes(lesson.minutes)}</span>}
          <span className="inline-flex items-center gap-1"><Users2 size={13} /> сдали {lesson.done_by}</span>
        </div>
        <h2 className="text-[22px] sm:text-[26px] font-semibold leading-tight text-[var(--color-text-primary)]">{lesson.title}</h2>
        {lesson.body && <p className="mt-3 text-[15px] leading-relaxed text-[var(--color-text-secondary)] whitespace-pre-line max-w-[68ch]">{lesson.body}</p>}
        {lesson.url && (
          <a
            href={lesson.url}
            target={isExternal(lesson.url) ? '_blank' : undefined}
            rel={isExternal(lesson.url) ? 'noopener noreferrer' : undefined}
            className="mt-5 inline-flex items-center gap-2 h-11 px-5 rounded-full text-[14px] font-medium text-white transition-opacity hover:opacity-90"
            style={{ background: color }}
          >
            {lesson.url_label || (lesson.kind === 'video' ? 'Смотреть' : 'Открыть')}
            {isExternal(lesson.url) && <ExternalLink size={15} />}
          </a>
        )}
      </Surface>

      <Surface className="p-5 sm:p-7">
        <div className="flex items-start justify-between gap-3 mb-1">
          <h3 className="text-[17px] font-semibold text-[var(--color-text-primary)]">{submitted && !editing ? 'Мой конспект' : 'Задание'}</h3>
          {submitted && !editing && (
            <span className="inline-flex items-center gap-1 text-[12px] text-[var(--color-success)] font-medium shrink-0"><Check size={14} /> Сдано {timeAgo(lesson.my_at)}</span>
          )}
        </div>
        {lesson.prompt && <p className="text-[14px] text-[var(--color-text-secondary)] leading-relaxed mb-4 max-w-[68ch]">{lesson.prompt}</p>}

        {submitted && !editing ? (
          <>
            <div className="rounded-[16px] bg-[var(--color-bg-soft)] p-4 text-[14px] leading-relaxed text-[var(--color-text-primary)] whitespace-pre-line">{lesson.my_text}</div>
            <div className="flex flex-wrap gap-2 mt-4">
              {onNext && <Button size="sm" onClick={onNext}>Следующий урок</Button>}
              <Button size="sm" variant="secondary" onClick={() => { setText(lesson.my_text); setEditing(true) }}><Pencil size={14} /> Изменить</Button>
              <Button size="sm" variant="ghost" onClick={unsubmit} disabled={saving}>Отменить сдачу</Button>
            </div>
          </>
        ) : (
          <>
            <label htmlFor={`ans-${lesson.id}`} className="sr-only">Конспект или мысли</label>
            <textarea
              id={`ans-${lesson.id}`}
              value={text}
              onChange={e => setText(e.target.value)}
              rows={8}
              maxLength={8000}
              placeholder="Своими словами: главное, что понял, и пример из жизни или из Bookify"
              className={`${inputCls} min-h-[180px] resize-y leading-relaxed`}
            />
            <div className="flex flex-wrap items-center justify-between gap-3 mt-3">
              <span className="text-[12px] text-[var(--color-text-tertiary)] tabular-nums">{words} {words === 1 ? 'слово' : 'слов'}</span>
              <div className="flex gap-2">
                {submitted && <Button size="sm" variant="ghost" onClick={() => { setText(lesson.my_text); setEditing(false) }}>Отмена</Button>}
                {!submitted && onNext && <Button size="sm" variant="ghost" onClick={onNext}>Пропустить урок</Button>}
                <Button size="sm" onClick={save} loading={saving} disabled={saving}>
                  {submitted ? 'Сохранить' : `${K.verb} — сдать`}
                </Button>
              </div>
            </div>
          </>
        )}
      </Surface>

      <Surface className="p-5 sm:p-7">
        <h3 className="text-[17px] font-semibold text-[var(--color-text-primary)] mb-3">Конспекты команды</h3>
        {!others ? (
          <Skeleton className="h-16 rounded-[16px]" />
        ) : others.locked ? (
          <p className="flex items-center gap-2 text-[14px] text-[var(--color-text-secondary)]">
            <Lock size={15} className="shrink-0" /> Откроются после того, как сдашь свой. Так мысли будут твоими.
          </p>
        ) : others.items.length === 0 ? (
          <p className="text-[14px] text-[var(--color-text-secondary)]">Ты первый, кто сдал этот урок.</p>
        ) : (
          <ul className="space-y-4">
            {others.items.map(s => (
              <li key={s.id} className="flex gap-3">
                <Avatar name={s.name} src={s.avatar_url} size={32} />
                <div className="min-w-0 flex-1">
                  <div className="text-[13px]">
                    <span className="font-medium text-[var(--color-text-primary)]">{s.name}</span>
                    <span className="text-[var(--color-text-tertiary)]"> · {timeAgo(s.updated_at)}</span>
                  </div>
                  <p className="mt-1 text-[14px] leading-relaxed text-[var(--color-text-secondary)] whitespace-pre-line">{s.text}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
        {isLead && others && !others.locked && <p className="mt-4 text-[12px] text-[var(--color-text-tertiary)]">Ты тимлид, поэтому видишь конспекты всегда.</p>}
      </Surface>
    </div>
  )
}
