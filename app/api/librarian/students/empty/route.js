import { NextResponse } from 'next/server'
import pool from '../../../../../lib/db'
import { requireAuth } from '../../../../../lib/auth'
import { normalizeClass } from '../../../../../lib/classes'

/**
 * Пустые аккаунты учеников: ни одной выдачи, оценки, отзыва и монеты, не в команде.
 * Так находятся аккаунты, которые боты создали через открытую регистрацию («bot9», «bot10»…).
 * GET — список (библиотекарь и команда). POST { ids } — удалить выбранные (только библиотекарь).
 * Сервер перед удалением ещё раз проверяет, что аккаунт пустой — живого ученика так не удалить.
 */
const EMPTY = `
  u.role = 'student'
  AND NOT EXISTS (SELECT 1 FROM borrows b WHERE b.user_id = u.id)
  AND NOT EXISTS (SELECT 1 FROM book_ratings r WHERE r.user_id = u.id)
  AND NOT EXISTS (SELECT 1 FROM book_reviews v WHERE v.user_id = u.id)
  AND NOT EXISTS (SELECT 1 FROM user_points p WHERE p.user_id = u.id)
  AND NOT EXISTS (SELECT 1 FROM team_members tm WHERE tm.user_id = u.id)`

const SUSPECT = /bot|test|spam|fake|qwe|asd|zxc|admin|^[a-z]{1,3}\d*$/i

export async function GET(req) {
  const guard = await requireAuth(req, ['librarian', 'team'])
  if (!guard.ok) return guard.response
  try {
    const r = await pool.query(
      `SELECT u.id, u.name, u.email, u.class_name, u.created_at FROM users u
        WHERE ${EMPTY} ORDER BY u.created_at DESC NULLS LAST`)
    const list = r.rows.map(u => {
      const reasons = []
      if (SUSPECT.test(u.name || '') || SUSPECT.test((u.email || '').split('@')[0])) reasons.push('Похоже на бота')
      if (!u.class_name || normalizeClass(u.class_name) === null) reasons.push('Нет класса или такого класса нет')
      return { ...u, suspect: reasons.length > 0, reasons }
    })
    list.sort((a, b) => Number(b.suspect) - Number(a.suspect))
    return NextResponse.json({ accounts: list })
  } catch (e) {
    console.error('[students/empty GET]', e.message)
    return NextResponse.json({ error: 'Не удалось найти пустые аккаунты' }, { status: 500 })
  }
}

export async function POST(req) {
  const guard = await requireAuth(req, ['librarian'])
  if (!guard.ok) return guard.response
  const { ids } = await req.json().catch(() => ({}))
  const clean = [...new Set((Array.isArray(ids) ? ids : []).map(Number).filter(n => Number.isInteger(n) && n > 0))]
    .filter(id => id !== Number(guard.payload.id))
  if (!clean.length) return NextResponse.json({ error: 'Не выбраны аккаунты' }, { status: 400 })
  if (clean.length > 500) return NextResponse.json({ error: 'За раз — не больше 500' }, { status: 400 })
  try {
    const r = await pool.query(
      `DELETE FROM users u WHERE u.id = ANY($1::int[]) AND ${EMPTY} RETURNING u.id`, [clean])
    return NextResponse.json({ deleted: r.rowCount, skipped: clean.length - r.rowCount })
  } catch (e) {
    console.error('[students/empty POST]', e.message)
    return NextResponse.json({ error: 'Не удалось удалить' }, { status: 500 })
  }
}
