import type { ComponentType } from 'react'
import { NavLink, useLocation } from 'react-router'
import {
  CalendarIcon,
  FlowIcon,
  ForecastIcon,
  GuestsIcon,
  ReportIcon,
  SeatIcon,
  TicketIcon,
} from './icons'

interface Tab {
  to: string
  label: string
  Icon: ComponentType<{ className?: string }>
}

const FAN: Tab[] = [
  { to: '/fan', label: '경기 목록', Icon: CalendarIcon },
  { to: '/fan/reservations', label: '내 예약', Icon: TicketIcon },
  { to: '/fan/walk-in', label: '바로 앉을 자리', Icon: SeatIcon },
]

const CITY: Tab[] = [
  { to: '/city', label: '경기별 리포트', Icon: ReportIcon },
  { to: '/city/flow', label: '골목 흐름', Icon: FlowIcon },
]

function ownerTabs(shopId: string): Tab[] {
  const base = `/owner/${shopId}`
  return [
    { to: base, label: '예보', Icon: ForecastIcon },
    { to: `${base}/seats`, label: '자리 내놓기', Icon: SeatIcon },
    { to: `${base}/today`, label: '오늘 손님', Icon: GuestsIcon },
    { to: `${base}/report`, label: '리포트', Icon: ReportIcon },
  ]
}

function tabsFor(pathname: string): Tab[] {
  const [, role, shopId] = pathname.split('/')
  if (role === 'fan') return FAN
  if (role === 'city') return CITY
  if (role === 'owner' && shopId) return ownerTabs(shopId)
  return []
}

/** 역할 안에서 화면을 옮기는 탭. 폰에서는 아래에, PC에서는 시연 띠 밑에 붙는다. */
export function RoleNav() {
  const { pathname } = useLocation()
  const tabs = tabsFor(pathname)
  if (tabs.length === 0) return null

  return (
    <nav
      aria-label="화면"
      className="safe-bottom border-t border-rule bg-white md:border-t-0 md:border-b"
    >
      <ul className="mx-auto flex max-w-6xl md:gap-1 md:px-4">
        {tabs.map(({ to, label, Icon }) => (
          <li key={to} className="flex-1 md:flex-none">
            <NavLink
              to={to}
              end
              className="flex min-h-14 flex-col items-center justify-center gap-0.5 border-t-3 border-transparent text-[0.8125rem] font-medium text-muted hover:text-ink focus-visible:-outline-offset-3 aria-[current=page]:border-grass aria-[current=page]:font-bold aria-[current=page]:text-grass-dark md:min-h-12 md:flex-row md:gap-2 md:border-t-0 md:border-b-3 md:px-4 md:text-base"
            >
              <Icon className="size-6 md:size-5" />
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
