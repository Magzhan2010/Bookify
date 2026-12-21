'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import SanaOrb from './SanaOrb'

const BG = '#F5F6FA'
const INK = '#14172B'
const SOFT = '#4B5070'
const BLUE = '#4B24F2'
const EASE = [0.2, 0.8, 0.2, 1]

/** Страница-релиз «Представляем Sana»: появляется и собирается при прокрутке. */
export default function SanaIntro() {
  const [demo, setDemo] = useState({ books: [], space: false })

  // Настоящие книги из каталога: про космос, а если их нет — самые популярные (и вопрос меняется под них)
  useEffect(() => {
    const load = async () => {
      try {
        const space = await fetch('/api/books?q=' + encodeURIComponent('космос') + '&limit=3').then(x => x.json())
        if (Array.isArray(space) && space.length) return setDemo({ books: space.slice(0, 3), space: true })
        const top = await fetch('/api/books?limit=3').then(x => x.json())
        setDemo({ books: Array.isArray(top) ? top.slice(0, 3) : [], space: false })
      } catch {}
    }
    load()
  }, [])

  return (
    <div style={{ background: BG, color: INK, fontFamily: 'var(--font-onest), system-ui, sans-serif' }} className="overflow-x-clip">
      <header className="sticky top-0 z-40 backdrop-blur" style={{ background: 'rgba(245,246,250,0.85)' }}>
        <div className="max-w-[1160px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="text-[18px] font-semibold tracking-[-0.01em]">Bookify</Link>
          <Link href="/login" className="h-10 px-5 rounded-full text-[14px] font-semibold text-white inline-flex items-center" style={{ background: INK }}>Войти</Link>
        </div>
      </header>
      <Hero />
      <Statement />
      <Demo books={demo.books} space={demo.space} />
      <Abilities />
      <Steps />
      <Limits />
      <Final />
    </div>
  )
}

function Hero() {
  const ref = useRef(null)
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] })
  const scale = useTransform(scrollYProgress, [0, 1], [1, reduce ? 1 : 0.55])
  const y = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : 160])
  const fade = useTransform(scrollYProgress, [0, 0.6], [1, reduce ? 1 : 0])

  return (
    <section ref={ref} className="relative min-h-[92vh] flex items-center justify-center px-5 pt-10 pb-24 text-center">
      <div aria-hidden="true" className="absolute left-1/2 top-[8%] w-[680px] h-[680px] -translate-x-1/2 rounded-full pointer-events-none" style={{ background: 'radial-gradient(circle, rgba(123,92,255,0.18), rgba(245,246,250,0) 62%)' }} />
      <div className="relative flex flex-col items-center gap-7 max-w-[860px]">
        <motion.div style={{ scale, y }} initial={reduce ? false : { scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 1.1, ease: EASE }}>
          <SanaOrb size={200} live glow label="Знак Sana" />
        </motion.div>
        <motion.div style={{ opacity: fade }} className="flex flex-col items-center gap-6">
          <motion.p initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5, duration: 0.7, ease: EASE }} className="text-[15px] font-medium" style={{ color: BLUE }}>Представляем Sana Tau 1.1</motion.p>
          <motion.h1 initial={reduce ? false : { opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.65, duration: 0.8, ease: EASE }} className="m-0 text-[88px] sm:text-[140px] leading-[0.9] font-semibold tracking-[-0.045em] text-[#14172B]">Sana</motion.h1>
          <motion.p initial={reduce ? false : { opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.85, duration: 0.8, ease: EASE }} className="text-[19px] sm:text-[22px] leading-[1.5] max-w-[620px]" style={{ color: SOFT }}>
            ИИ-помощник библиотеки DLS. «Сана» по-казахски — сознание, разум. Она знает каталог и правила Bookify и отвечает за пару секунд.
          </motion.p>
          <motion.div initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.1, duration: 0.6 }} className="flex flex-wrap justify-center gap-3">
            <Link href="/login" className="h-[52px] px-7 rounded-full text-[16px] font-semibold text-white inline-flex items-center" style={{ background: BLUE }}>Спросить Sana</Link>
            <a href="#how" className="h-[52px] px-7 rounded-full text-[16px] font-semibold inline-flex items-center border border-[#D9DCE8] bg-white">Как она думает</a>
          </motion.div>
        </motion.div>
      </div>
    </section>
  )
}

const STATEMENT = 'Спроси о любой книге — Sana подберёт её из каталога, объяснит правила и подскажет, что делать, если что-то не получилось.'

