import { NextResponse } from 'next/server'
import pool from '../../../../../lib/db'
import { requireAuth } from '../../../../../lib/auth'
import { cleanLesson } from '../../../../../lib/academy'

const bad = (error, status = 400) => NextResponse.json({ error }, { status })
const idOf = async params => {
  const { id } = await params
  const n = parseInt(id, 10)
  return Number.isFinite(n) && n > 0 ? n : null
}

// PATCH — изменить урок (тимлид)
export async function PATCH(req, { params }) {
  const guard = await requireAuth(req, ['teamlead'])
  if (!guard.ok) return guard.response
  const id = await idOf(params)
  if (!id) return bad('Урок не найден', 404)
  const { data, error } = cleanLesson(await req.json().catch(() => ({})), { partial: true })
  if (error) return bad(error)
  const keys = Object.keys(data)
  if (!keys.length) return bad('Нечего менять')
  const sets = keys.map((k, i) => `${k} = $${i + 2}`).join(', ')
  try {
    const res = await pool.query(`UPDATE academy_lessons SET ${sets} WHERE id = $1`, [id, ...keys.map(k => data[k])])
    if (!res.rowCount) return bad('Урок не найден', 404)
    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error('[academy lesson PATCH]', e)
    return bad('Ошибка сервера', 500)
  }
}

// DELETE — удалить урок (тимлид)
export async function DELETE(req, { params }) {
  const guard = await requireAuth(req, ['teamlead'])
  if (!guard.ok) return guard.response
  const id = await idOf(params)
  if (!id) return bad('Урок не найден', 404)
  try {
    await pool.query(`DELETE FROM academy_lessons WHERE id = $1`, [id])
    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error('[academy lesson DELETE]', e)
    return bad('Ошибка сервера', 500)
  }
}
