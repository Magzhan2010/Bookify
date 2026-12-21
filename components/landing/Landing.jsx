'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useInView, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import { TextReveal, StackSteps, CoverWall, Photos } from './Scroll'
import { LANDING_PHOTOS } from '../../lib/landingPhotos'
import SanaOrb from '../sana/SanaOrb'

/* Палитра «бумага»: светлый фон, тёмно-синие чернила, фирменные синий и золотой */
const PAPER = '#F2EFE7'
const INK = '#1f2a5c'
const INK_SOFT = '#3a4470'
const MUTED = '#5a6390'
const BLUE = '#1a56db'
const GOLD = '#ffc93c'
const EASE = [0.22, 1, 0.36, 1]
// Мягкие оттенки фона hero — меняются вместе с выбранной книгой
const TINTS = ['#EFE7D6', '#DCE4F3', '#F3E6C8', '#E3E8F2', '#F5DDD6', '#DDE0EB', '#E2ECE4', '#F1DEDC', '#E9E3F0', '#E2E0DC', '#F6E8C9']

const serif = { fontFamily: 'var(--font-literata), Georgia, serif' }

export default function Landing({ books = [], wall = [], feed = [], fontClass = '' }) {
  return (
    <div className={`${fontClass} landing-paper`} style={{ background: PAPER, color: INK, fontFamily: 'var(--font-onest), system-ui, sans-serif' }}>
      <SanaSplash />
      <Header />
      <main className="overflow-x-clip">
        <Hero books={books.slice(0, 11)} />
        <SanaSection />
        <TextReveal />
        <LiveFeed initial={feed} />
        <CoverWall books={wall.length >= 6 ? wall : books} />
        <StorySection />
        <StackSteps books={books.slice(3)} photo={LANDING_PHOTOS.find(p => p.step === 'issue')} />
        <Photos photos={LANDING_PHOTOS} />
        <Beyond books={books} />
        <FinalCta />
        <SchoolFooter />
      </main>
    </div>
  )
}

