'use client'

import { useEffect, useRef } from 'react'
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'

/**
 * Скролл главной в духе «дорогих» сайтов:
 *  - SmoothScroll — колёсико мыши прокручивает плавно, с инерцией (на телефонах и при «уменьшить движение» — обычный скролл);
 *  - TextReveal — фраза закреплена и проявляется слово за словом;
 *  - StackSteps — «Как это работает»: карточки выезжают и ложатся стопкой;
 *  - CoverWall — наклонная стена обложек, ряды едут в разные стороны;
 *  - Photos — фото учеников двигаются с разной скоростью (появится, когда фото добавят).
 */

const INK = '#1f2a5c'
const BLUE = '#1a56db'
const serif = { fontFamily: 'var(--font-literata), Georgia, serif' }

/* ------------------------------------------------------------------ */
export function SmoothScroll() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    if (window.matchMedia('(pointer: coarse)').matches) return
    const root = document.documentElement
    const prev = root.style.scrollBehavior
    root.style.scrollBehavior = 'auto' // иначе браузер сам сглаживает каждый шаг и всё дёргается
    let target = window.scrollY, cur = window.scrollY, raf = 0, running = false
    const max = () => root.scrollHeight - window.innerHeight

    const step = () => {
      cur += (target - cur) * 0.11
      if (Math.abs(target - cur) < 0.5) { cur = target; running = false; window.scrollTo(0, cur); return }
      window.scrollTo(0, cur)
      raf = requestAnimationFrame(step)
    }
    const onWheel = (e) => {
      if (e.ctrlKey || e.defaultPrevented) return
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
      // Внутренние прокручиваемые блоки (списки, модалки) крутятся как обычно
      for (let el = e.target; el && el !== document.body; el = el.parentElement) {
        const oy = getComputedStyle(el).overflowY
        if ((oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight + 1) return
      }
      e.preventDefault()
      const d = e.deltaMode === 1 ? e.deltaY * 40 : e.deltaMode === 2 ? e.deltaY * window.innerHeight : e.deltaY
      if (!running) { cur = window.scrollY; target = cur }
      target = Math.max(0, Math.min(max(), target + d))
      if (!running) { running = true; raf = requestAnimationFrame(step) }
    }
    const onScroll = () => { if (!running) { cur = target = window.scrollY } }
    window.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('scroll', onScroll)
      root.style.scrollBehavior = prev
    }
  }, [])
  return null
}

/* ------------------------------------------------------------------ */
/** Главный экран мягко уходит вверх и бледнеет, пока его прокручивают. */
export function ParallaxOut({ children }) {
  const still = useReducedMotion()
  const { scrollY } = useScroll()
  const y = useTransform(scrollY, [0, 700], [0, -70])
  const opacity = useTransform(scrollY, [0, 650], [1, 0.35])
  if (still) return children
  return <motion.div style={{ y, opacity }}>{children}</motion.div>
}

/* ------------------------------------------------------------------ */
const PHRASE = 'Каждая книга школьной библиотеки теперь живёт онлайн. Ты видишь, что читают другие, берёшь книгу за минуту, пишешь отзыв — и получаешь монеты, которые меняются на призы.'

export function TextReveal() {
  const ref = useRef(null)
  const still = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  const words = PHRASE.split(' ')
  if (still) {
    return (
      <section className="max-w-[1000px] mx-auto px-6 py-28 text-center">
        <p className="text-[30px] sm:text-[44px] leading-[1.3]" style={serif}>{PHRASE}</p>
      </section>
    )
  }
  return (
    <section ref={ref} aria-label="О Bookify" className="relative h-[220vh]">
      <div className="sticky top-0 h-screen flex items-center justify-center px-6">
        <p className="max-w-[1000px] text-center text-[30px] sm:text-[46px] leading-[1.3] tracking-[-0.01em]" style={serif}>
          {words.map((w, i) => <Word key={i} progress={scrollYProgress} range={[i / words.length * 0.85, (i + 1) / words.length * 0.85]}>{w}</Word>)}
        </p>
      </div>
    </section>
  )
}
function Word({ progress, range, children }) {
  const opacity = useTransform(progress, range, [0.14, 1])
  return <motion.span style={{ opacity }}>{children} </motion.span>
}