function Statement() {
  const ref = useRef(null)
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.85', 'end 0.4'] })
  const words = STATEMENT.split(' ')
  return (
    <section ref={ref} className="max-w-[1000px] mx-auto px-5 sm:px-8 py-24">
      <p className="m-0 text-[32px] sm:text-[48px] leading-[1.2] font-semibold tracking-[-0.02em]">
        {words.map((w, i) => (
          <Word key={i} progress={scrollYProgress} range={[i / words.length, (i + 1) / words.length]} reduce={reduce}>{w}</Word>
        ))}
      </p>
    </section>
  )
}

function Word({ progress, range, reduce, children }) {
  const opacity = useTransform(progress, range, [0.15, 1])
  return <motion.span style={{ opacity: reduce ? 1 : opacity }}>{children} </motion.span>
}

function Demo({ books, space }) {
  const ref = useRef(null)
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  const m1 = useStep(scrollYProgress, 0.08, 0.2, reduce)
  const m2 = useStep(scrollYProgress, 0.3, 0.45, reduce)
  const m3 = useStep(scrollYProgress, 0.55, 0.7, reduce)
  const first = books[0]?.title

  return (
    <section ref={ref} className="relative h-[240vh]">
      <div className="sticky top-16 h-[calc(100vh-4rem)] flex items-center px-5">
        <div className="w-full max-w-[720px] mx-auto rounded-[32px] bg-white border border-[#E6E8F0] shadow-[0_30px_80px_rgba(20,24,60,0.12)] p-6 sm:p-10 flex flex-col gap-4">
          <div className="flex items-center gap-3 pb-4 border-b border-[#EEF0F6]">
            <SanaOrb size={40} />
            <div>
              <div className="text-[17px] font-semibold">Sana</div>
              <div className="text-[12px] text-[#3d7a4c]">ИИ-помощник Bookify</div>
            </div>
          </div>
          <motion.div style={{ ...m1, background: BLUE }} className="self-end max-w-[80%] px-4 py-3 rounded-[20px] rounded-br-[6px] text-white text-[17px]">
            {space ? 'Хочу что-нибудь про космос, но не слишком сложное' : 'Посоветуй, что сейчас читают в школе'}
          </motion.div>
          <motion.div style={m2} className="flex items-end gap-2.5">
            <SanaOrb size={30} />
            <div className="max-w-[85%] px-4 py-3 rounded-[20px] rounded-bl-[6px] bg-[#F2F3F8] text-[17px] leading-[1.55]">
              {first
                ? (space
                  ? <>Начни с «{first}» — она есть в каталоге. Ещё варианты ниже, возьми ту, что свободна.</>
                  : <>Сейчас чаще всего берут «{first}». Ниже ещё две популярные книги — выбирай ту, что свободна.</>)
                : <>Вот что есть в каталоге — возьми ту книгу, что свободна.</>}
            </div>
          </motion.div>
          <motion.div style={m3} className="flex gap-3 pl-10">
            {(books.length ? books : [{}, {}, {}]).map((b, i) => (
              <div key={b.id || i} className="w-[92px] sm:w-[110px]">
                <div className="aspect-[2/3] rounded-[10px] overflow-hidden bg-[#E8EAF2] shadow-[0_8px_18px_rgba(20,24,60,0.16)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {b.cover_url && <img src={b.cover_url} alt="" className="w-full h-full object-cover" />}
                </div>
                {b.title && <div className="mt-2 text-[12px] font-semibold leading-tight line-clamp-2">{b.title}</div>}
              </div>
            ))}
          </motion.div>
        </div>
      </div>
    </section>
  )
}

/** Появление элемента на отрезке прокрутки [a, b]. */
function useStep(progress, a, b, reduce) {
  const opacity = useTransform(progress, [a, b], reduce ? [1, 1] : [0, 1])
  const y = useTransform(progress, [a, b], reduce ? [0, 0] : [24, 0])
  return { opacity, y }
}

function Reveal({ children, delay = 0, className = '' }) {
  const reduce = useReducedMotion()
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-80px' }}
      transition={{ duration: 0.75, ease: EASE, delay }}
    >
      {children}
    </motion.div>
  )
}

const ABILITIES = [
  ['Советует книги', 'Скажи, что нравится, — Sana подберёт из каталога DLS и покажет, свободна ли книга.'],
  ['Знает правила', 'Сроки, отзывы, баллы, монеты, ревизия — отвечает по правилам школы, а не выдумывает.'],
  ['Помогает с сайтом', 'Заявка не одобрена, книга не пришла, что-то не работает — подскажет, что делать.']
]