/* ------------------------------------------------------------------ */
function Header() {
  return (
    <header className="sticky top-0 z-50 border-b border-[#1f2a5c]/[0.06]" style={{ background: 'rgba(242,239,231,0.92)' }}>
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2.5">
          <img src="/lb_logo.png" alt="" width={34} height={34} className="w-[34px] h-[34px] object-contain" />
          <span className="text-[21px] font-semibold" style={serif}>Bookify</span>
        </Link>
        <nav className="hidden lg:flex items-center gap-1 text-[15px] whitespace-nowrap" aria-label="Разделы главной">
          {[['#sana', 'Sana'], ['#live', 'Сейчас читают'], ['#story', 'История'], ['#steps', 'Как это работает'], ['#beyond', 'Больше, чем чтение']].map(([href, label]) => (
            <a key={href} href={href} className="px-3 py-2 rounded-full hover:bg-[#1f2a5c]/[0.06] transition-colors">{label}</a>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Link href="/register" className="hidden sm:inline-flex px-4 py-2.5 rounded-full text-[15px] font-medium hover:bg-[#1f2a5c]/[0.06] transition-colors">Для учителей</Link>
          <Link href="/login" className="px-5 py-2.5 rounded-full text-[15px] font-medium text-white transition-transform hover:-translate-y-px" style={{ background: INK }}>Войти</Link>
        </div>
      </div>
    </header>
  )
}

/* ------------------------------------------------------------------ */
/* Hero: полка из настоящих обложек. Книги листаются сами, пока ты не  */
/* наведёшь на полку; фон плавно перекрашивается под выбранную книгу.  */
/* ------------------------------------------------------------------ */
function Hero({ books }) {
  const still = useReducedMotion()
  const [active, setActive] = useState(0)
  const [paused, setPaused] = useState(false)
  const book = books[active]
  const tint = TINTS[active % TINTS.length]

  useEffect(() => {
    if (still || paused || books.length < 2) return
    const t = setInterval(() => setActive(a => (a + 1) % books.length), 4200)
    return () => clearInterval(t)
  }, [still, paused, books.length])

  return (
    <motion.section
      id="top"
      className="mx-3 sm:mx-4 mt-3 rounded-[28px] sm:rounded-[36px]"
      initial={false}
      animate={{ backgroundColor: tint }}
      transition={{ duration: 0.9, ease: 'easeInOut' }}
    >
      <div className="max-w-[1280px] mx-auto px-5 sm:px-10 lg:px-12 pt-12 sm:pt-16 grid lg:grid-cols-[1.05fr_1fr] gap-10 lg:gap-12 items-center">
        <motion.div initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.1 } } }} className="flex flex-col gap-6 sm:gap-7">
          <motion.div variants={fadeUp}>
            <Link href="/sana" className="inline-flex items-center gap-2.5 pl-1.5 pr-4 py-1.5 rounded-full bg-white/80 hover:bg-white transition-colors text-[14px] font-medium" style={{ color: INK, boxShadow: '0 1px 0 rgba(31,42,92,0.08)' }}>
              <SanaOrb size={26} />
              <span><b className="font-semibold">Новое:</b> Sana — ИИ-помощник библиотеки</span>
              <span aria-hidden="true">→</span>
            </Link>
          </motion.div>
          <motion.h1 variants={fadeUp} className="text-[40px] sm:text-[56px] lg:text-[64px] leading-[1.04] tracking-[-0.02em] font-medium" style={{ ...serif, color: INK }}>
            Библиотека, которая превращает чтение в&nbsp;навык
          </motion.h1>
          <motion.p variants={fadeUp} className="text-[17px] sm:text-[19px] leading-[1.55] max-w-[34em]" style={{ color: INK_SOFT }}>
            Берёшь книгу в библиотеке DLS, пишешь отзыв — команда проверяет и начисляет монеты. До 55 монет с одной книги и место твоего класса в рейтинге.
          </motion.p>
          <motion.div variants={fadeUp} className="flex flex-wrap gap-3">
            <Link href="/login" className="px-7 py-4 rounded-full text-white text-[16px] font-medium transition-transform hover:-translate-y-0.5" style={{ background: BLUE, boxShadow: '0 10px 30px rgba(26,86,219,0.3)' }}>Войти в кабинет</Link>
            <a href="#steps" className="px-7 py-4 rounded-full text-[16px] font-medium border transition-colors hover:bg-white" style={{ background: 'rgba(255,255,255,0.6)', borderColor: 'rgba(31,42,92,0.15)' }}>Как это работает</a>
          </motion.div>
        </motion.div>

        {book ? (
          <div className="relative mx-auto w-full max-w-[470px] h-[400px] sm:h-[440px]" aria-live="polite">
            <div className="cover-float absolute left-0 sm:left-3 top-2 w-[210px] sm:w-[250px] h-[315px] sm:h-[370px]" style={{ perspective: 1400 }}>
              <AnimatePresence initial={false} mode="wait">
                <motion.img
                  key={book.id}
                  src={book.cover}
                  alt={`Обложка книги «${book.title}»`}
                  className="absolute inset-0 w-full h-full object-cover rounded-[4px_10px_10px_4px]"
                  style={{ boxShadow: '26px 32px 54px rgba(31,42,92,0.30)', transformOrigin: 'left center' }}
                  initial={still ? { opacity: 0 } : { opacity: 0, rotateY: -40, x: 40 }}
                  animate={still ? { opacity: 1 } : { opacity: 1, rotateY: -12, x: 0 }}
                  exit={still ? { opacity: 0 } : { opacity: 0, rotateY: 8, x: -24, transition: { duration: 0.28, ease: 'easeIn' } }}
                  transition={{ duration: 0.6, ease: EASE }}
                />
              </AnimatePresence>
            </div>
            <div className="card-float absolute right-0 bottom-0 w-[220px] sm:w-[250px] rounded-[20px] bg-white p-5 shadow-[0_18px_40px_rgba(31,42,92,0.16)] min-h-[190px]">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div key={book.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.35, ease: EASE }} className="flex flex-col gap-2">
                  {book.genre && <span className="text-[13px]" style={{ color: MUTED }}>{book.genre}</span>}
                  <span className="text-[20px] leading-[1.2] font-semibold" style={serif}>{book.title}</span>
                  {book.author && <span className="text-[14px]" style={{ color: INK_SOFT }}>{book.author}</span>}
                  <div className="flex flex-wrap gap-2 mt-2">
                    {book.coins && (
                      <span className="px-2.5 py-1 rounded-full text-[13px] font-semibold" style={{ background: '#FFF3CF', color: '#7a5200' }}>до {book.coins} монет</span>
                    )}
                    {book.pages && <span className="px-2.5 py-1 rounded-full text-[13px]" style={{ background: '#EEF2FB', color: INK_SOFT }}>{book.pages} стр.</span>}
                  </div>
                  {book.readers > 0 && <span className="text-[13px] mt-1" style={{ color: MUTED }}>{readersLabel(book.readers)}</span>}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        ) : <div className="min-h-[200px]" />}
      </div>

      {books.length > 0 && (
        <div id="catalog" className="max-w-[1280px] mx-auto px-5 sm:px-10 lg:px-12" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
          <motion.div
            className="flex items-end gap-3 sm:gap-4 overflow-x-auto pt-10 pb-0 px-1 no-scrollbar"
            initial="hidden" animate="show"
            variants={{ show: { transition: { staggerChildren: 0.05, delayChildren: 0.35 } } }}
          >
            {books.map((b, i) => (
              <motion.button
                key={b.id}
                type="button"
                variants={{ hidden: { opacity: 0, y: 40 }, show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } } }}
                onMouseEnter={() => setActive(i)}
                onFocus={() => { setActive(i); setPaused(true) }}
                onClick={() => { setActive(i); setPaused(true) }}
                aria-label={`${b.title}${b.author ? ', ' + b.author : ''}`}
                aria-pressed={i === active}
                className="shrink-0 rounded-[3px_6px_6px_3px] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-4 focus-visible:outline-[#1a56db]"
              >
                <span className="shelf-float block" style={{ animationDelay: `${-((i * 0.53) % 3.4).toFixed(2)}s`, animationDuration: `${3.2 + (i % 4) * 0.35}s` }}>
                <motion.img
                  src={b.cover}
                  alt=""
                  loading={i < 6 ? 'eager' : 'lazy'}
                  className="block h-[120px] sm:h-[150px] w-auto max-w-[110px] object-cover rounded-[3px_6px_6px_3px]"
                  animate={{ y: i === active ? -22 : 0, boxShadow: i === active ? '0 22px 34px rgba(31,42,92,0.32)' : '0 10px 20px rgba(31,42,92,0.18)' }}
                  whileHover={{ y: i === active ? -22 : -10 }}
                  transition={{ type: 'spring', stiffness: 320, damping: 26 }}
                />
                </span>
              </motion.button>
            ))}
          </motion.div>
          <div className="h-3.5 rounded-t-[4px]" style={{ background: INK }} />
        </div>
      )}
    </motion.section>
  )
}

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.8, ease: EASE } }
}

