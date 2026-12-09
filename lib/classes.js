/**
 * Классы учеников. Раньше класс вводили свободным текстом, и в базу попадало что угодно:
 * «1», «7 а», «9 класс». Теперь класс приводится к одному виду: номер 5–11 и, если есть, буква («9», «9А»).
 */
export const GRADES = ['5', '6', '7', '8', '9', '10', '11']

// Латинские буквы, которые выглядят как русские, — частая ошибка при наборе
const LATIN = { A: 'А', B: 'В', C: 'С', E: 'Е', H: 'Н', K: 'К', M: 'М', O: 'О', P: 'Р', T: 'Т', X: 'Х' }

/** «9 а», «9-А», «9 класс», «9a» → «9А». Пустое → ''. Неверное → null. */
export function normalizeClass(raw) {
  const s = String(raw ?? '').trim()
  if (!s) return ''
  const m = s.toUpperCase().replace(/\s+/g, ' ').match(/^(\d{1,2})\s*[-–]?\s*([А-ЯЁA-Z])?\s*(КЛАСС|КЛ\.?|СЫНЫП)?$/)
  if (!m) return null
  const grade = String(parseInt(m[1], 10))
  if (!GRADES.includes(grade)) return null
  const letter = m[2] ? (LATIN[m[2]] || m[2]) : ''
  if (letter && !/[А-ЯЁ]/.test(letter)) return null
  return grade + letter
}

export const isValidClass = v => !!normalizeClass(v)
