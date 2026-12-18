'use client'

import Link from 'next/link'
import Image from 'next/image'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  LayoutDashboard, BookMarked, ArrowDownToLine, Search,
  Users, History, BarChart3, Sparkles, ClipboardCheck, LogOut, BookOpen, Library, PlusCircle, ArrowUpRight, Gift, Trophy, Quote, Users2, ShoppingBag, GraduationCap, Megaphone
} from 'lucide-react'
import { ThemeToggle } from '../../components/ThemeContext'
import { useTeamMe } from '../../lib/useTeamMe'
import { useMyAvatar } from '../../lib/useMyAvatar'
import MeetingBanner from '../../components/MeetingBanner'

// Меню сгруппировано: что делаешь каждый день → фонд → ученики → цифры
const navGroups = [
  {
    title: 'Ежедневно',
    items: [
      { href: '/librarian', label: 'Дашборд', icon: LayoutDashboard, exact: true },
      { href: '/librarian/requests', label: 'Заявки учеников', icon: BookMarked, badge: 'requests' },
      { href: '/librarian/issue', label: 'Выдать книгу', icon: BookOpen },
      { href: '/librarian/returns', label: 'Принять возврат', icon: ArrowDownToLine },
      { href: '/librarian/orders', label: 'Заказы призов', icon: Gift, badge: 'orders' },
      { href: '/team/meetings', label: 'Созвать собрание', icon: Megaphone }
    ]
  },
  {
    title: 'Библиотека',
    items: [
      { href: '/librarian/books', label: 'Книги', icon: Library, exact: true },
      { href: '/librarian/books/add', label: 'Добавить книгу', icon: PlusCircle },
      { href: '/librarian/lookup', label: 'У кого книга?', icon: Search },
      { href: '/librarian/wishlist', label: 'Хотят прочитать', icon: Sparkles },
      { href: '/librarian/revision', label: 'Ревизия', icon: ClipboardCheck },
      { href: '/librarian/quotes', label: 'Цитаты', icon: Quote },
      { href: '/librarian/prizes', label: 'Магазин призов', icon: ShoppingBag }
    ]
  },
  {
    title: 'Ученики',
    items: [
      { href: '/librarian/students', label: 'Ученики', icon: Users },
      { href: '/librarian/leaders', label: 'Лидеры чтения', icon: Trophy },
      { href: '/librarian/teachers', label: 'Учителя', icon: GraduationCap }
    ]
  },
  {
    title: 'Аналитика',
    items: [
      { href: '/librarian/analytics', label: 'Аналитика', icon: BarChart3 },
      { href: '/librarian/history', label: 'История', icon: History }
    ]
  }
]