function readersLabel(n) {
  const m10 = n % 10, m100 = n % 100
  const word = m10 === 1 && m100 !== 11 ? 'ученик' : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? 'ученика' : 'учеников'
  return `Брали ${n} ${word}`
}

/* ------------------------------------------------------------------ */
/* Сейчас читают: настоящие события, только класс и книга              */
/* ------------------------------------------------------------------ */
function LiveFeed({ initial }) {
  const [events, setEvents] = useState(initial)
  const [now, setNow] = useState(null)

  useEffect(() => {
    setNow(Date.now())
    const tick = setInterval(() => setNow(Date.now()), 30000)
    const load = () => fetch('/api/public/feed').then(r => (r.ok ? r.json() : null)).then(d => {
      if (d && Array.isArray(d.events) && d.events.length) setEvents(d.events)
    }).catch(() => {})
    const poll = setInterval(load, 45000)
    return () => { clearInterval(tick); clearInterval(poll) }
  }, [])

  return (
    <section id="live" className="max-w-[1280px] mx-auto px-5 sm:px-10 lg:px-12 pt-24 sm:pt-28 scroll-mt-20">
      <div className="grid lg:grid-cols-[1fr_1.3fr] gap-10 lg:gap-16 items-start">
        <Reveal className="flex flex-col gap-4">
          <div className="flex items-center gap-2.5 text-[14px] font-medium" style={{ color: BLUE }}>
            <span className="relative flex w-2.5 h-2.5">
              <span className="live-ping absolute inset-0 rounded-full" style={{ background: BLUE }} />
              <span className="relative w-2.5 h-2.5 rounded-full" style={{ background: BLUE }} />
            </span>
            Обновляется в реальном времени
          </div>
          <h2 className="text-[34px] sm:text-[44px] leading-[1.1] font-medium" style={serif}>Пока ты читаешь этот текст, кто-то в школе берёт книгу</h2>
          <p className="text-[17px] leading-[1.6]" style={{ color: INK_SOFT }}>Здесь только класс и книга — без имён. Так видно, что библиотека живёт каждый день, а не только на перемене.</p>
        </Reveal>

        <Reveal delay={0.1}>
          {events.length === 0 ? (
            <div className="rounded-[24px] bg-white p-8 text-[16px]" style={{ color: INK_SOFT }}>
              Скоро здесь появятся первые события. Возьми книгу — и твой класс будет первым в ленте.
            </div>
          ) : (
            <ul className="rounded-[24px] bg-white overflow-hidden shadow-[0_1px_0_rgba(31,42,92,0.08),0_20px_50px_rgba(31,42,92,0.08)]">
              <AnimatePresence initial={false}>
                {events.map(e => (
                  <motion.li
                    key={e.id}
                    layout
                    initial={{ opacity: 0, y: -16 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.5, ease: EASE }}
                    className="flex items-center gap-4 px-5 sm:px-6 py-4 border-b border-[#EEEAE0] last:border-b-0"
                  >
                    {e.cover
                      ? <img src={e.cover} alt="" loading="lazy" className="w-[38px] h-[54px] object-cover rounded-[2px_4px_4px_2px] shrink-0 shadow-[0_3px_8px_rgba(31,42,92,0.18)]" />
                      : <span className="w-[38px] h-[54px] rounded-[2px_4px_4px_2px] shrink-0" style={{ background: '#E3E8F2' }} />}
                    <span className="flex-1 min-w-0 text-[15px] sm:text-[16px] leading-[1.4]">
                      <strong className="font-semibold">{e.who}</strong> {ACTION[e.kind]}{' '}
                      <span className="italic" style={serif}>«{e.title}»</span>
                    </span>
                    {e.coins ? <span className="text-[14px] font-medium whitespace-nowrap" style={{ color: '#8a5d00' }}>+{e.coins} монет</span> : null}
                    <span className="text-[13px] whitespace-nowrap w-[72px] text-right" style={{ color: '#6b7299' }}>{now ? ago(e.at, now) : ''}</span>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          )}
        </Reveal>
      </div>
    </section>
  )
}

const ACTION = { took: 'взял', returned: 'вернул', approved: 'получил одобрение отзыва на' }

function ago(iso, now) {
  const m = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000))
  if (m < 1) return 'только что'
  if (m < 60) return `${m} мин`
  const h = Math.round(m / 60)
  if (h < 24) return `${h} ч`
  const d = Math.round(h / 24)
  return d < 30 ? `${d} дн` : new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })
}

