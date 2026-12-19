import { NextResponse } from 'next/server'
import pool from '../../../../../../lib/db'
import { requireAuth } from '../../../../../../lib/auth'

const bad = (error, status = 400) => NextResponse.json({ error }, { status })
const idOf = async params => {
  const { id } = await params
  const n = parseInt(id, 10)
  return Number.isFinite(n) && n > 0 ? n : null
}

// GET — конспекты команды по уроку. Видны тому, кто уже сдал сам (чтобы не списывать), и тимлиду.
export async function GET(req, { params }) {
  const guard = await requireAuth(req, ['team'])
  if (!guard.ok) return guard.response
  const id = await idOf(params)
  if (!id) return bad('Урок не найден', 404)
  const me = guard.payload
  try {
    if (me.platform_role !== 'lead') {
      const mine = await pool.query(`SELECT 1 FROM academy_submissions WHERE lesson_id = $1 AND user_id = $2`, [id, me.id])
      if (!mine.rowCount) return NextResponse.json({ locked: true, items: [] })
    }
    const res = await pool.query(
      `SELECT s.id, s.text, s.updated_at, u.id AS user_id, u.name, u.avatar_url
         FROM academy_submissions s
         JOIN users u ON u.id = s.user_id
        WHERE s.lesson_id = $1 AND s.user_id <> $2
        ORDER BY s.updated_at DESC`,
      [id, me.id]
    )
    return NextResponse.json({ locked: false, items: res.rows })
  } catch (e) {
    console.error('[academy submissions GET]', e)
    return bad('Ошибка сервера', 500)
  }
}

// POST — сдать урок: { text }. Проверки нет — на совесть. Повторная сдача обновляет текст.
export async function POST(req, { params }) {
  const guard = await requireAuth(req, ['team'])
  if (!guard.ok) return guard.response
  const id = await idOf(params)
  if (!id) return bad('Урок не найден', 404)
  const body = await req.json().catch(() => ({}))
  const text = String(body.text ?? '').trim().slice(0, 8000)
  if (text.length < 20) return bad('Напиши хотя бы пару предложений — минимум 20 символов')
  try {
    const res = await pool.query(
      `INSERT INTO academy_submissions (lesson_id, user_id, text)
       SELECT l.id, $2, $3 FROM academy_lessons l WHERE l.id = $1
       ON CONFLICT (lesson_id, user_id) DO UPDATE SET text = EXCLUDED.text, updated_at = NOW()
       RETURNING updated_at`,
      [id, guard.payload.id, text]
    )
    if (!res.rowCount) return bad('Урок не найден', 404)
    return NextResponse.json({ ok: true, updated_at: res.rows[0].updated_at })
  } catch (e) {
    console.error('[academy submission POST]', e)
    return bad('Ошибка сервера', 500)
  }
}

// DELETE — отменить свою сдачу
export async function DELETE(req, { params }) {
  const guard = await requireAuth(req, ['team'])
  if (!guard.ok) return guard.response
  const id = await idOf(params)
  if (!id) return bad('Урок не найден', 404)
  try {
    await pool.query(`DELETE FROM academy_submissions WHERE lesson_id = $1 AND user_id = $2`, [id, guard.payload.id])
    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error('[academy submission DELETE]', e)
    return bad('Ошибка сервера', 500)
  }
}
