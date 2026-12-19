import { NextResponse } from 'next/server'
import pool from '../../../../../lib/db'
import { requireAuth } from '../../../../../lib/auth'
import { ensureAcademySeed, cleanCourse, cleanLesson } from '../../../../../lib/academy'

const bad = (error, status = 400) => NextResponse.json({ error }, { status })
const idOf = async params => {
  const { id } = await params
  const n = parseInt(id, 10)
  return Number.isFinite(n) && n > 0 ? n : null
}

// GET — курс, его уроки, мои сдачи и сколько человек сдали каждый урок
export async function GET(req, { params }) {
  const guard = await requireAuth(req, ['team'])
  if (!guard.ok) return guard.response
  const id = await idOf(params)
  if (!id) return bad('Курс не найден', 404)
  try {
    await ensureAcademySeed(pool)
    const course = await pool.query(`SELECT id, title, description, color FROM academy_courses WHERE id = $1`, [id])
    if (!course.rowCount) return bad('Курс не найден', 404)
    const lessons = await pool.query(
      `SELECT l.id, l.position, l.kind, l.title, l.body, l.url, l.url_label, l.prompt, l.minutes,
              s.text AS my_text, s.updated_at AS my_at,
              (SELECT COUNT(*)::int FROM academy_submissions x WHERE x.lesson_id = l.id) AS done_by
         FROM academy_lessons l
         LEFT JOIN academy_submissions s ON s.lesson_id = l.id AND s.user_id = $2
        WHERE l.course_id = $1
        ORDER BY l.position, l.id`,
      [id, guard.payload.id]
    )
    return NextResponse.json({
      course: course.rows[0],
      lessons: lessons.rows,
      is_lead: guard.payload.platform_role === 'lead'
    })
  } catch (e) {
    console.error('[academy course GET]', e)
    return bad('Ошибка сервера', 500)
  }
}

// PATCH — изменить курс (тимлид)
export async function PATCH(req, { params }) {
  const guard = await requireAuth(req, ['teamlead'])
  if (!guard.ok) return guard.response
  const id = await idOf(params)
  if (!id) return bad('Курс не найден', 404)
  const { data, error } = cleanCourse(await req.json().catch(() => ({})), { partial: true })
  if (error) return bad(error)
  const keys = Object.keys(data)
  if (!keys.length) return bad('Нечего менять')
  const sets = keys.map((k, i) => `${k} = $${i + 2}`).join(', ')
  try {
    const res = await pool.query(`UPDATE academy_courses SET ${sets} WHERE id = $1`, [id, ...keys.map(k => data[k])])
    if (!res.rowCount) return bad('Курс не найден', 404)
    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error('[academy course PATCH]', e)
    return bad('Ошибка сервера', 500)
  }
}

// DELETE — удалить курс вместе с уроками и конспектами (тимлид)
export async function DELETE(req, { params }) {
  const guard = await requireAuth(req, ['teamlead'])
  if (!guard.ok) return guard.response
  const id = await idOf(params)
  if (!id) return bad('Курс не найден', 404)
  try {
    await pool.query(`DELETE FROM academy_courses WHERE id = $1`, [id])
    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error('[academy course DELETE]', e)
    return bad('Ошибка сервера', 500)
  }
}

// POST — добавить урок в конец курса (тимлид)
export async function POST(req, { params }) {
  const guard = await requireAuth(req, ['teamlead'])
  if (!guard.ok) return guard.response
  const id = await idOf(params)
  if (!id) return bad('Курс не найден', 404)
  const { data, error } = cleanLesson(await req.json().catch(() => ({})))
  if (error) return bad(error)
  try {
    const res = await pool.query(
      `INSERT INTO academy_lessons (course_id, position, kind, title, body, url, url_label, prompt, minutes)
       SELECT c.id, COALESCE((SELECT MAX(position) + 1 FROM academy_lessons WHERE course_id = c.id), 0),
              $2, $3, $4, $5, $6, $7, $8
         FROM academy_courses c WHERE c.id = $1
       RETURNING id`,
      [id, data.kind, data.title, data.body ?? null, data.url ?? null, data.url_label ?? null, data.prompt ?? null, data.minutes ?? null]
    )
    if (!res.rowCount) return bad('Курс не найден', 404)
    return NextResponse.json({ id: res.rows[0].id })
  } catch (e) {
    console.error('[academy lesson POST]', e)
    return bad('Ошибка сервера', 500)
  }
}

// PUT — новый порядок уроков: { ids: [...] } (тимлид)
export async function PUT(req, { params }) {
  const guard = await requireAuth(req, ['teamlead'])
  if (!guard.ok) return guard.response
  const id = await idOf(params)
  if (!id) return bad('Курс не найден', 404)
  const body = await req.json().catch(() => ({}))
  const ids = Array.isArray(body.ids) ? body.ids.map(n => parseInt(n, 10)).filter(n => n > 0).slice(0, 200) : []
  if (!ids.length) return bad('Нет уроков')
  try {
    await pool.query(
      `UPDATE academy_lessons l SET position = o.ord - 1
         FROM unnest($2::int[]) WITH ORDINALITY AS o(id, ord)
        WHERE l.id = o.id AND l.course_id = $1`,
      [id, ids]
    )
    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error('[academy reorder]', e)
    return bad('Ошибка сервера', 500)
  }
}