/* ------------------------------------------------------------------ */
/* История: линия таймлайна прорисовывается по мере прокрутки          */
/* ------------------------------------------------------------------ */
const STORY = [
  { when: 'Март 2026', title: 'Проблема', text: 'В школьной библиотеке выдача и возврат книг фиксировались вручную, в бумажном журнале. Часть учеников удерживала книги месяцами, а установить, у кого находится конкретный экземпляр, было практически невозможно.' },
  { when: 'Весна 2026', title: 'Первая версия', text: 'Я самостоятельно написал весь код первой версии: электронный каталог из десяти книг с поиском и скачиванием, профиль ученика, избранное и личная полка. Платформа была небольшой, однако она подтвердила, что идея работает.' },
  { when: 'Весна 2026', title: 'Эксперимент с ИИ', text: 'Ученики писали конспекты прочитанных книг прямо на сайте, а проверку выполнял искусственный интеллект. Школа выступила против: по принципам DLS письменная работа выполняется от руки. Функцию я удалил — и это стало первым уроком: продукт должен соответствовать ценностям сообщества, для которого он создаётся.' },
  { when: 'Лето 2026', title: 'Пауза', text: 'Проект не получил поддержки, и я приостановил его. В течение лета я продолжал пользоваться платформой самостоятельно.', muted: true },
  { when: 'Сентябрь 2026', title: 'Перезапуск', text: 'С ростом числа учеников и пополнением библиотечного фонда я запустил Bookify повторно. На этот раз библиотекарь включила платформу в свою ежедневную работу.' },
  { when: 'Осень 2026', title: 'Монеты и мерч школы', text: 'По инициативе библиотекаря появилась система мотивации: за прочитанные книги и одобренные отзывы ученики получают монеты и обменивают их на мерч школы.', gold: true }
]

const TEAM = ['Margulan', 'Ziyada', 'Olzhas', 'Nursayat', 'Erasyl', 'Bekarys']
const TEAM_COLORS = [BLUE, INK, '#2F6B4F', '#B5502F', '#5B4B8A', '#7A5A12']

