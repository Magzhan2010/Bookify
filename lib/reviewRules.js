/**
 * Требования к отзыву (документ школы «Кітапқа пікір жазу талаптары»).
 * Используется и в форме ученика, и при проверке, и на сервере.
 */
export const REVIEW_MIN_WORDS = 150
export const REVIEW_MAX_WORDS = 300

/** Учителя пишут развёрнутее — для них свой объём. */
export const TEACHER_MIN_WORDS = 300
export const TEACHER_MAX_WORDS = 800

/** Границы объёма отзыва по роли автора: { min, max }. */
export function reviewLimits(role) {
  return role === 'teacher'
    ? { min: TEACHER_MIN_WORDS, max: TEACHER_MAX_WORDS }
    : { min: REVIEW_MIN_WORDS, max: REVIEW_MAX_WORDS }
}

export const REVIEW_CRITERIA = [
  { code: 'length', ru: 'Объём: от 150 до 300 слов', kk: 'Көлемі: 150–300 сөз' },
  { code: 'content', ru: 'Понимание содержания книги', kk: 'Кітаптың мазмұнын түсіну' },
  { code: 'idea', ru: 'Анализ главной идеи и смысла произведения', kk: 'Шығарманың басты идеясы мен мағынасын талдау' },
  { code: 'examples', ru: 'Своё мнение с примерами из книги', kk: 'Өз пікіріңді кітаптағы мысалдармен дәлелдеу' },
  { code: 'takeaway', ru: 'Личные выводы и польза от прочтения', kk: 'Жеке қорытынды және кітаптан алған пайда' }
]

/** Слова — последовательности букв/цифр (казахские и русские буквы считаются). */
export function countWords(text) {
  const m = String(text || '').match(/[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*/gu)
  return m ? m.length : 0
}

export function reviewLengthError(text, role) {
  const { min, max } = reviewLimits(role)
  const n = countWords(text)
  if (n < min) return `Отзыв короткий: ${n} слов, нужно от ${min} до ${max}`
  if (n > max) return `Отзыв длинный: ${n} слов, нужно не больше ${max}`
  return null
}

/** Подпись критерия объёма для роли. */
export function lengthCriterion(role) {
  const { min, max } = reviewLimits(role)
  return { ru: `Объём: от ${min} до ${max} слов`, kk: `Көлемі: ${min}–${max} сөз` }
}
