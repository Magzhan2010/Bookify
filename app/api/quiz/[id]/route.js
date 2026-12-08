import { NextResponse } from 'next/server'
import pool from '../../../../lib/db'
import { requireAuth } from '../../../../lib/auth'
import { bookIdsOf, cleanSettings, cleanQuestions, cleanState } from '../../../../lib/quiz'

const ROLES = ['team', 'librarian']
const MAX_BYTES = 300_000

async function idOf(params) {
  const { id } = await params
  const n = parseInt(id, 10)
  return Number.isFinite(n) ? n : null
}

/** GET /api/quiz/:id — квиз целиком + обложки книг из вопросов. */
export async function GET(req, { params }) {
  const guard = await requireAuth(req, ROLES)
  if (!guard.ok) return guard.response
  const id = await idOf(params)
  if (!id) return NextResponse.json({ error: 'Квиз не найден' }, { status: 404 })
  try {
    const r = await pool.query(`SELECT id, title, settings, questions, state, updated_at FROM quizzes WHERE id = $1`, [id])
    if (!r.rows[0]) return NextResponse.json({ error: 'Квиз не найден' }, { status: 404 })
    const quiz = r.rows[0]
    const ids = bookIdsOf(quiz.questions)
    const books = {}
    if (ids.length) {
      const b = await pool.query(`SELECT id, title, author, cover_url FROM books WHERE id = ANY($1::int[])`, [ids])
      for (const row of b.rows) books[row.id] = row
    }
    return NextResponse.json({ quiz, books })
  } catch (e) {
    console.error('[quiz] get', e.message)
    return NextResponse.json({ error: 'Не удалось загрузить квиз' }, { status: 500 })
  }
}

/** PUT /api/quiz/:id { title, settings, questions } — сохранить настройки и вопросы. */
export async function PUT(req, { params }) {
  const guard = await requireAuth(req, ROLES)
  if (!guard.ok) return guard.response
  const id = await idOf(params)
  if (!id) return NextResponse.json({ error: 'Квиз не найден' }, { status: 404 })
  const raw = await req.text()
  if (raw.length > MAX_BYTES) return NextResponse.json({ error: 'Слишком большой квиз' }, { status: 413 })
  let body
  try { body = JSON.parse(raw) } catch { return NextResponse.json({ error: 'Неверные данные' }, { status: 400 }) }

  const title = String(body.title || '').trim().slice(0, 120)
  if (!title) return NextResponse.json({ error: 'Укажите название квиза' }, { status: 400 })
  const settings = cleanSettings(body.settings)
  const questions = cleanQuestions(body.questions, settings.rounds)
  try {
    const r = await pool.query(
      `UPDATE quizzes SET title = $2, settings = $3, questions = $4, updated_at = NOW() WHERE id = $1 RETURNING updated_at`,
      [id, title, JSON.stringify(settings), JSON.stringify(questions)]
    )
    if (!r.rows[0]) return NextResponse.json({ error: 'Квиз не найден' }, { status: 404 })
    return NextResponse.json({ ok: true, settings, questions, updated_at: r.rows[0].updated_at })
  } catch (e) {
    console.error('[quiz] save', e.message)
    return NextResponse.json({ error: 'Не удалось сохранить' }, { status: 500 })
  }
}

/** PATCH /api/quiz/:id { state } — ход игры с экрана ведущего; { reset: true } — начать заново. */
export async function PATCH(req, { params }) {
  const guard = await requireAuth(req, ROLES)
  if (!guard.ok) return guard.response
  const id = await idOf(params)
  if (!id) return NextResponse.json({ error: 'Квиз не найден' }, { status: 404 })
  const body = await req.json().catch(() => ({}))
  const state = body.reset ? {} : cleanState(body.state)
  try {
    const r = await pool.query(`UPDATE quizzes SET state = $2 WHERE id = $1 RETURNING id`, [id, JSON.stringify(state)])
    if (!r.rows[0]) return NextResponse.json({ error: 'Квиз не найден' }, { status: 404 })
    return NextResponse.json({ ok: true, state })
  } catch (e) {
    console.error('[quiz] state', e.message)
    return NextResponse.json({ error: 'Не удалось сохранить ход игры' }, { status: 500 })
  }
}

/** DELETE /api/quiz/:id */
export async function DELETE(req, { params }) {
  const guard = await requireAuth(req, ROLES)
  if (!guard.ok) return guard.response
  const id = await idOf(params)
  if (!id) return NextResponse.json({ error: 'Квиз не найден' }, { status: 404 })
  try {
    await pool.query(`DELETE FROM quizzes WHERE id = $1`, [id])
    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error('[quiz] delete', e.message)
    return NextResponse.json({ error: 'Не удалось удалить' }, { status: 500 })
  }
}
