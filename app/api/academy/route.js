import { NextResponse } from 'next/server'
import pool from '../../../lib/db'
import { requireAuth } from '../../../lib/auth'
import { ensureAcademySeed, cleanCourse } from '../../../lib/academy'

// GET /api/academy — курсы с моим прогрессом и прогресс всей команды
export async function GET(req) {
  const guard = await requireAuth(req, ['team'])
  if (!guard.ok) return guard.response
  const me = guard.payload
  try {
    await ensureAcademySeed(pool)
    const [courses, team, recent] = await Promise.all([
      pool.query(
        `SELECT c.id, c.title, c.description, c.color, c.position,
                COUNT(l.id)::int AS lessons_count,
                COUNT(s.id)::int AS done_count,
                COALESCE(SUM(l.minutes), 0)::int AS minutes
           FROM academy_courses c
           LEFT JOIN academy_lessons l ON l.course_id = c.id
           LEFT JOIN academy_submissions s ON s.lesson_id = l.id AND s.user_id = $1
          GROUP BY c.id
          ORDER BY c.position, c.id`,
        [me.id]
      ),
      pool.query(
        `SELECT u.id, u.name, u.avatar_url, tm.platform_role,
                COALESCE(json_object_agg(x.course_id, x.n) FILTER (WHERE x.course_id IS NOT NULL), '{}') AS by_course,
                COALESCE(SUM(x.n), 0)::int AS total
           FROM team_members tm
           JOIN users u ON u.id = tm.user_id
           LEFT JOIN LATERAL (
             SELECT l.course_id, COUNT(*)::int AS n
               FROM academy_submissions s JOIN academy_lessons l ON l.id = s.lesson_id
              WHERE s.user_id = u.id
              GROUP BY l.course_id
           ) x ON TRUE
          GROUP BY u.id, tm.platform_role
          ORDER BY total DESC, u.name`
      ),
      pool.query(
        `SELECT s.id, s.lesson_id, s.updated_at, u.name, u.avatar_url, l.title AS lesson_title, l.course_id
           FROM academy_submissions s
           JOIN users u ON u.id = s.user_id
           JOIN academy_lessons l ON l.id = s.lesson_id
          ORDER BY s.updated_at DESC
          LIMIT 8`
      )
    ])
    return NextResponse.json({
      courses: courses.rows,
      team: team.rows,
      recent: recent.rows,
      is_lead: me.platform_role === 'lead'
    })
  } catch (e) {
    console.error('[academy GET]', e)
    return NextResponse.json({ error: 'Ошибка сервера' }, { status: 500 })
  }
}

// POST /api/academy — новый курс (только тимлид)
export async function POST(req) {
  const guard = await requireAuth(req, ['teamlead'])
  if (!guard.ok) return guard.response
  const body = await req.json().catch(() => ({}))
  const { data, error } = cleanCourse(body)
  if (error) return NextResponse.json({ error }, { status: 400 })
  try {
    const res = await pool.query(
      `INSERT INTO academy_courses (title, description, color, position, created_by)
       VALUES ($1, $2, $3, COALESCE((SELECT MAX(position) + 1 FROM academy_courses), 0), $4)
       RETURNING id`,
      [data.title, data.description ?? null, data.color ?? null, guard.payload.id]
    )
    return NextResponse.json({ id: res.rows[0].id })
  } catch (e) {
    console.error('[academy POST]', e)
    return NextResponse.json({ error: 'Ошибка сервера' }, { status: 500 })
  }
}

// PUT /api/academy — новый порядок курсов: { ids: [...] } (тимлид)
export async function PUT(req) {
  const guard = await requireAuth(req, ['teamlead'])
  if (!guard.ok) return guard.response
  const body = await req.json().catch(() => ({}))
  const ids = Array.isArray(body.ids) ? body.ids.map(n => parseInt(n, 10)).filter(n => n > 0).slice(0, 100) : []
  if (!ids.length) return NextResponse.json({ error: 'Нет курсов' }, { status: 400 })
  try {
    await pool.query(
      `UPDATE academy_courses c SET position = o.ord - 1
         FROM unnest($1::int[]) WITH ORDINALITY AS o(id, ord)
        WHERE c.id = o.id`,
      [ids]
    )
    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error('[academy reorder courses]', e)
    return NextResponse.json({ error: 'Ошибка сервера' }, { status: 500 })
  }
}
