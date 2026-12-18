import type { ComponentType } from 'react'
import {
  CalendarIcon,
  FlowIcon,
  ForecastIcon,
  GuestsIcon,
  ReportIcon,
  SeatIcon,
  TicketIcon,
} from '../components/icons'

export interface Tab {
  to: string
  label: string
  Icon: ComponentType<{ className?: string }>
}

const FAN: Tab[] = [
  { to: '/fan', label: '경기', Icon: CalendarIcon },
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

interface Place {
  tabs: Tab[]
  /** 사장님과 서울시의 관리 화면인지. 팬 화면과 배치가 다르다. */
  isConsole: boolean
  shopId?: string
}

/** 지금 주소가 어느 역할의 화면인지와 그 안의 탭 */
export function placeOf(pathname: string): Place {
  const [, role, shopId] = pathname.split('/')
  if (role === 'fan') return { tabs: FAN, isConsole: false }
  if (role === 'city') return { tabs: CITY, isConsole: true }
  if (role === 'owner') return { tabs: shopId ? ownerTabs(shopId) : [], isConsole: true, shopId }
  return { tabs: [], isConsole: false }
}
