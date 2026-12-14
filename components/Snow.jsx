'use client'

import { useEffect, useRef } from 'react'

/**
 * Падающий снег поверх сайта — зимой (декабрь–февраль).
 * Мелкие редкие снежинки, как на qazaqrepublic.com: канвас на весь экран, клики проходят сквозь него.
 * Выключается при «уменьшить движение» и останавливается, когда вкладка скрыта.
 */
const WINTER = [11, 0, 1] // декабрь, январь, февраль

export default function Snow() {
  const ref = useRef(null)

  useEffect(() => {
    if (!WINTER.includes(new Date().getMonth())) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!ctx) return

    let w = 0, h = 0, dpr = 1, raf = 0, last = 0
    let flakes = []
    const dark = () => document.documentElement.classList.contains('dark')

    const make = (anywhere) => ({
      x: Math.random() * w,
      y: anywhere ? Math.random() * h : -10,
      r: 0.8 + Math.random() * 1.8,
      vy: 18 + Math.random() * 32,            // px в секунду
      sway: 6 + Math.random() * 14,
      phase: Math.random() * Math.PI * 2,
      speed: 0.4 + Math.random() * 0.8,
      a: 0.45 + Math.random() * 0.45
    })

    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1)
      w = window.innerWidth; h = window.innerHeight
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const want = Math.round(Math.min(110, (w * h) / 14000))
      flakes = flakes.slice(0, want)
      while (flakes.length < want) flakes.push(make(true))
    }

    const frame = (t) => {
      const dt = Math.min(0.05, last ? (t - last) / 1000 : 0.016)
      last = t
      ctx.clearRect(0, 0, w, h)
      // На светлом фоне белое не видно — берём голубовато-серый, как на референсе; в тёмной теме — белый
      const rgb = dark() ? '255,255,255' : '150,168,214'
      for (const f of flakes) {
        f.phase += f.speed * dt
        f.y += f.vy * dt
        const x = f.x + Math.sin(f.phase) * f.sway
        if (f.y > h + 10) Object.assign(f, make(false))
        ctx.beginPath()
        ctx.fillStyle = `rgba(${rgb},${f.a})`
        ctx.arc(x, f.y, f.r, 0, Math.PI * 2)
        ctx.fill()
      }
      raf = requestAnimationFrame(frame)
    }

    const onVisibility = () => {
      cancelAnimationFrame(raf)
      if (!document.hidden) { last = 0; raf = requestAnimationFrame(frame) }
    }

    resize()
    raf = requestAnimationFrame(frame)
    window.addEventListener('resize', resize)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className="fixed inset-0 w-screen h-screen pointer-events-none z-[2000]"
    />
  )
}