function StorySection() {
  const listRef = useRef(null)
  const { scrollYProgress } = useScroll({ target: listRef, offset: ['start 75%', 'end 60%'] })
  const line = useTransform(scrollYProgress, [0, 1], [0, 1])

  return (
    <section id="story" className="max-w-[1280px] mx-auto px-5 sm:px-10 lg:px-12 pt-28 sm:pt-32 scroll-mt-20">
      <div className="grid lg:grid-cols-[0.8fr_1.2fr] gap-10 lg:gap-[72px] items-start">
        <Reveal className="flex flex-col gap-6 lg:sticky lg:top-28">
          <h2 className="text-[40px] sm:text-[52px] leading-[1.05] font-medium" style={serif}>Как всё началось</h2>
          <p className="text-[18px] leading-[1.6]" style={{ color: INK_SOFT }}>Bookify вырос не из готовой идеи, а из наблюдения за тем, как устроена работа школьной библиотеки.</p>
          <div className="flex flex-col gap-1">
            <span className="text-[22px] font-semibold" style={serif}>Zhenis Magzhan</span>
            <span className="text-[15px]" style={{ color: MUTED }}>CEO of Bookify and team lead</span>
          </div>
          <div className="flex flex-col gap-3">
            <span className="text-[15px]" style={{ color: INK_SOFT }}>My friends and team</span>
            <ul className="flex flex-wrap gap-2.5">
              {TEAM.map((name, i) => (
                <motion.li key={name}
                  className="flex items-center gap-2.5 pl-1.5 pr-4 py-1.5 rounded-full bg-white shadow-[0_6px_16px_rgba(31,42,92,0.08)]"
                  initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
                  transition={{ delay: 0.15 + i * 0.08, duration: 0.5, ease: EASE }}>
                  <span aria-hidden className="w-8 h-8 rounded-full flex items-center justify-center text-[14px] font-semibold text-white" style={{ background: TEAM_COLORS[i % TEAM_COLORS.length] }}>{name[0]}</span>
                  <span className="text-[15px] font-medium">{name}</span>
                </motion.li>
              ))}
            </ul>
          </div>
        </Reveal>

        <ol ref={listRef} className="relative pl-8">
          <span aria-hidden className="absolute left-0 top-2 bottom-2 w-[2px] rounded-full" style={{ background: '#D6D1C4' }} />
          <motion.span aria-hidden className="absolute left-0 top-2 bottom-2 w-[2px] rounded-full origin-top" style={{ background: BLUE, scaleY: line }} />
          {STORY.map((s, i) => (
            <Reveal as="li" key={i} delay={0.05} className="relative pb-9 last:pb-0">
              <span aria-hidden className="absolute -left-[39px] top-1.5 w-[16px] h-[16px] rounded-full border-2"
                style={{ background: s.gold ? GOLD : PAPER, borderColor: s.muted ? '#8a8fa8' : s.gold ? INK : BLUE }} />
              <div className="text-[14px] font-medium" style={{ color: s.muted ? MUTED : BLUE }}>{s.when}</div>
              <h3 className="mt-1.5 mb-2 text-[22px] sm:text-[24px] font-medium" style={serif}>{s.title}</h3>
              <p className="text-[16px] leading-[1.65] max-w-[36em]" style={{ color: INK_SOFT }}>{s.text}</p>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Больше, чем чтение                                                  */
/* ------------------------------------------------------------------ */
const SAMPLE_REVIEW = 'Главная мысль книги — результат складывается из маленьких решений, которые мы принимаем каждый день. Я начал записывать, на что трачу время после школы, и увидел…'

function Beyond({ books }) {
  const fan = books.slice(0, 3)
  return (
    <section id="beyond" className="max-w-[1280px] mx-auto px-5 sm:px-10 lg:px-12 pt-28 sm:pt-32 scroll-mt-20">
      <Reveal className="flex flex-wrap items-end justify-between gap-6 mb-10">
        <h2 className="text-[40px] sm:text-[52px] leading-[1.05] font-medium" style={serif}>Больше, чем чтение</h2>
        <p className="text-[17px] leading-[1.6] max-w-[30em]" style={{ color: INK_SOFT }}>Книга в Bookify — только начало. После неё ты пишешь, снимаешь и выступаешь, а каждый шаг приносит монеты.</p>
      </Reveal>

      <div className="grid md:grid-cols-3 md:grid-rows-[minmax(270px,auto)_minmax(270px,auto)_auto] gap-4">
        {/* Читай */}
        <Tile className="md:row-span-2 bg-white flex flex-col justify-between gap-6 overflow-hidden">
          <div className="flex flex-col gap-2.5">
            <h3 className="text-[30px] font-medium" style={serif}>Читай</h3>
            <p className="text-[16px] leading-[1.55]" style={{ color: INK_SOFT }}>Художественная литература, история, саморазвитие — бери книгу в каталоге и забирай в библиотеке.</p>
          </div>
          <motion.div className="relative h-[300px]" initial="rest" whileHover="open" animate="rest">
            {fan.map((b, i) => {
              const side = i === 0 ? -1 : i === 2 ? 1 : 0
              return (
                <motion.img key={b.id} src={b.cover} alt="" loading="lazy"
                  className="absolute left-1/2 bottom-2 w-auto object-cover rounded-[3px_6px_6px_3px] shadow-[0_18px_36px_rgba(31,42,92,0.26)]"
                  style={{ height: side === 0 ? 270 : 230, zIndex: side === 0 ? 2 : 1, marginLeft: side === 0 ? -85 : -75 }}
                  variants={{
                    rest: { x: side * 70, rotate: side * 8, y: 0 },
                    open: { x: side * 105, rotate: side * 13, y: side === 0 ? -12 : 0 }
                  }}
                  transition={{ type: 'spring', stiffness: 200, damping: 20 }} />
              )
            })}
          </motion.div>
        </Tile>

        {/* Пиши */}
        <Tile className="md:col-span-2 grid sm:grid-cols-[0.8fr_1.2fr] gap-7 items-center" style={{ background: INK, color: '#fff' }}>
          <div className="flex flex-col gap-2.5">
            <h3 className="text-[30px] font-medium" style={serif}>Пиши</h3>
            <p className="text-[16px] leading-[1.55]" style={{ color: '#cdd3f0' }}>Отзыв своими словами. Команда читает каждый и одобряет — или возвращает с комментарием.</p>
          </div>
          <TypingReview />
        </Tile>

        {/* Снимай */}
        <Tile className="flex flex-col justify-between gap-5 overflow-hidden" style={{ background: '#12183a', color: '#fff' }}>
          <div className="flex items-center justify-between">
            <h3 className="text-[30px] font-medium" style={serif}>Снимай</h3>
            <span className="flex items-center gap-2 text-[13px] font-semibold" style={{ color: '#ff8a80' }}>
              <span className="rec-dot w-2.5 h-2.5 rounded-full" style={{ background: '#ff5a4f' }} />REC
            </span>
          </div>
          <div className="relative h-[124px] rounded-[14px] overflow-hidden flex items-center justify-center" style={{ background: '#1f2a5c' }}>
            {books[3] && <img src={books[3].cover} alt="" loading="lazy" className="kenburns absolute inset-0 w-full h-full object-cover opacity-45" />}
            <span className="relative w-[52px] h-[52px] rounded-full bg-white flex items-center justify-center">
              <svg width="18" height="18" viewBox="0 0 24 24" fill={INK} aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
            </span>
          </div>
          <p className="text-[15px] leading-[1.5]" style={{ color: '#cdd3f0' }}>Видеообзор на книгу. Лучшие попадают на главную страницу.</p>
        </Tile>

        {/* Выступай */}
        <Tile className="flex flex-col justify-between gap-5 overflow-hidden" style={{ background: '#DCE6F3' }}>
          <h3 className="text-[30px] font-medium" style={serif}>Выступай</h3>
          <div className="relative h-[124px] flex items-end justify-center">
            <span aria-hidden className="spotlight absolute bottom-0 w-[220px] h-[124px]" style={{ background: 'radial-gradient(ellipse at 50% 100%, rgba(26,86,219,0.28), transparent 70%)' }} />
            <svg width="62" height="94" viewBox="0 0 24 36" fill="none" stroke={INK} strokeWidth="1.8" strokeLinecap="round" aria-hidden="true" className="relative">
              <rect x="7" y="2" width="10" height="16" rx="5" /><path d="M4 14a8 8 0 0 0 16 0M12 22v10M7 34h10" />
            </svg>
          </div>
          <p className="text-[15px] leading-[1.5]" style={{ color: INK_SOFT }}>Расскажи о прочитанной книге со сцены — на школьных выступлениях в формате TEDx.</p>
        </Tile>

        {/* Итог */}
        <Tile className="md:col-span-3 flex flex-wrap items-center justify-between gap-8 overflow-hidden" style={{ background: GOLD }}>
          <div className="flex flex-col gap-2">
            <span className="text-[32px] sm:text-[44px] leading-[1.05] font-medium" style={serif}>До 55 монет с одной книги</span>
            <span className="text-[16px]" style={{ color: '#3a3410' }}>Монеты меняются на мерч школы: блокноты, кружки, хайлайтеры.</span>
          </div>
          <CoinFan />
        </Tile>
      </div>
    </section>
  )
}

function Tile({ className = '', style, children }) {
  return (
    <motion.div
      className={`rounded-[28px] p-7 sm:p-8 ${className}`}
      style={style}
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.7, ease: EASE }}
    >
      {children}
    </motion.div>
  )
}

/** Отзыв печатается, когда блок появляется на экране, затем ставится штамп. */
function TypingReview() {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, margin: '-80px' })
  const still = useReducedMotion()
  const [n, setN] = useState(0)
  const done = still || n >= SAMPLE_REVIEW.length

  useEffect(() => {
    if (!inView || still) return
    let i = 0
    const t = setInterval(() => {
      i += 2
      setN(Math.min(i, SAMPLE_REVIEW.length))
      if (i >= SAMPLE_REVIEW.length) clearInterval(t)
    }, 28)
    return () => clearInterval(t)
  }, [inView, still])

  return (
    <div ref={ref} className="relative rounded-[18px] p-6 -rotate-[1.5deg] shadow-[0_18px_40px_rgba(0,0,0,0.25)]" style={{ background: '#FBFAF7', color: INK }}>
      <div className="text-[13px] mb-2" style={{ color: MUTED }}>Пример отзыва</div>
      <p className="text-[16px] sm:text-[17px] leading-[1.55] min-h-[130px]" style={serif}>
        <span className="sr-only">{SAMPLE_REVIEW}</span>
        <span aria-hidden>{still ? SAMPLE_REVIEW : SAMPLE_REVIEW.slice(0, n)}{!done && <span className="caret">|</span>}</span>
      </p>
      <AnimatePresence>
        {done && (
          <motion.span
            className="absolute right-4 -bottom-4 px-3.5 py-1.5 rounded-[8px] border-[3px] text-[18px] font-semibold tracking-[0.08em]"
            style={{ borderColor: BLUE, color: BLUE, background: 'rgba(251,250,247,0.94)' }}
            initial={still ? { opacity: 1, rotate: -12 } : { opacity: 0, scale: 2.2, rotate: -24 }}
            animate={{ opacity: 1, scale: 1, rotate: -12 }}
            transition={{ type: 'spring', stiffness: 420, damping: 18 }}
          >
            ОДОБРЕНО
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  )
}

function CoinFan() {
  const coins = [[5, -8, 76], [10, 3, 84], [25, -3, 92]]
  return (
    <div className="flex items-center" aria-hidden>
      {coins.map(([v, rot, h], i) => (
        <motion.img key={v} src={`/coins/${v}.webp`} alt="" loading="lazy"
          className="rounded-[12px] shadow-[0_12px_24px_rgba(31,42,92,0.22)]"
          style={{ height: h, marginLeft: i ? -40 : 0 }}
          initial={{ opacity: 0, y: 30, rotate: 0 }}
          whileInView={{ opacity: 1, y: 0, rotate: rot }}
          whileHover={{ y: -8, rotate: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.15 + i * 0.1, type: 'spring', stiffness: 220, damping: 18 }} />
      ))}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/**
 * Заставка «Представляем Sana» на 3 секунды при первом заходе на главную.
 * Анимация на чистом CSS (globals.css, .sana-splash) — играет сразу, ещё до загрузки скриптов.
 * Скрипт до заставки прячет её тем, кто уже видел, и тем, кто выключил анимации в системе.
 */
const SPLASH_KEY = 'bookify.sanaIntro'

function SanaSplash() {
  const [gone, setGone] = useState(false)

  useEffect(() => {
    let seen = document.documentElement.dataset.sanaIntro === 'seen'
    try { seen = seen || !!localStorage.getItem(SPLASH_KEY); localStorage.setItem(SPLASH_KEY, '1') } catch {}
    if (seen) { setGone(true); return }
    const t = setTimeout(() => setGone(true), 3400)
    const onKey = e => { if (e.key === 'Escape') setGone(true) }
    window.addEventListener('keydown', onKey)
    return () => { clearTimeout(t); window.removeEventListener('keydown', onKey) }
  }, [])

  if (gone) return null
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: "try{if(localStorage.getItem('" + SPLASH_KEY + "'))document.documentElement.dataset.sanaIntro='seen'}catch(e){}" }} />
      <div className="sana-splash fixed inset-0 z-[3000] flex flex-col items-center justify-center gap-6 px-6 text-center" style={{ background: '#F5F6FA', color: '#14172B' }} onClick={() => setGone(true)}>
        <div aria-hidden="true" className="absolute w-[620px] h-[620px] rounded-full" style={{ background: 'radial-gradient(circle, rgba(123,92,255,0.2), rgba(245,246,250,0) 62%)' }} />
        <div className="s-orb relative"><SanaOrb size={170} live glow label="Знак Sana" /></div>
        <p className="s-up relative text-[15px] font-semibold" style={{ color: '#4B24F2', animationDelay: '0.55s' }}>Новое в Bookify</p>
        <p className="s-up relative text-[76px] sm:text-[110px] leading-[0.9] font-semibold tracking-[-0.045em]" style={{ animationDelay: '0.7s' }}>Sana</p>
        <p className="s-up relative text-[18px] sm:text-[20px]" style={{ color: '#4B5070', animationDelay: '0.9s' }}>ИИ-помощник библиотеки DLS</p>
        <button type="button" onClick={() => setGone(true)} className="s-up absolute bottom-8 px-4 py-2 rounded-full text-[14px] font-medium hover:bg-black/[0.05]" style={{ color: '#4B5070', animationDelay: '1.2s' }}>Пропустить</button>
      </div>
    </>
  )
}

/* ------------------------------------------------------------------ */
/** Анонс ИИ-помощника Sana, подробности — на /sana */
function SanaSection() {
  return (
    <section id="sana" className="max-w-[1280px] mx-auto px-5 sm:px-10 lg:px-12 pt-16 sm:pt-20 scroll-mt-20">
      <Reveal>
        <div className="rounded-[32px] bg-white overflow-hidden flex flex-wrap items-center gap-10 p-8 sm:p-14" style={{ boxShadow: '0 1px 0 rgba(31,42,92,0.06)' }}>
          <div className="flex-[1_1_420px] min-w-0 flex flex-col gap-5">
            <span className="self-start inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[13px] font-semibold" style={{ background: '#EFEBFF', color: '#4B24F2' }}>Новое в Bookify: Sana Tau 1.1</span>
            <h2 className="text-[40px] sm:text-[56px] leading-[1.02] font-semibold tracking-[-0.03em]">Знакомься, Sana</h2>
            <p className="text-[18px] leading-[1.6] max-w-[30em]" style={{ color: INK_SOFT }}>ИИ-помощник библиотеки. Спроси, что почитать, как получить монеты или почему не пришла книга — Sana ответит за пару секунд и покажет книги из каталога.</p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link href="/sana" className="px-7 py-3.5 rounded-full text-[16px] font-semibold text-white transition-transform hover:-translate-y-0.5" style={{ background: '#4B24F2' }}>Подробнее о Sana</Link>
              <Link href="/login" className="px-7 py-3.5 rounded-full text-[16px] font-semibold border transition-colors hover:bg-black/[0.03]" style={{ borderColor: 'rgba(31,42,92,0.15)', color: INK }}>Войти и спросить</Link>
            </div>
          </div>
          <div className="flex-[1_1_320px] flex justify-center py-6">
            <div className="relative">
              <div aria-hidden="true" className="absolute -inset-16 rounded-full" style={{ background: 'radial-gradient(circle, rgba(123,92,255,0.18), rgba(255,255,255,0) 65%)' }} />
              <SanaOrb size={220} live glow label="Знак Sana" />
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  )
}

/* ------------------------------------------------------------------ */
function FinalCta() {
  return (
    <section className="max-w-[1280px] mx-auto px-5 sm:px-10 lg:px-12 pt-28 sm:pt-32">
      <Reveal>
        <div className="rounded-[32px] px-8 py-12 sm:p-16 flex flex-wrap items-center justify-between gap-8" style={{ background: BLUE }}>
          <h2 className="text-[34px] sm:text-[44px] leading-[1.1] font-medium text-white max-w-[14em]" style={serif}>Твоя следующая книга уже стоит на полке</h2>
          <div className="flex flex-wrap gap-3">
            <Link href="/login" className="px-8 py-4 rounded-full text-[17px] font-semibold transition-transform hover:-translate-y-0.5" style={{ background: GOLD, color: INK }}>Войти в кабинет</Link>
            <Link href="/register" className="px-8 py-4 rounded-full text-[17px] font-semibold text-white border border-white/40 hover:bg-white/10 transition-colors">Регистрация для учителей</Link>
          </div>
        </div>
      </Reveal>
    </section>
  )
}

function SchoolFooter() {
  return (
    <div className="max-w-[1280px] mx-auto px-5 sm:px-10 lg:px-12 pt-14 pb-10 flex flex-wrap justify-between gap-4 text-[14px]" style={{ color: MUTED }}>
      <span>Библиотека Divergents Leadership School</span>
      <a href="https://dls.edu.kz" target="_blank" rel="noopener noreferrer" className="hover:underline">Сайт школы</a>
    </div>
  )
}

/** Мягкое появление блока при прокрутке — один раз. */
function Reveal({ as = 'div', delay = 0, className = '', children }) {
  const Tag = motion[as]
  return (
    <Tag
      className={className}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.75, ease: EASE, delay }}
    >
      {children}
    </Tag>
  )
}
