'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { Target, ArrowRight, PartyPopper } from 'lucide-react'
import PrizeVisual from './PrizeVisual'

const coins = n => {
  const a = Math.abs(n) % 100, b = a % 10
  if (a > 10 && a < 20) return 'монет'
  if (b === 1) return 'монета'
  if (b >= 2 && b <= 4) return 'монеты'
  return 'монет'
}

/** Цель-копилка в профиле: «до приза осталось N монет». */
export default function PrizeGoal({ className = '' }) {
  const [data, setData] = useState(null)

  useEffect(() => {
    fetch('/api/shop/goal', { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } })
      .then(r => (r.ok ? r.json() : null))
      .then(setData)
      .catch(() => {})
  }, [])

  if (!data) return null

  if (!data.goal) {
    return (
      <Link href="/shop" className={`group flex items-center gap-4 rounded-[24px] border border-dashed border-[var(--color-border-strong)] p-5 sm:p-6 hover:border-[var(--color-brand)]/50 hover:bg-[var(--color-brand-soft)]/40 transition-colors ${className}`}>
        <span className="w-11 h-11 rounded-2xl bg-[var(--color-brand-soft)] text-[var(--color-brand)] flex items-center justify-center shrink-0"><Target size={20} /></span>
        <span className="flex-1 min-w-0">
          <span className="block text-[15px] font-semibold">Цель-копилка</span>
          <span className="block text-[13px] text-[var(--color-text-tertiary)]">Выбери приз в магазине — здесь появится полоска, сколько осталось накопить.</span>
        </span>
        <ArrowRight size={18} className="text-[var(--color-text-tertiary)] group-hover:translate-x-0.5 group-hover:text-[var(--color-brand)] transition-all shrink-0" />
      </Link>
    )
  }

  const g = data.goal
  const have = data.balance?.available ?? 0
  const left = Math.max(0, g.price - have)
  const pct = Math.min(100, Math.round((have / g.price) * 100))
  const enough = left === 0

  // Синий, в цвет карточек-монет. Движение — только полоска при первом показе.
  return (
    <section aria-label="Цель-копилка" className={`coin-tint relative overflow-hidden rounded-[24px] p-6 sm:p-7 flex flex-col gap-4 ${className}`}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <span className="text-[14px] font-medium text-[#1a4fc4] dark:text-[#9dbcff]">Копишь на приз</span>
          <h2 className="mt-1 text-[24px] sm:text-[28px] leading-[1.15] truncate">{g.title}</h2>
        </div>
        <div className="w-[76px] sm:w-[88px] shrink-0 rounded-[18px] overflow-hidden bg-white/80 p-1">
          <PrizeVisual code={g.code} image={g.custom_image} size="sm" />
        </div>
      </div>
      <div className="flex items-baseline gap-2">
        <span className="font-book text-[44px] font-semibold leading-none tabular-nums">{have}</span>
        <span className="text-[16px] opacity-80">из {g.price} {coins(g.price)}</span>
      </div>
      <div className="h-3 rounded-full bg-[#13306e]/10 dark:bg-white/10 overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
          className="h-full rounded-full bg-[#2f6fe4]"
        />
      </div>
      <p className="text-[15px] leading-relaxed opacity-90">
        {enough
          ? <span className="inline-flex items-center gap-1.5 font-semibold"><PartyPopper size={15} /> Монет хватает — можно обменять!</span>
          : <>Осталось <b>{left} {coins(left)}</b>.{left <= 110 && ` Это примерно ${left <= 55 ? 'одна книга' : 'две книги'} с одобренным отзывом.`}</>}
      </p>
      <Link href="/shop" className="self-start mt-auto inline-flex items-center gap-1.5 px-5 py-3 rounded-full bg-[#13306e] text-white text-[15px] font-medium hover:bg-[#1a3f8c] transition-colors">
        {enough ? 'Обменять' : 'Открыть магазин'} <ArrowRight size={15} />
      </Link>
    </section>
  )
}
