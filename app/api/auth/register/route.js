import { NextResponse } from 'next/server'
import pool, { ensureSchema } from '../../../../lib/db'
import bcrypt from 'bcryptjs'
import { detectRoleFromEmail } from '../../../../lib/auth'

/**
 * POST /api/auth/register — самостоятельная регистрация только для учителей (и библиотекаря из LIBRARIAN_EMAILS).
 * Ученикам аккаунт выдаёт библиотекарь — так в базу не попадают ученики с неверным классом и чужие люди.
 */
export async function POST(req) {
  const { name, email, password, isTeacher, website } = await req.json()

  // Скрытое поле: человек его не видит и не заполняет, бот — заполняет
  if (website) {
    return NextResponse.json({ error: 'Регистрация отклонена' }, { status: 400 })
  }

  if (!name || !email || !password) {
    return NextResponse.json(
      { error: 'Заполните все поля' },
      { status: 400 }
    )
  }
  if (password.length < 6) {
    return NextResponse.json(
      { error: 'Пароль должен быть минимум 6 символов' },
      { status: 400 }
    )
  }

  try {
    await ensureSchema()

    // Не больше 3 попыток в час с одного адреса и не больше 20 новых заявок учителей в сутки
    const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown'
    const recent = await pool.query(
      `SELECT
         (SELECT COUNT(*) FROM register_attempts WHERE ip = $1 AND created_at > NOW() - INTERVAL '1 hour')::int AS by_ip,
         (SELECT COUNT(*) FROM users WHERE teacher_pending AND created_at > NOW() - INTERVAL '1 day')::int AS pending_day`,
      [ip])
    if (recent.rows[0].by_ip >= 3 || recent.rows[0].pending_day >= 20) {
      return NextResponse.json({ error: 'Слишком много попыток регистрации. Попробуйте позже.' }, { status: 429 })
    }
    await pool.query('INSERT INTO register_attempts (ip) VALUES ($1)', [ip])
    await pool.query(`DELETE FROM register_attempts WHERE created_at < NOW() - INTERVAL '2 days'`)

    const exists = await pool.query(
      'SELECT id FROM users WHERE LOWER(email) = LOWER($1)',
      [email]
    )
    if (exists.rows[0]) {
      return NextResponse.json(
        { error: 'Этот email уже зарегистрирован' },
        { status: 400 }
      )
    }

    const hash = await bcrypt.hash(password, 10)
    let role = detectRoleFromEmail(email)
    if (role !== 'librarian' && isTeacher !== true) {
      return NextResponse.json({ error: 'Ученики не регистрируются сами — аккаунт выдаёт библиотекарь.' }, { status: 403 })
    }
    // Учитель регистрируется сам, но кабинет откроется после подтверждения библиотекарем
    const pending = role !== 'librarian'
    if (pending) role = 'teacher'

    await pool.query(
      `INSERT INTO users (name, email, password, role, class_name, teacher_pending)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [name, email, hash, role, null, pending]
    )

    return NextResponse.json({ success: true, role })
  } catch (err) {
    console.error('Register error:', err)

    if (err.message?.includes('ECONNREFUSED') || err.message?.includes('connect')) {
      return NextResponse.json({
        error: 'БД недоступна. Зайди на /setup или добавь его в .env.local',
        hint: 'DATABASE_URL не задан или БД не запущена'
      }, { status: 500 })
    }

    if (err.message?.includes('relation') && err.message?.includes('does not exist')) {
      return NextResponse.json({
        error: 'Таблицы в БД не созданы. Зайди на /setup чтобы создать',
        hint: 'Запусти scripts/setup-db.js'
      }, { status: 500 })
    }

    return NextResponse.json({ error: 'Ошибка регистрации' }, { status: 500 })
  }
}