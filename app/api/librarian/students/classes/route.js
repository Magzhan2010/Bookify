import { NextResponse } from 'next/server'
import pool from '../../../../../lib/db'
import { requireAuth } from '../../../../../lib/auth'
import { normalizeClass } from '../../../../../lib/classes'

/**
 * GET /api/librarian/students/classes — проверка классов учеников.
 * Возвращает все классы с количеством учеников и тех, у кого класс не указан или записан неверно
 * (например, «1» — такого класса в школе нет).
 */
export async function GET(req) {
  const guard = await requireAuth(req, ['librarian', 'team'])
  if (!guard.ok) return guard.response
  try {
    const r = await pool.query(
      `SELECT id, name, email, class_name FROM users WHERE role = 'student' ORDER BY class_name NULLS FIRST, name`)
    const counts = {}
    const problems = []
    for (const u of r.rows) {
      const raw = (u.class_name || '').trim()
      const norm = normalizeClass(raw)
      if (!raw || norm === null) problems.push({ ...u, suggestion: null, reason: raw ? 'Такого класса нет' : 'Класс не указан' })
      else if (norm !== raw) problems.push({ ...u, suggestion: norm, reason: `Записан как «${raw}»` })
      const key = raw || '—'
      counts[key] = (counts[key] || 0) + 1
    }
    const classes = Object.entries(counts)
      .map(([name, count]) => ({ name, count, ok: name !== '—' && normalizeClass(name) === name }))
      .sort((a, b) => a.name.localeCompare(b.name, 'ru', { numeric: true }))
    return NextResponse.json({ classes, problems, total: r.rows.length })
  } catch (e) {
    console.error('[students/classes]', e.message)
    return NextResponse.json({ error: 'Не удалось проверить классы' }, { status: 500 })
  }
}