/* ------------------------------------------------------------------ */
export function StackSteps({ books = [], photo = null }) {
  const ref = useRef(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  const cov = books.slice(0, 3)
  const cards = [
    {
      bg: '#FFFDF8', ink: INK, soft: '#3a4470', num: BLUE,
      title: 'Выбери книгу в каталоге',
      text: 'Все книги библиотеки с обложками и отзывами учеников. Сразу видно, какие свободны.',
      visual: (
        <div className="flex gap-3 sm:gap-4 items-end justify-center">
          {cov.map((b, i) => (
            <img key={b.id} src={b.cover} alt="" loading="lazy"
              className="w-[90px] sm:w-[150px] aspect-[2/3] object-cover rounded-[3px_7px_7px_3px] shadow-[0_14px_30px_rgba(31,42,92,0.22)]"
              style={{ transform: `rotate(${[-4, 0, 4][i]}deg)` }} />
          ))}
        </div>
      )
    },
    {
      bg: INK, ink: '#fff', soft: '#c9d3f0', num: '#8fb3ff',
      title: 'Забери в библиотеке',
      text: 'Библиотекарь отмечает выдачу, и книга сразу появляется у тебя в кабинете со сроком возврата.',
      visual: photo ? (
        <img src={photo.src} alt={photo.alt} loading="lazy" className="w-full h-full max-h-[380px] object-cover rounded-[22px]" />
      ) : (
        <div className="w-full max-w-[400px] rounded-[22px] bg-white/[0.07] border border-white/10 p-6 sm:p-7 flex gap-5 items-center">
          {books[3] && <img src={books[3].cover} alt="" loading="lazy" className="w-[80px] sm:w-[104px] aspect-[2/3] object-cover rounded-[3px_6px_6px_3px] shadow-[0_14px_30px_rgba(0,0,0,0.3)]" />}
          <div className="text-white min-w-0">
            <div className="text-[13px] text-[#8fb3ff] font-medium">Выдана сегодня</div>
            <div className="mt-1 text-[22px] leading-tight line-clamp-2" style={serif}>{books[3]?.title || 'Твоя книга'}</div>
            <div className="mt-3 text-[14px] text-[#c9d3f0]">Вернуть через 2 недели</div>
            <div className="mt-2 h-1.5 w-40 max-w-full rounded-full bg-white/15"><div className="h-full w-1/5 rounded-full bg-[#8fb3ff]" /></div>
          </div>
        </div>
      )
    },
    {
      bg: '#E3ECFB', ink: '#13306e', soft: '#2b3d70', num: '#1a4fc4',
      title: 'Напиши отзыв',
      text: 'Прочитал — расскажи, что взял из книги. Команда проверит отзыв и одобрит.',
      visual: (
        <div className="w-full max-w-[440px] rounded-[22px] bg-[#FFFDF8] p-6 sm:p-7 shadow-[0_18px_40px_rgba(31,42,92,0.14)] rotate-2 flex flex-col gap-4">
          <p className="text-[18px] sm:text-[20px] leading-[1.45] italic text-[#1f2a5c]" style={serif}>«Понял, почему бросал спорт через неделю. Теперь отмечаю каждый день».</p>
          <span className="self-start px-3 py-1 border-2 border-[#1a56db] rounded-lg text-[13px] font-semibold text-[#1a56db] -rotate-[5deg]">Одобрено</span>
        </div>
      )
    },
    {
      bg: BLUE, ink: '#fff', soft: '#e1eaff', num: '#cfe0ff',
      title: 'Получи монеты',
      text: 'До 55 монет за книгу. Меняй их на мерч школы в магазине призов, а класс поднимается в рейтинге.',
      visual: (
        <div className="relative w-[280px] sm:w-[440px] h-[170px] sm:h-[260px]" aria-hidden>
          {[[5, -12, '0%', '22%'], [10, -2, '18%', '10%'], [25, 9, '36%', '22%']].map(([v, r, l, t]) => (
            <img key={v} src={`/coins/${v}.webp`} alt="" loading="lazy"
              className="absolute w-[64%] rounded-[14px] shadow-[0_18px_36px_rgba(10,20,60,0.3)]"
              style={{ left: l, top: t, transform: `rotate(${r}deg)` }} />
          ))}
        </div>
      )
    }
  ]
  const n = cards.length
  return (
    <section id="steps" aria-label="Как это работает" className="scroll-mt-20 pt-28 sm:pt-32">
      <div className="max-w-[1280px] mx-auto px-5 sm:px-10 lg:px-12">
        <h2 className="text-[34px] sm:text-[44px] leading-[1.1] font-medium mb-8 sm:mb-10" style={serif}>Как это работает</h2>
      </div>
      <div ref={ref} className="max-w-[1280px] mx-auto px-5 sm:px-10 lg:px-12">
        {cards.map((c, i) => (
          <StackCard key={c.title} card={c} i={i} n={n} progress={scrollYProgress} />
        ))}
      </div>
    </section>
  )
}
function StackCard({ card: c, i, n, progress }) {
  const still = useReducedMotion()
  const scale = useTransform(progress, [i / n, 1], [1, 1 - (n - 1 - i) * 0.045])
  const last = i === n - 1
  return (
    <div className={last ? '' : 'h-[78vh] sm:h-[85vh]'}>
      <motion.article
        className="sticky rounded-[28px] sm:rounded-[32px] p-7 sm:p-12 lg:p-14 grid md:grid-cols-[minmax(0,0.9fr)_minmax(0,1fr)] gap-8 md:gap-12 items-center min-h-[440px] md:min-h-[520px] origin-top shadow-[0_-8px_40px_rgba(31,42,92,0.12)]"
        style={{ top: `calc(88px + ${i * 18}px)`, background: c.bg, scale: still ? 1 : scale }}
      >
        <div className="flex flex-col gap-4">
          <span className="text-[22px]" style={{ ...serif, color: c.num }}>{String(i + 1).padStart(2, '0')}</span>
          <h3 className="text-[32px] sm:text-[44px] leading-[1.08] font-medium" style={{ ...serif, color: c.ink }}>{c.title}</h3>
          <p className="text-[16px] sm:text-[18px] leading-[1.6] max-w-[30em]" style={{ color: c.soft }}>{c.text}</p>
        </div>
        <div className="flex items-center justify-center">{c.visual}</div>
      </motion.article>
    </div>
  )
}

/* ------------------------------------------------------------------ */
export function CoverWall({ books = [] }) {
  const ref = useRef(null)
  const still = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const r1 = useTransform(scrollYProgress, [0, 1], [-200, -1100])
  const r2 = useTransform(scrollYProgress, [0, 1], [-1300, -400])
  const r3 = useTransform(scrollYProgress, [0, 1], [-450, -1450])
  const scale = useTransform(scrollYProgress, [0, 0.5], [1.15, 1])
  if (books.length < 6) return null
  // Каждая книга — в одном ряду; ряды начинаются с разных книг, повторов рядом нет
  const rows = [0, 1, 2].map(r => books.filter((_, i) => i % 3 === r))
  const fill = (row) => row.length >= 14 ? row : [...row, ...row, ...row].slice(0, 14)
  const speeds = [r1, r2, r3]
  return (
    <section ref={ref} aria-label="Что сейчас читают в школе" className="relative mt-20 sm:mt-28 h-[90vh] min-h-[640px] overflow-hidden" style={{ background: INK }}>
      <motion.div aria-hidden className="absolute -left-[15%] -right-[15%] top-[-6%] bottom-[-6%] flex flex-col justify-center gap-5 sm:gap-6 origin-center"
        style={{ rotate: -7, scale: still ? 1 : scale }}>
        {rows.map((row, k) => (
          <motion.div key={k} className="flex gap-4 sm:gap-6 w-max" style={{ x: still ? -300 : speeds[k] }}>
            {fill(row).map((b, i) => (
              <img key={`${b.id}-${i}`} src={b.cover} alt="" loading="lazy"
                className="w-[110px] sm:w-[160px] aspect-[2/3] object-cover rounded-[3px_7px_7px_3px] shadow-[0_14px_28px_rgba(0,0,0,0.3)]" />
            ))}
          </motion.div>
        ))}
      </motion.div>
      <div aria-hidden className="absolute inset-0" style={{ background: 'radial-gradient(ellipse 46% 42% at 50% 50%, rgba(31,42,92,.6), rgba(31,42,92,.1) 70%, rgba(31,42,92,0))' }} />
      <div className="absolute inset-0 flex items-center justify-center p-5">
        <div className="w-full max-w-[560px] rounded-[28px] px-7 py-9 sm:px-12 sm:py-11 text-center flex flex-col items-center gap-3.5 shadow-[0_30px_80px_rgba(0,0,0,0.35)]" style={{ background: '#F2EFE7' }}>
          <h2 className="text-[32px] sm:text-[42px] leading-[1.1] font-medium" style={serif}>Что сейчас читают в школе</h2>
          <p className="text-[16px] sm:text-[17px] leading-[1.55] text-[#3a4470]">Здесь только книги из нашей библиотеки. Любую можно взять — после отзыва придут монеты.</p>
          <a href="/library" className="mt-1.5 px-7 py-3.5 rounded-full text-[16px] font-medium text-white transition-transform hover:-translate-y-0.5" style={{ background: BLUE }}>Открыть каталог</a>
        </div>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/** Фото учеников: появляются, только когда их добавят в lib/landingPhotos.js. */
export function Photos({ photos = [] }) {
  const ref = useRef(null)
  const still = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const a = useTransform(scrollYProgress, [0, 1], [80, -80])
  const b = useTransform(scrollYProgress, [0, 1], [160, -160])
  const c = useTransform(scrollYProgress, [0, 1], [40, -40])
  const list = photos.filter(p => p.step !== 'issue').slice(0, 4)
  if (!list.length) return null
  const ys = [a, b, c, b]
  return (
    <section ref={ref} aria-label="Библиотека живёт каждый день" className="max-w-[1280px] mx-auto px-5 sm:px-10 lg:px-12 pt-28 sm:pt-32">
      <h2 className="text-[34px] sm:text-[44px] leading-[1.1] font-medium mb-10 max-w-[14em]" style={serif}>Библиотека живёт каждый день</h2>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 items-start">
        {list.map((p, i) => (
          <motion.img key={p.src} src={p.src} alt={p.alt} loading="lazy"
            className={`w-full object-cover rounded-[22px] ${i % 2 ? 'aspect-[3/4] lg:mt-16' : 'aspect-[4/5]'}`}
            style={{ y: still ? 0 : ys[i] }} />
        ))}
      </div>
    </section>
  )
}
