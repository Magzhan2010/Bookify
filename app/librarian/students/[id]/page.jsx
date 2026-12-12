'use client'

import { motion } from 'framer-motion'
import UserAvatar from '../../../../components/UserAvatar'
import ExtendDue from '../../../../components/librarian/ExtendDue'
import DeleteStudent from '../../../../components/librarian/DeleteStudent'
import AddTrophy from '../../../../components/librarian/AddTrophy'
import { TROPHY_NOTE } from '../../../../lib/trophy'
import Achievements from '../../../../components/game/Achievements'
import StudentCoins from '../../../../components/librarian/StudentCoins'
import StudentCredentials from '../../../../components/librarian/StudentCredentials'
import VideoGallery, { videoBooks } from '../../../../components/VideoGallery'
import { useTeamMe } from '../../../../lib/useTeamMe'
import { parseJwt } from '../../../../lib/jwt'
import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useArea } from '../../../../lib/useArea'
import { toast } from 'sonner'
import {
  ArrowLeft, Save, KeyRound, Trash2, BookOpen, Heart,
  Calendar, Phone, User, Loader2, X
} from 'lucide-react'

export default function StudentDetailPage() {
  const router = useRouter()
  const { team, base } = useArea()
  const { id } = useParams()
  const credsMe = useTeamMe()
  const [canSeeCreds, setCanSeeCreds] = useState(false)
  const [myId, setMyId] = useState(null)
  useEffect(() => {
    const me = parseJwt(localStorage.getItem('token') || '')
    setMyId(me?.id ?? null)
    setCanSeeCreds(me?.role === 'librarian' || !!credsMe?.is_lead)
  }, [credsMe])

  const [student, setStudent] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [history, setHistory] = useState([])
  const [videoFor, setVideoFor] = useState(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [favorites, setFavorites] = useState([])
  const [stats, setStats] = useState(null)

  const [form, setForm] = useState({
    name: '', className: '', phone: ''
  })
  const [newPassword, setNewPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  useEffect(() => {
    const fetchData = async () => {
      const token = localStorage.getItem('token')
      try {
        const res = await fetch(`/api/librarian/students/${id}`, {
          headers: { Authorization: `Bearer ${token}` }
        })
        if (!res.ok) {
          toast.error('Ученик не найден')
          router.push('/library')
          return
        }
        const data = await res.json()
        setStudent(data.user)
        setHistory(data.history || [])
        setFavorites(data.favorites || [])
        setStats(data.stats || null)
        setForm({
          name: data.user.name || '',
          className: data.user.class_name || '',
          phone: data.user.phone || ''
        })
      } catch (e) {
        toast.error('Ошибка загрузки')
      } finally {
        setLoading(false)
      }
    }
    fetchData()
  }, [id])

  const handleSave = async () => {
    const token = localStorage.getItem('token')
    setSaving(true)
    try {
      // Команда меняет только пароль — остальные поля не отправляем
      const body = team ? {} : {
        name: form.name,
        className: form.className,
        phone: form.phone
      }
      if (newPassword) body.password = newPassword
      if (team && !newPassword) { toast.error('Введи новый пароль'); setSaving(false); return }

      const res = await fetch(`/api/librarian/students/${id}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(body)
      })
      const data = await res.json()
      if (res.ok) {
        toast.success(team ? 'Пароль изменён. Ученика выкинет со всех устройств — пусть войдёт с новым' : 'Сохранено')
        setStudent(data.student)
        setNewPassword('')
      } else {
        toast.error(data.error || 'Ошибка')
      }
    } catch (e) {
      toast.error('Ошибка сети')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = () => setDeleteOpen(true)
  // Команда может сменить пароль только ученику — не учителю, не участнику команды и не себе
  const teamCanReset = !!student && student.role === 'student' && !student.in_team && Number(student.id) !== Number(myId)

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-[var(--color-brand)]" />
      </div>
    )
  }

  if (!student) {
    return (
      <div className="max-w-3xl mx-auto text-center py-20">
        <p className="text-[var(--color-text-secondary)]">Ученик не найден</p>
      </div>
    )
  }

  return (
    <div className="max-w-5xl mx-auto">
      <button
        onClick={() => router.push(`${base}/students`)}
        className="flex items-center gap-2 text-[14px] font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] mb-6 transition-colors"
      >
        <ArrowLeft size={15} /> Назад к списку
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Левая колонка — карточка ученика */}
        <div className="lg:col-span-1 space-y-4">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-[var(--color-bg-card)] border border-[var(--color-border)] rounded-2xl p-6 text-center"
          >
            <UserAvatar src={student.avatar_url} name={student.name} className="w-20 h-20 rounded-full bg-gradient-to-br from-[var(--color-brand)] to-[var(--color-brand-hover)] flex items-center justify-center text-white font-semibold text-3xl mx-auto mb-3" />
            <h1 className="text-xl font-semibold text-[var(--color-text-primary)] mb-1">{student.name}</h1>
            <p className="text-[12px] text-[var(--color-text-tertiary)] mb-3">{student.email}</p>
            {student.class_name && (
              <span className="inline-block px-2.5 py-1 rounded-lg bg-[var(--color-brand-soft)] text-[var(--color-brand)] text-[12px] font-medium">
                {student.class_name}
              </span>
            )}
          </motion.div>

          {/* Статистика */}
          {stats && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="bg-[var(--color-bg-card)] border border-[var(--color-border)] rounded-2xl p-5"
            >
              <h3 className="text-[13px] uppercase tracking-wider text-[var(--color-text-tertiary)] font-medium mb-3">Статистика</h3>
              <div className="grid grid-cols-2 gap-3">
                <Stat label="Всего" value={parseInt(stats.total_borrows) || 0} color="var(--color-brand)" />
                <Stat label="Прочитано" value={parseInt(stats.returned_count) || 0} color="var(--color-success)" />
                <Stat label="Сейчас" value={parseInt(stats.active_count) || 0} color="var(--color-warning)" />
                <Stat label="Жанров" value={parseInt(stats.genres_count) || 0} color="var(--color-text-secondary)" />
              </div>
            </motion.div>
          )}
        </div>

        {/* Правая колонка — форма и история */}
        <div className="lg:col-span-2 space-y-4">
          {/* Форма редактирования */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-[var(--color-bg-card)] border border-[var(--color-border)] rounded-2xl p-6"
          >
            <h2 className="text-[16px] font-semibold text-[var(--color-text-primary)] mb-4">Редактировать данные</h2>

            <div className="space-y-4">
              <Field label="Имя">
                <input
                  value={form.name}
                  disabled={team}
                  onChange={e => setForm({...form, name: e.target.value})}
                  className="w-full bg-[var(--color-bg-soft)] border border-transparent px-3.5 py-2.5 rounded-xl text-[14px] text-[var(--color-text-primary)] outline-none focus:border-[var(--color-brand)]/40 transition-colors"
                />
              </Field>

              <div className="grid grid-cols-2 gap-3">
                <Field label="Класс">
                  <input
                    value={form.className}
                  disabled={team}
                    onChange={e => setForm({...form, className: e.target.value})}
                    placeholder="9-А"
                    className="w-full bg-[var(--color-bg-soft)] border border-transparent px-3.5 py-2.5 rounded-xl text-[14px] text-[var(--color-text-primary)] outline-none focus:border-[var(--color-brand)]/40 transition-colors"
                  />
                </Field>
                <Field label="Телефон">
                  <input
                    value={form.phone}
                  disabled={team}
                    onChange={e => setForm({...form, phone: e.target.value})}
                    placeholder="+7 (...)"
                    className="w-full bg-[var(--color-bg-soft)] border border-transparent px-3.5 py-2.5 rounded-xl text-[14px] text-[var(--color-text-primary)] outline-none focus:border-[var(--color-brand)]/40 transition-colors"
                  />
                </Field>
              </div>

              {(!team || teamCanReset) && (
              <Field label={team ? 'Новый пароль' : 'Новый пароль (оставь пустым, чтобы не менять)'}>
                <div className="flex gap-2">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={newPassword}
                    onChange={e => setNewPassword(e.target.value)}
                    placeholder={team ? 'не короче 6 символов' : 'не менять'}
                    autoComplete="new-password"
                    className="flex-1 bg-[var(--color-bg-soft)] border border-transparent px-3.5 py-2.5 rounded-xl text-[14px] text-[var(--color-text-primary)] outline-none focus:border-[var(--color-brand)]/40 transition-colors"
                  />
                  <button
                    onClick={() => setShowPassword(!showPassword)}
                    className="px-3 rounded-xl bg-[var(--color-bg-soft)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] text-[12px] font-medium"
                  >
                    {showPassword ? 'Скрыть' : 'Показать'}
                  </button>
                </div>
              </Field>
              )}
            </div>

            {team ? (
              teamCanReset ? (
                <div className="mt-5 flex flex-col gap-2">
                  <button
                    onClick={handleSave}
                    disabled={saving || newPassword.length < 6}
                    className="py-2.5 rounded-xl bg-[var(--color-brand)] hover:bg-[var(--color-brand-hover)] text-[var(--color-text-on-brand)] text-[14px] font-medium flex items-center justify-center gap-2 disabled:opacity-50 transition-colors"
                  >
                    {saving ? <Loader2 size={14} className="animate-spin" /> : <KeyRound size={14} />} Сменить пароль
                  </button>
                  <p className="text-[12px] text-[var(--color-text-tertiary)]">
                    Не короче 6 символов. Имя, класс и телефон меняет библиотекарь. Смена пароля записывается в журнал.
                  </p>
                </div>
              ) : (
                <p className="mt-5 text-[12px] text-[var(--color-text-tertiary)]">
                  {student.in_team ? 'Пароль участника команды не меняем.' : Number(student.id) === Number(myId) ? 'Свой пароль меняй в своём профиле.' : 'Пароль учителя меняет только библиотекарь.'}
                </p>
              )
            ) : (
            <div className="flex gap-2 mt-5">
              <button
                onClick={handleSave}
                disabled={saving}
                className="flex-1 py-2.5 rounded-xl bg-[var(--color-brand)] hover:bg-[var(--color-brand-hover)] text-[var(--color-text-on-brand)] text-[14px] font-medium flex items-center justify-center gap-2 disabled:opacity-50 transition-colors"
              >
                {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Сохранить
              </button>
              <button
                onClick={handleDelete}
                className="px-4 py-2.5 rounded-xl bg-[var(--color-danger)]/10 text-[var(--color-danger)] hover:bg-[var(--color-danger)]/15 text-[14px] font-medium flex items-center gap-2 transition-colors"
              >
                <Trash2 size={14} /> Удалить
              </button>
            </div>
            )}
          </motion.div>

          {canSeeCreds && <StudentCredentials student={student} />}
          <StudentCoins studentId={student.id} />
          {student.role !== 'teacher' && <Achievements userId={student.id} compact />}
          <VideoGallery
            studentId={student.id}
            manage
            studentName={student.name}
            books={videoBooks(history)}
            addFor={videoFor}
            onAddForDone={() => setVideoFor(null)}
            onAdded={res => setHistory(hs => hs.map(x => x.id === res.borrowId ? { ...x, [res.kind === 'video' ? 'has_video' : 'has_tedx']: true } : x))}
          />

          {/* История книг */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            className="bg-[var(--color-bg-card)] border border-[var(--color-border)] rounded-2xl p-5"
          >
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 className="text-[14px] font-semibold text-[var(--color-text-primary)]">История чтения ({history.length})</h3>
              <AddTrophy studentId={student.id} onAdded={h => setHistory(hs => [h, ...hs])} />
            </div>
            {history.length === 0 ? (
              <p className="text-[13px] text-[var(--color-text-tertiary)] text-center py-6">Пока не брал книг</p>
            ) : (
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {history.map(h => (
                  <div key={h.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 p-2.5 rounded-xl bg-[var(--color-bg-soft)]">
                    <div className="w-9 h-12 rounded overflow-hidden shrink-0 bg-[var(--color-bg-card)]">
                      {h.cover_url && <img src={h.cover_url} className="w-full h-full object-cover" />}
                    </div>
                    <div className="flex-1 min-w-[140px]">
                      <div className="text-[13px] font-semibold truncate">{h.title}</div>
                      <div className="text-[11px] text-[var(--color-text-tertiary)] truncate">{h.author}{h.own_book ? ' · своя книга' : ''}</div>
                      {(h.status === 'active' || h.status === 'overdue') && h.due_date && (
                        <div className={`text-[11px] mt-0.5 ${new Date(h.due_date) < new Date() ? 'text-[var(--color-danger)] font-semibold' : 'text-[var(--color-text-tertiary)]'}`}>
                          Вернуть до {new Date(h.due_date).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}
                        </div>
                      )}
                    </div>
                    {(h.status === 'active' || h.status === 'overdue') && !h.own_book && (
                      <ExtendDue
                        loan={{ ...h, student_name: student.name }}
                        onExtended={due => setHistory(hs => hs.map(x => x.id === h.id ? { ...x, due_date: due } : x))}
                      />
                    )}
                    {(() => {
                      const trophy = h.notes === TROPHY_NOTE
                      const [label, cls] = trophy ? ['Трофей', 'bg-[#ffc93c]/25 text-[#9a6b00]']
                        : h.status === 'active' || h.status === 'overdue' ? ['Активна', 'bg-[var(--color-brand)]/15 text-[var(--color-brand)]']
                        : h.status === 'approved' ? ['Прочитано', 'bg-[var(--color-success)]/15 text-[var(--color-success)]']
                        : h.status === 'reviewed' ? ['Отзыв на проверке', 'bg-[var(--color-warning)]/15 text-[var(--color-warning)]']
                        : h.status === 'cancelled' ? ['Убрана', 'bg-[var(--color-bg-card)] text-[var(--color-text-tertiary)]']
                        : ['Ждёт отзыва', 'bg-[#ffc93c]/25 text-[#9a6b00]']
                      return (
                        <span className="flex flex-wrap items-center justify-end gap-1.5 shrink-0">
                          {!trophy && ['returned', 'reviewed', 'approved'].includes(h.status) && [['video', 'Видео', h.has_video], ['tedx', 'TEDx', h.has_tedx]].map(([kind, name, done]) => (
                            done ? (
                              <span key={kind} className="px-2 h-6 inline-flex items-center rounded-md text-[11px] font-semibold text-[var(--color-success)] bg-[var(--color-success)]/10">✓ {name}</span>
                            ) : (
                              <button key={kind} title={`Ученик ${kind === 'video' ? 'снял видео об этой книге' : 'выступил с этой книгой на TEDx'} — добавить ссылку и начислить монеты`}
                                onClick={() => setVideoFor({ borrowId: h.id, kind })}
                                className="px-2 h-6 rounded-md text-[11px] font-semibold text-[var(--color-brand)] bg-[var(--color-brand-soft)] hover:opacity-80">
                                + {name}
                              </button>
                            )
                          ))}
                          <span className={`text-[10px] uppercase tracking-wider font-bold px-2 py-0.5 rounded ${cls}`}>{label}</span>
                          {!trophy && ['returned', 'reviewed', 'approved'].includes(h.status) && (
                            <button title={h.status === 'approved' ? 'Убрать с полки и отменить монеты за эту книгу' : 'Убрать: отзыв не нужен, в профиль не попадёт, монет нет'}
                              onClick={async () => {
                                const msg = h.status === 'approved'
                                  ? `Убрать «${h.title}» с полки ${student.name}? Монеты за эту книгу отменятся. Причина (по желанию):`
                                  : `Убрать «${h.title}»? Отзыв больше не нужен, в профиль ученика книга не попадёт. Причина (по желанию):`
                                const note = window.prompt(msg, '')
                                if (note === null) return
                                const res = await fetch(`/api/librarian/borrows/${h.id}/close`, {
                                  method: 'POST',
                                  headers: { Authorization: `Bearer ${localStorage.getItem('token')}`, 'Content-Type': 'application/json' },
                                  body: JSON.stringify({ note })
                                })
                                const d = await res.json()
                                if (!res.ok) return toast.error(d.error || 'Ошибка')
                                toast.success(d.reverted ? `Убрано · −${d.reverted} монет` : 'Убрано')
                                setHistory(hs => hs.map(x => x.id === h.id ? { ...x, status: 'cancelled' } : x))
                              }}
                              className="px-2 h-6 rounded-md text-[11px] font-semibold text-[var(--color-danger)] bg-[var(--color-danger)]/10 hover:bg-[var(--color-danger)]/15">
                              Убрать
                            </button>
                          )}
                          {trophy && (
                            <button title="Убрать трофей" onClick={async () => {
                              const res = await fetch(`/api/librarian/students/${student.id}/trophy?borrowId=${h.id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } })
                              if (res.ok) setHistory(hs => hs.filter(x => x.id !== h.id)); else toast.error('Не удалось убрать')
                            }} className="px-2 h-6 rounded-md text-[11px] font-semibold text-[var(--color-danger)] bg-[var(--color-danger)]/10 hover:bg-[var(--color-danger)]/15">Убрать</button>
                          )}
                        </span>
                      )
                    })()}
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        </div>
      </div>
      <DeleteStudent student={student} open={deleteOpen} onClose={() => setDeleteOpen(false)} onDeleted={() => router.push(`${base}/students`)} />
    </div>
  )
}

const Field = ({ label, children }) => (
  <div>
    <label className="block text-[11px] text-[var(--color-text-tertiary)] uppercase tracking-wider font-medium mb-1.5">{label}</label>
    {children}
  </div>
)

const Stat = ({ label, value, color }) => (
  <div>
    <div className="text-xl font-semibold" style={{ color }}>{value}</div>
    <div className="text-[10px] uppercase tracking-wider text-[var(--color-text-tertiary)] font-medium mt-0.5">{label}</div>
  </div>
)