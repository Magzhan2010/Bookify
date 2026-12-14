import { NextResponse } from 'next/server'
import pool from '../../../lib/db'
import { requireAuth } from '../../../lib/auth'

/**
 * Список желаний ученика: до 5 книг, которые он хочет прочитать, по порядку.
 * GET — мой список (с книгой из каталога, если она там есть). PUT { items: [{ title, author?, bookId? }] } — сохранить целиком.
 * Если книга есть в каталоге с тем же названием, связываем её сами — библиотекарь увидит, что её уже можно выдать.
 */
const LIST = `
  SELECT w.position, w.title, w.author, w.book_id,
         b.cover_url, b.available_copies, b.title AS book_title, b.author AS book_author
    FROM wishlist w
    LEFT JOIN books b ON b.id = w.book_id AND b.archived_at IS NULL
   WHERE w.user_id = $1
   ORDER BY w.position`

export async function GET(req) {
  const guard = await requireAuth(req, ['student', 'teacher'])
  if (!guard.ok) return guard.response
  try {
    const r = await pool.query(LIST, [guard.payload.id])
    return NextResponse.json({ items: r.rows })
  } catch (e) {
    console.error('[wishlist GET]', e.message)
    return NextResponse.json({ error: 'Не удалось загрузить список' }, { status: 500 })
  }
}

export async function PUT(req) {
  const guard = await requireAuth(req, ['student', 'teacher'])
  if (!guard.ok) return guard.response
  const body = await req.json().catch(() => ({}))
  const raw = Array.isArray(body.items) ? body.items : []
  const items = raw
    .map(it => ({
      title: String(it?.title || '').replace(/\s+/g, ' ').trim().slice(0, 120),
      author: String(it?.author || '').replace(/\s+/g, ' ').trim().slice(0, 80) || null,
      bookId: Number.isInteger(Number(it?.bookId)) && Number(it.bookId) > 0 ? Number(it.bookId) : null
    }))
    .filter(it => it.title.length >= 2)
  if (items.length > 5) return NextResponse.json({ error: 'В списке не больше 5 книг' }, { status: 400 })
  const seen = new Set()
  for (const it of items) {
    const k = it.title.toLowerCase()
    if (seen.has(k)) return NextResponse.json({ error: `«${it.title}» уже есть в списке` }, { status: 400 })
    seen.add(k)
  }

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query('DELETE FROM wishlist WHERE user_id = $1', [guard.payload.id])
    for (let i = 0; i < items.length; i++) {
      const it = items[i]
      let bookId = it.bookId
      if (bookId) {
        const ok = await client.query('SELECT 1 FROM books WHERE id = $1 AND archived_at IS NULL AND owner_id IS NULL', [bookId])
        if (!ok.rows[0]) bookId = null
      }
      if (!bookId) {
        const m = await client.query(
          `SELECT id FROM books WHERE archived_at IS NULL AND owner_id IS NULL AND lower(trim(title)) = lower($1)
            ORDER BY available_copies DESC NULLS LAST, id LIMIT 1`, [it.title])
        bookId = m.rows[0]?.id || null
      }
      await client.query(
        'INSERT INTO wishlist (user_id, position, title, author, book_id) VALUES ($1, $2, $3, $4, $5)',
        [guard.payload.id, i + 1, it.title, it.author, bookId])
    }
    await client.query('COMMIT')
    const r = await pool.query(LIST, [guard.payload.id])
    return NextResponse.json({ items: r.rows })
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {})
    console.error('[wishlist PUT]', e.message)
    return NextResponse.json({ error: 'Не удалось сохранить список' }, { status: 500 })
  } finally {
    client.release()
  }
}