export default function LibrarianLayout({ children }) {
  const pathname = usePathname()
  const router = useRouter()
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [pendingCount, setPendingCount] = useState(0)
  const [pendingOrders, setPendingOrders] = useState(0)
  const teamMe = useTeamMe()
  const myAvatar = useMyAvatar()

  // Счётчик ожидающих заявок в меню
  useEffect(() => {
    if (!ready) return
    const token = localStorage.getItem('token')
    if (!token) return

    let alive = true
    const load = async () => {
      try {
        const headers = { Authorization: `Bearer ${token}` }
        const [reqRes, ordRes] = await Promise.all([
          fetch('/api/librarian/requests?status=pending', { headers }),
          fetch('/api/librarian/orders?status=pending', { headers })
        ])
        if (reqRes.ok) {
          const data = await reqRes.json()
          if (alive) setPendingCount(Array.isArray(data) ? data.length : 0)
        }
        if (ordRes.ok) {
          const data = await ordRes.json()
          if (alive) setPendingOrders(data?.counts?.pending || 0)
        }
      } catch (e) {
        // тихо игнорируем — счётчик не критичен
      }
    }
    load()
    const timer = setInterval(load, 60000)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [ready])

  useEffect(() => {
    const token = localStorage.getItem('token')
    if (!token) {
      router.push('/login')
      return
    }
    import('../../lib/jwt').then(({ parseJwt }) => {
      const payload = parseJwt(token)
      if (!payload) {
        localStorage.removeItem('token')
        router.push('/login')
        return
      }
      if (!['librarian'].includes(payload.role)) {
        router.push('/login')
        return
      }
      setUser(payload)
      setReady(true)
    }).catch(() => {
      router.push('/login')
    })
  }, [])

  const handleLogout = () => {
    localStorage.removeItem('token')
    router.push('/')
  }

  if (!ready) {
    return (
      <div className="min-h-screen bg-[var(--color-bg-card)] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[var(--color-brand)]/30 border-t-[#1a56db] rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[var(--color-bg-soft)] text-[var(--color-text-primary)] flex">
      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 h-screen w-64 bg-[var(--color-bg-card)] border-r border-[var(--color-border)] z-50 transition-transform duration-300 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex flex-col h-full">
          <div className="px-6 py-5 border-b border-[var(--color-border)] flex items-center justify-between gap-2">
            <Link href="/librarian" className="flex items-center gap-3 min-w-0">
              <Image
                src="/lb_logo.png"
                width={44}
                height={44}
                alt="Bookify"
                className="w-11 h-11 shrink-0 object-contain"
              />
              <div className="min-w-0">
                <div className="font-semibold text-[15px] text-[var(--color-text-primary)]">Bookify</div>
                <div className="text-[10px] uppercase tracking-wider text-[var(--color-brand)] font-medium">Библиотека</div>
              </div>
            </Link>
            <ThemeToggle size="md" />
          </div>

          <nav className="flex-1 overflow-y-auto px-3 py-4">
            {navGroups.map(group => (
              <div key={group.title} className="mb-3 space-y-0.5">
                <div className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--color-text-tertiary)]">{group.title}</div>
                {group.items.map(item => {
                  const Icon = item.icon
                  const active = item.exact ? pathname === item.href : pathname.startsWith(item.href)
                  const badgeValue =
                    item.badge === 'requests' ? pendingCount :
                    item.badge === 'orders' ? pendingOrders : 0
                  const badge = badgeValue > 0 ? badgeValue : null
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setSidebarOpen(false)}
                      className={`flex items-center gap-3 px-3 py-2 rounded-lg text-[14px] font-medium transition-all ${
                        active
                          ? 'bg-[var(--color-brand)] text-white'
                          : 'text-[var(--color-text-secondary)] hover:bg-black/[0.04] hover:text-[var(--color-text-primary)]'
                      }`}
                    >
                      <Icon size={16} />
                      <span className="flex-1">{item.label}</span>
                      {badge && (
                        <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[var(--color-danger)] text-white text-[11px] font-semibold flex items-center justify-center">
                          {badge > 99 ? '99+' : badge}
                        </span>
                      )}
                    </Link>
                  )
                })}
              </div>
            ))}
            {teamMe && (
              <Link
                href="/team"
                onClick={() => setSidebarOpen(false)}
                className="mt-1 flex items-center gap-3 px-3 py-2 rounded-lg text-[14px] font-medium text-[var(--color-text-primary)] bg-[var(--color-text-primary)]/[0.05] hover:bg-[var(--color-text-primary)]/[0.08]"
              >
                <Users2 size={16} />
                <span className="flex-1">Командная платформа</span>
              </Link>
            )}
          </nav>

          <div className="p-3 border-t border-[var(--color-border)]">
            <div className="bg-[var(--color-bg-soft)] rounded-xl p-3 flex items-center gap-3 mb-2">
              <Link href="/profile" aria-label="Мой профиль — сменить аватарку" className="w-9 h-9 rounded-full overflow-hidden bg-[var(--color-brand)] flex items-center justify-center font-semibold text-white text-[13px] shrink-0">
                {myAvatar
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={myAvatar} alt="" className="w-full h-full object-cover" />
                  : user?.name?.charAt(0).toUpperCase()}
              </Link>
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-[13px] truncate text-[var(--color-text-primary)]">{user?.name}</div>
                <div className="text-[11px] text-[var(--color-text-tertiary)] truncate">Библиотекарь</div>
              </div>
            </div>
            <Link
              href="/library"
              className="w-full flex items-center justify-center gap-2 py-2 rounded-lg bg-[var(--color-bg-soft)] text-[var(--color-text-primary)] hover:bg-[var(--color-border)] transition-colors text-[13px] font-medium mb-2"
            >
              <Library size={14} /> Открыть каталог
            </Link>
            <a
              href="https://dls.edu.kz"
              target="_blank"
              rel="noopener noreferrer"
              className="w-full flex items-center justify-center gap-2 py-2 rounded-lg text-[var(--color-text-secondary)] hover:text-[var(--color-brand)] hover:bg-[var(--color-bg-soft)] transition-colors text-[13px] font-medium mb-2"
            >
              Сайт школы <ArrowUpRight size={13} />
            </a>
            <button
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-2 py-2 rounded-lg bg-[var(--color-danger)]/10 text-[var(--color-danger)] hover:bg-[var(--color-danger)]/15 transition-colors text-[13px] font-medium"
            >
              <LogOut size={14} /> Выйти
            </button>
          </div>
        </div>
      </aside>

      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 bg-black/30 backdrop-blur-sm z-40 lg:hidden"
          />
        )}
      </AnimatePresence>

      <main className="flex-1 min-w-0 lg:ml-0">
        <div className="lg:hidden sticky top-0 z-30 bg-[var(--color-bg-card)]/85 backdrop-blur-xl border-b border-[var(--color-border)] px-4 py-3 flex items-center gap-3">
          <button
            onClick={() => setSidebarOpen(true)}
            className="p-2 rounded-lg bg-[var(--color-bg-soft)]"
          >
            <div className="flex flex-col gap-1 text-[var(--color-text-primary)]">
              <span className="w-4 h-[1.5px] bg-current rounded-full" />
              <span className="w-4 h-[1.5px] bg-current rounded-full" />
              <span className="w-4 h-[1.5px] bg-current rounded-full" />
            </div>
          </button>
          <span className="text-[14px] font-semibold text-[var(--color-text-primary)]">Bookify · Библиотека</span>
        </div>

        <div className="p-4 sm:p-6 lg:p-8">
          <MeetingBanner className="mb-6" />
          {children}
        </div>
      </main>
    </div>
  )
}