function Abilities() {
  return (
    <section className="max-w-[1160px] mx-auto px-5 sm:px-8 py-24">
      <Reveal><h2 className="m-0 mb-12 text-[40px] sm:text-[56px] leading-[1.05] font-semibold tracking-[-0.03em] max-w-[14em] text-[#14172B]">Библиотекарь, который не спит</h2></Reveal>
      <div className="grid md:grid-cols-3 gap-5">
        {ABILITIES.map(([t, d], i) => (
          <Reveal key={t} delay={i * 0.1}>
            <div className="h-full rounded-[28px] bg-white border border-[#E6E8F0] p-7 flex flex-col gap-3">
              <div className="w-11 h-11 rounded-[14px]" style={{ background: ['linear-gradient(135deg,#B9A8FF,#4B24F2)', 'linear-gradient(135deg,#4B24F2,#7B5CFF)', 'linear-gradient(135deg,#7B5CFF,#9D85FF)'][i] }} />
              <h3 className="m-0 text-[22px] font-semibold text-[#14172B]">{t}</h3>
              <p className="m-0 text-[16px] leading-[1.6]" style={{ color: SOFT }}>{d}</p>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  )
}

const STEPS = [
  ['Ты спрашиваешь', 'Обычными словами, по-русски или по-казахски.'],
  ['Sana ищет', 'Находит нужные правила и книги в каталоге Bookify — так ответ опирается на факты.'],
  ['Модель отвечает', 'Коротко и своими словами, с карточками книг, которые можно сразу взять.']
]

function Steps() {
  const ref = useRef(null)
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.8', 'end 0.5'] })
  const fill = useTransform(scrollYProgress, [0, 1], [reduce ? 1 : 0, 1])
  return (
    <section id="how" ref={ref} className="max-w-[1160px] mx-auto px-5 sm:px-8 py-24 scroll-mt-20">
      <Reveal><h2 className="m-0 mb-12 text-[40px] sm:text-[56px] leading-[1.05] font-semibold tracking-[-0.03em] text-[#14172B]">Как она думает</h2></Reveal>
      <div className="relative h-[3px] rounded-full bg-[#E1E4EE] mb-8 overflow-hidden">
        <motion.div className="absolute inset-0 origin-left" style={{ scaleX: fill, background: 'linear-gradient(90deg,#B9A8FF,#4B24F2,#7B5CFF,#9D85FF)' }} />
      </div>
      <ol className="list-none m-0 p-0 grid md:grid-cols-3 gap-8">
        {STEPS.map(([t, d], i) => (
          <StepItem key={t} i={i} progress={scrollYProgress} reduce={reduce} title={t} text={d} />
        ))}
      </ol>
    </section>
  )
}

function StepItem({ i, progress, reduce, title, text }) {
  const opacity = useTransform(progress, [i / 3, i / 3 + 0.2], reduce ? [1, 1] : [0.3, 1])
  return (
    <motion.li style={{ opacity }}>
      <div className="text-[14px] font-semibold mb-2" style={{ color: BLUE }}>Шаг {i + 1}</div>
      <div className="text-[22px] font-semibold mb-2">{title}</div>
      <p className="m-0 text-[16px] leading-[1.6]" style={{ color: SOFT }}>{text}</p>
    </motion.li>
  )
}

function Limits() {
  return (
    <section className="max-w-[1160px] mx-auto px-5 sm:px-8 py-16">
      <Reveal>
        <div className="rounded-[32px] bg-white border border-[#E6E8F0] p-8 sm:p-12 flex flex-wrap gap-8">
          <h2 className="m-0 flex-[1_1_260px] text-[34px] sm:text-[42px] leading-[1.1] font-semibold tracking-[-0.02em] text-[#14172B]">Честно о границах</h2>
          <ul className="flex-[2_1_440px] m-0 pl-5 flex flex-col gap-3 text-[17px] leading-[1.55]" style={{ color: SOFT }}>
            <li>Советует только книги, которые есть в библиотеке.</li>
            <li>Не знает твоих паролей и не просит личные данные.</li>
            <li>Может ошибиться — важное уточняй у библиотекаря.</li>
            <li>Если вопросов за день слишком много, отвечает по правилам, без ИИ.</li>
          </ul>
        </div>
      </Reveal>
    </section>
  )
}

function Final() {
  return (
    <section className="px-5 sm:px-8 pt-24 pb-20 text-center">
      <Reveal className="flex flex-col items-center gap-6">
        <SanaOrb size={96} live glow />
        <h2 className="m-0 text-[48px] sm:text-[72px] leading-[1] font-semibold tracking-[-0.04em] text-[#14172B]">Спроси Sana</h2>
        <p className="m-0 text-[18px] leading-[1.55] max-w-[30em]" style={{ color: SOFT }}>Она уже ждёт в углу твоего кабинета Bookify.</p>
        <Link href="/login" className="h-14 px-8 rounded-full text-[17px] font-semibold text-white inline-flex items-center" style={{ background: BLUE }}>Войти в Bookify</Link>
      </Reveal>
      <p className="mt-20 text-[14px]" style={{ color: '#7a809c' }}>Сделано командой Bookify для Divergents Leadership School</p>
    </section>
  )
}
