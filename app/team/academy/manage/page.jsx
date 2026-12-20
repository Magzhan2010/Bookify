'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { ArrowLeft, Plus, Pencil, Trash2, ArrowUp, ArrowDown } from 'lucide-react'
import { Button, Modal } from '../../../../components/ui'
import { Skeleton } from '../../../../components/ui/Skeleton'
import { PageHeader, Surface, Field, inputCls, api } from '../../../../components/team/ui'
import { useTeam } from '../../../../components/team/TeamContext'
import { KINDS, kindOf, COURSE_COLORS, fmtMinutes } from '../../../../components/academy/kinds'

const EMPTY_LESSON = { kind: 'read', title: '', body: '', url: '', url_label: '', prompt: '', minutes: '' }

export default function ManageAcademy() {
  const { me } = useTeam()
  const [courses, setCourses] = useState(null)
  const [lessons, setLessons] = useState({})
  const [openId, setOpenId] = useState(null)
  const [courseForm, setCourseForm] = useState(null)
  const [lessonForm, setLessonForm] = useState(null)
  const [confirm, setConfirm] = useState(null)
  const [busy, setBusy] = useState(false)

  const loadCourses = useCallback(async () => {
    try {
      const d = await api('/api/academy')
      setCourses(d.courses)
      return d.courses
    } catch (e) { toast.error(e.message); setCourses([]) }
  }, [])

  const loadLessons = useCallback(async id => {
    try {
      const d = await api(`/api/academy/courses/${id}`)
      setLessons(s => ({ ...s, [id]: d.lessons }))
    } catch (e) { toast.error(e.message) }
  }, [])

  useEffect(() => {
    loadCourses().then(cs => { if (cs?.[0]) { setOpenId(cs[0].id); loadLessons(cs[0].id) } })
  }, [loadCourses, loadLessons])

  const toggle = id => {
    setOpenId(o => (o === id ? null : id))
    if (!lessons[id]) loadLessons(id)
  }

  if (me && !me.is_lead) {
    return (
      <Surface className="p-8 text-center text-[var(--color-text-secondary)]">
        Редактировать курсы может только тимлид. <Link href="/team/academy" className="text-[var(--color-brand)] underline">Вернуться к курсам</Link>
      </Surface>
    )
  }

  const saveCourse = async () => {
    if (!courseForm.title.trim()) return toast.error('Нужно название курса')
    setBusy(true)
    try {
      const body = { title: courseForm.title, description: courseForm.description, color: courseForm.color }
      if (courseForm.id) await api(`/api/academy/courses/${courseForm.id}`, { method: 'PATCH', body })
      else {
        const r = await api('/api/academy', { method: 'POST', body })
        setOpenId(r.id); setLessons(s => ({ ...s, [r.id]: [] }))
      }
      toast.success(courseForm.id ? 'Курс сохранён' : 'Курс создан')
      setCourseForm(null)
      loadCourses()
    } catch (e) { toast.error(e.message) } finally { setBusy(false) }
  }

  const saveLesson = async () => {
    if (!lessonForm.title.trim()) return toast.error('Нужно название урока')
    setBusy(true)
    try {
      const { id, courseId, ...body } = lessonForm
      if (id) await api(`/api/academy/lessons/${id}`, { method: 'PATCH', body })
      else await api(`/api/academy/courses/${courseId}`, { method: 'POST', body })
      toast.success(id ? 'Урок сохранён' : 'Урок добавлен')
      setLessonForm(null)
      loadLessons(courseId)
      loadCourses()
    } catch (e) { toast.error(e.message) } finally { setBusy(false) }
  }

  const move = async (courseId, i, dir) => {
    const list = [...(lessons[courseId] || [])]
    const j = i + dir
    if (j < 0 || j >= list.length) return
    ;[list[i], list[j]] = [list[j], list[i]]
    setLessons(s => ({ ...s, [courseId]: list }))
    try {
      await api(`/api/academy/courses/${courseId}`, { method: 'PUT', body: { ids: list.map(l => l.id) } })
    } catch (e) { toast.error(e.message); loadLessons(courseId) }
  }

  const moveCourse = async (i, dir) => {
    const list = [...(courses || [])]
    const j = i + dir
    if (j < 0 || j >= list.length) return
    ;[list[i], list[j]] = [list[j], list[i]]
    setCourses(list)
    try {
      await api('/api/academy', { method: 'PUT', body: { ids: list.map(c => c.id) } })
    } catch (e) { toast.error(e.message); loadCourses() }
  }

  const doDelete = async () => {
    setBusy(true)
    try {
      if (confirm.type === 'course') {
        await api(`/api/academy/courses/${confirm.id}`, { method: 'DELETE' })
        toast.success('Курс удалён')
      } else {
        await api(`/api/academy/lessons/${confirm.id}`, { method: 'DELETE' })
        toast.success('Урок удалён')
        loadLessons(confirm.courseId)
      }
      setConfirm(null)
      loadCourses()
    } catch (e) { toast.error(e.message) } finally { setBusy(false) }
  }

  return (
    <div>
      <Link href="/team/academy" className="inline-flex items-center gap-1.5 text-[13px] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] mb-4">
        <ArrowLeft size={15} /> К курсам
      </Link>
      <PageHeader
        title="Редактор курсов"
        subtitle="Добавляй книги, видео и задания. Участники видят изменения сразу. Удалённый урок забирает с собой конспекты к нему."
        actions={<Button size="sm" onClick={() => setCourseForm({ title: '', description: '', color: COURSE_COLORS[0] })}><Plus size={16} /> Новый курс</Button>}
      />

      {!courses ? (
        <div className="space-y-3">{[0, 1, 2].map(i => <Skeleton key={i} className="h-20 rounded-[22px]" />)}</div>
      ) : courses.length === 0 ? (
        <Surface className="p-8 text-center text-[var(--color-text-secondary)]">Курсов нет. Создай первый.</Surface>
      ) : (
        <div className="space-y-3">
          {courses.map((c, ci) => {
            const isOpen = openId === c.id
            const list = lessons[c.id]
            return (
              <Surface key={c.id} className="overflow-hidden">
                <div className="flex items-center gap-3 p-4 sm:p-5">
                  <span className="w-3 h-10 rounded-full shrink-0" style={{ background: c.color || '#1f2a5c' }} />
                  <button type="button" onClick={() => toggle(c.id)} aria-expanded={isOpen} className="flex-1 min-w-0 text-left">
                    <div className="text-[16px] font-semibold text-[var(--color-text-primary)] truncate">{c.title}</div>
                    <div className="text-[13px] text-[var(--color-text-tertiary)]">{c.lessons_count} уроков{c.minutes ? `, ${fmtMinutes(c.minutes)}` : ''}</div>
                  </button>
                  <IconBtn label="Курс выше" disabled={ci === 0} onClick={() => moveCourse(ci, -1)}><ArrowUp size={16} /></IconBtn>
                  <IconBtn label="Курс ниже" disabled={ci === courses.length - 1} onClick={() => moveCourse(ci, 1)}><ArrowDown size={16} /></IconBtn>
                  <IconBtn label="Изменить курс" onClick={() => setCourseForm({ id: c.id, title: c.title, description: c.description || '', color: c.color || COURSE_COLORS[0] })}><Pencil size={16} /></IconBtn>
                  <IconBtn label="Удалить курс" danger onClick={() => setConfirm({ type: 'course', id: c.id, title: c.title })}><Trash2 size={16} /></IconBtn>
                </div>

                {isOpen && (
                  <div className="border-t border-[var(--color-border)] p-3 sm:p-4">
                    {!list ? <Skeleton className="h-24 rounded-[16px]" /> : (
                      <ol className="space-y-1">
                        {list.map((l, i) => {
                          const K = kindOf(l.kind)
                          return (
                            <li key={l.id} className="flex items-center gap-2 sm:gap-3 px-2 py-2 rounded-[14px] hover:bg-[var(--color-bg-soft)]">
                              <span className="w-6 text-center text-[13px] tabular-nums text-[var(--color-text-tertiary)]">{i + 1}</span>
                              <K.icon size={16} className="shrink-0 text-[var(--color-text-secondary)]" aria-label={K.label} />
                              <div className="flex-1 min-w-0">
                                <div className="text-[14px] text-[var(--color-text-primary)] truncate">{l.title}</div>
                                <div className="text-[12px] text-[var(--color-text-tertiary)] truncate">{K.label}{l.minutes ? `, ${fmtMinutes(l.minutes)}` : ''}, сдали {l.done_by}</div>
                              </div>
                              <IconBtn label="Выше" disabled={i === 0} onClick={() => move(c.id, i, -1)}><ArrowUp size={15} /></IconBtn>
                              <IconBtn label="Ниже" disabled={i === list.length - 1} onClick={() => move(c.id, i, 1)}><ArrowDown size={15} /></IconBtn>
                              <IconBtn label="Изменить урок" onClick={() => setLessonForm({
                                id: l.id, courseId: c.id, kind: l.kind, title: l.title, body: l.body || '', url: l.url || '',
                                url_label: l.url_label || '', prompt: l.prompt || '', minutes: l.minutes || ''
                              })}><Pencil size={15} /></IconBtn>
                              <IconBtn label="Удалить урок" danger onClick={() => setConfirm({ type: 'lesson', id: l.id, courseId: c.id, title: l.title, done: l.done_by })}><Trash2 size={15} /></IconBtn>
                            </li>
                          )
                        })}
                      </ol>
                    )}
                    <Button size="sm" variant="secondary" className="mt-3" onClick={() => setLessonForm({ ...EMPTY_LESSON, courseId: c.id })}>
                      <Plus size={15} /> Добавить урок
                    </Button>
                  </div>
                )}
              </Surface>
            )
          })}
        </div>
      )}

      <Modal
        open={!!courseForm}
        onClose={() => setCourseForm(null)}
        title={courseForm?.id ? 'Изменить курс' : 'Новый курс'}
        footer={<>
          <Button variant="ghost" onClick={() => setCourseForm(null)}>Отмена</Button>
          <Button onClick={saveCourse} loading={busy}>{courseForm?.id ? 'Сохранить курс' : 'Создать курс'}</Button>
        </>}
      >
        {courseForm && (
          <div className="space-y-4">
            <Field label="Название">
              <input className={inputCls} value={courseForm.title} maxLength={120} onChange={e => setCourseForm(f => ({ ...f, title: e.target.value }))} />
            </Field>
            <Field label="Описание" hint="Зачем этот курс, в 1–2 предложениях">
              <textarea className={`${inputCls} min-h-[90px]`} value={courseForm.description} maxLength={600} onChange={e => setCourseForm(f => ({ ...f, description: e.target.value }))} />
            </Field>
            <div>
              <div className="text-[13px] font-medium text-[var(--color-text-primary)] mb-2">Цвет</div>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Цвет курса">
                {COURSE_COLORS.map(col => (
                  <button
                    key={col} type="button" role="radio" aria-checked={courseForm.color === col} aria-label={col}
                    onClick={() => setCourseForm(f => ({ ...f, color: col }))}
                    className={`w-9 h-9 rounded-full transition-transform ${courseForm.color === col ? 'ring-2 ring-offset-2 ring-[var(--color-text-primary)] ring-offset-[var(--color-bg-card)]' : ''}`}
                    style={{ background: col }}
                  />
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={!!lessonForm}
        onClose={() => setLessonForm(null)}
        title={lessonForm?.id ? 'Изменить урок' : 'Новый урок'}
        size="lg"
        footer={<>
          <Button variant="ghost" onClick={() => setLessonForm(null)}>Отмена</Button>
          <Button onClick={saveLesson} loading={busy}>{lessonForm?.id ? 'Сохранить урок' : 'Добавить урок'}</Button>
        </>}
      >
        {lessonForm && (
          <div className="space-y-4">
            <div>
              <div className="text-[13px] font-medium text-[var(--color-text-primary)] mb-2">Тип</div>
              <div className="flex flex-wrap gap-2">
                {Object.entries(KINDS).map(([k, v]) => (
                  <button
                    key={k} type="button" aria-pressed={lessonForm.kind === k}
                    onClick={() => setLessonForm(f => ({ ...f, kind: k }))}
                    className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full text-[13px] font-medium border transition-colors ${
                      lessonForm.kind === k
                        ? 'bg-[var(--color-text-primary)] text-[var(--color-bg-card)] border-transparent'
                        : 'border-[var(--color-border)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
                    }`}
                  >
                    <v.icon size={15} /> {v.label}
                  </button>
                ))}
              </div>
            </div>
            <Field label="Название">
              <input className={inputCls} value={lessonForm.title} maxLength={160} onChange={e => setLessonForm(f => ({ ...f, title: e.target.value }))} />
            </Field>
            <Field label="Что сделать" hint="Объясни коротко: что читать, смотреть или делать">
              <textarea className={`${inputCls} min-h-[100px]`} value={lessonForm.body} maxLength={4000} onChange={e => setLessonForm(f => ({ ...f, body: e.target.value }))} />
            </Field>
            <div className="grid sm:grid-cols-[1fr_180px] gap-3">
              <Field label="Ссылка" hint="https://… или страница сайта, например /library">
                <input className={inputCls} value={lessonForm.url} maxLength={500} inputMode="url" onChange={e => setLessonForm(f => ({ ...f, url: e.target.value }))} />
              </Field>
              <Field label="Текст кнопки" hint="Например «Смотреть на TED»">
                <input className={inputCls} value={lessonForm.url_label} maxLength={60} onChange={e => setLessonForm(f => ({ ...f, url_label: e.target.value }))} />
              </Field>
            </div>
            <Field label="Задание для конспекта" hint="Вопрос, на который участник отвечает, когда сдаёт">
              <textarea className={`${inputCls} min-h-[80px]`} value={lessonForm.prompt} maxLength={1000} onChange={e => setLessonForm(f => ({ ...f, prompt: e.target.value }))} />
            </Field>
            <Field label="Сколько минут займёт" className="max-w-[200px]">
              <input className={inputCls} type="number" min={1} max={1000} value={lessonForm.minutes} onChange={e => setLessonForm(f => ({ ...f, minutes: e.target.value }))} />
            </Field>
          </div>
        )}
      </Modal>

      <Modal
        open={!!confirm}
        onClose={() => setConfirm(null)}
        title={confirm?.type === 'course' ? `Удалить курс «${confirm?.title}»?` : `Удалить урок «${confirm?.title}»?`}
        description={confirm?.type === 'course'
          ? 'Удалятся все уроки курса и все конспекты к ним. Вернуть нельзя.'
          : confirm?.done ? `Удалятся и конспекты: ${confirm.done}. Вернуть нельзя.` : 'Вернуть нельзя.'}
        footer={<>
          <Button variant="ghost" onClick={() => setConfirm(null)}>Отмена</Button>
          <Button variant="danger" onClick={doDelete} loading={busy}>{confirm?.type === 'course' ? 'Удалить курс' : 'Удалить урок'}</Button>
        </>}
      />
    </div>
  )
}

function IconBtn({ label, onClick, children, danger, disabled }) {
  return (
    <button
      type="button" onClick={onClick} disabled={disabled} aria-label={label} title={label}
      className={`w-9 h-9 shrink-0 grid place-items-center rounded-full transition-colors disabled:opacity-30 disabled:pointer-events-none ${
        danger ? 'text-[var(--color-text-tertiary)] hover:text-[var(--color-danger)] hover:bg-[var(--color-bg-soft)]' : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-soft)]'
      }`}
    >
      {children}
    </button>
  )
}
