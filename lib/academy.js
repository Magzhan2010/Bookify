import { ACADEMY_SEED } from './academySeed'

export const LESSON_KINDS = ['read', 'video', 'practice', 'discuss']

let seededInProcess = false

// Команда пока пропускает курс по «Пяти порокам»: один раз переносим его в конец списка.
// Дальше порядок курсов меняет тимлид в редакторе.
const MOVE_TRUST_LAST = `UPDATE academy_courses
   SET position = (SELECT COALESCE(MAX(position), 0) + 1 FROM academy_courses)
 WHERE title = 'Команда, которой доверяют'`

async function runOnce(pool, key, sql) {
  const done = await pool.query(`SELECT 1 FROM app_meta WHERE key = $1`, [key])
  if (done.rowCount) return
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query(`SELECT pg_advisory_xact_lock(730002)`)
    const ins = await client.query(`INSERT INTO app_meta (key, value) VALUES ($1, '1') ON CONFLICT (key) DO NOTHING`, [key])
    if (ins.rowCount) await client.query(sql)
    await client.query('COMMIT')
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {})
    throw e
  } finally {
    client.release()
  }
}

/**
 * Загружает стартовые курсы один раз за всю жизнь базы (метка academy_seeded в app_meta).
 * Если тимлид потом удалит все курсы — они не вернутся сами.
 */
export async function ensureAcademySeed(pool) {
  if (seededInProcess) return
  const flag = await pool.query(`SELECT 1 FROM app_meta WHERE key = 'academy_seeded'`)
  if (flag.rowCount) {
    await runOnce(pool, 'academy_trust_last', MOVE_TRUST_LAST)
    seededInProcess = true
    return
  }

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    // Блокировка, чтобы два одновременных запроса не загрузили курсы дважды
    await client.query(`SELECT pg_advisory_xact_lock(730001)`)
    const again = await client.query(`SELECT 1 FROM app_meta WHERE key = 'academy_seeded'`)
    if (!again.rowCount) {
      for (const [ci, course] of ACADEMY_SEED.entries()) {
        const c = await client.query(
          `INSERT INTO academy_courses (title, description, color, position) VALUES ($1, $2, $3, $4) RETURNING id`,
          [course.title, course.description, course.color, ci]
        )
        for (const [li, l] of course.lessons.entries()) {
          await client.query(
            `INSERT INTO academy_lessons (course_id, position, kind, title, body, url, url_label, prompt, minutes)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
            [c.rows[0].id, li, l.kind, l.title, l.body || null, l.url || null, l.url_label || null, l.prompt || null, l.minutes || null]
          )
        }
      }
      await client.query(`INSERT INTO app_meta (key, value) VALUES ('academy_seeded', '1') ON CONFLICT (key) DO NOTHING`)
      await client.query(MOVE_TRUST_LAST)
      await client.query(`INSERT INTO app_meta (key, value) VALUES ('academy_trust_last', '1') ON CONFLICT (key) DO NOTHING`)
    }
    await client.query('COMMIT')
    seededInProcess = true
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {})
    throw e
  } finally {
    client.release()
  }
}

const clip = (v, max) => {
  if (v === undefined) return undefined
  const s = String(v ?? '').trim()
  return s ? s.slice(0, max) : null
}

/** Проверяет ссылку: внутренняя (/...) или http(s). */
function cleanUrl(v) {
  const s = clip(v, 500)
  if (s == null) return s
  if (s.startsWith('/') && !s.startsWith('//')) return s
  try {
    const u = new URL(s)
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : null
  } catch {
    return null
  }
}

/** Чистит поля урока из тела запроса. Возвращает { data } или { error }. */
export function cleanLesson(body, { partial = false } = {}) {
  const data = {}
  if (body.title !== undefined || !partial) {
    data.title = clip(body.title, 160)
    if (!data.title) return { error: 'Нужно название урока' }
  }
  if (body.kind !== undefined || !partial) {
    data.kind = LESSON_KINDS.includes(body.kind) ? body.kind : 'read'
  }
  if (body.body !== undefined) data.body = clip(body.body, 4000)
  if (body.prompt !== undefined) data.prompt = clip(body.prompt, 1000)
  if (body.url_label !== undefined) data.url_label = clip(body.url_label, 60)
  if (body.url !== undefined) {
    const u = cleanUrl(body.url)
    if (body.url && String(body.url).trim() && u === null) return { error: 'Ссылка должна начинаться с https:// или /' }
    data.url = u
  }
  if (body.minutes !== undefined) {
    const m = parseInt(body.minutes, 10)
    data.minutes = Number.isFinite(m) && m > 0 ? Math.min(m, 1000) : null
  }
  return { data }
}

export function cleanCourse(body, { partial = false } = {}) {
  const data = {}
  if (body.title !== undefined || !partial) {
    data.title = clip(body.title, 120)
    if (!data.title) return { error: 'Нужно название курса' }
  }
  if (body.description !== undefined) data.description = clip(body.description, 600)
  if (body.color !== undefined) {
    data.color = /^#[0-9a-fA-F]{6}$/.test(String(body.color || '')) ? body.color : null
  }
  return { data }
}
