import { BookOpen, PlayCircle, Hammer, MessagesSquare } from 'lucide-react'

export const KINDS = {
  read: { label: 'Книга', icon: BookOpen, verb: 'Прочитал' },
  video: { label: 'Видео', icon: PlayCircle, verb: 'Посмотрел' },
  practice: { label: 'Практика', icon: Hammer, verb: 'Сделал' },
  discuss: { label: 'Обсуждение', icon: MessagesSquare, verb: 'Обсудили' }
}

export const kindOf = k => KINDS[k] || KINDS.read

export const COURSE_COLORS = ['#1f2a5c', '#1a56db', '#2f5f5b', '#5b4b8a', '#7a5a12', '#a2453a', '#3d5a80', '#1d1d1f']

export function fmtMinutes(m) {
  if (!m) return ''
  if (m < 60) return `${m} мин`
  const h = Math.floor(m / 60)
  const r = m % 60
  return r ? `${h} ч ${r} мин` : `${h} ч`
}

export const isExternal = url => /^https?:\/\//.test(url || '')
