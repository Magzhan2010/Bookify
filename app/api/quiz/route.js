import { NextResponse } from 'next/server'
import pool from '../../../lib/db'
import { requireAuth } from '../../../lib/auth'
import { defaultSettings, templateQuestions } from '../../../lib/quiz'

const ROLES = ['team', 'librarian']

/** GET /api/quiz — все квизы (команда и библиотекарь). */
export async function GET(req) {
  const guard = await requireAuth(req, ROLES)
  if (!guard.ok) return guard.response
  try {
    const r = await pool.query(
      `SELECT q.id, q.title, q.updated_at, q.created_at,
              jsonb_array_length(q.questions) AS questions,
              jsonb_array_length(COALESCE(q.settings->'teams', '[]'::jsonb)) AS teams,
              jsonb_array_length(COALESCE(q.settings->'rounds', '[]'::jsonb)) AS rounds,
              q.settings->>'date' AS date, (q.state->>'step')::int AS step,
              u.name AS created_by_name
         FROM quizzes q LEFT JOIN users u ON u.id = q.created_by
        ORDER BY q.updated_at DESC`
    )
    return NextResponse.json({ quizzes: r.rows })
  } catch (e) {
    console.error('[quiz] list', e.message)
    return NextResponse.json({ error: 'Не удалось загрузить квизы' }, { status: 500 })
  }
}

/** POST /api/quiz { title, template: 'books' | 'blank' } — новый квиз. */
export async function POST(req) {
  const guard = await requireAuth(req, ROLES)
  if (!guard.ok) return guard.response
  const body = await req.json().catch(() => ({}))
  const title = String(body.title || '').trim().slice(0, 120) || 'Quiz Books'
  const settings = defaultSettings()
  const questions = body.template === 'blank' ? [] : templateQuestions()
  try {
    const r = await pool.query(
      `INSERT INTO quizzes (title, settings, questions, created_by) VALUES ($1, $2, $3, $4) RETURNING id`,
      [title, JSON.stringify(settings), JSON.stringify(questions), guard.payload.id]
    )
    return NextResponse.json({ id: r.rows[0].id })
  } catch (e) {
    console.error('[quiz] create', e.message)
    return NextResponse.json({ error: 'Не удалось создать квиз' }, { status: 500 })
  }
}
