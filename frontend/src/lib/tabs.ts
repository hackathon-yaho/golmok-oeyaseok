import type { ComponentType } from 'react'
import {
  CalendarIcon,
  FlowIcon,
  ForecastIcon,
  GuestsIcon,
  HomeIcon,
  ReportIcon,
  SeatIcon,
  TicketIcon,
} from '../components/icons'

export interface Tab {
  to: string
  label: string
  /** 화면 맨 위의 제목 */
  title?: string
  Icon: ComponentType<{ className?: string }>
}

const APP: Tab[] = [
  { to: '/', label: '홈', Icon: HomeIcon },
  { to: '/fan', label: '예약', title: '매진된 경기를\n골목 가게에서 같이 봐요', Icon: CalendarIcon },
  { to: '/fan/reservations', label: '티켓', title: '내 예약', Icon: TicketIcon },
  { to: '/fan/walk-in', label: '바로 앉기', title: '바로 앉을 자리', Icon: SeatIcon },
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
  /** 지금 켜진 탭의 주소 */
  current: string
  /** 팬 화면 맨 위에 쓰는 제목. 첫 화면은 스스로 쓴다. */
  title?: string
  back?: string
  shopId?: string
}

/** 지금 주소가 어느 역할의 화면인지, 그 안의 탭과 제목 */
export function placeOf(pathname: string): Place {
  const [, role, second] = pathname.split('/')
  if (role === 'city') return { tabs: CITY, current: pathname }
  if (role === 'owner') {
    return {
      tabs: second ? ownerTabs(second) : [],
      current: pathname,
      back: second ? undefined : '/',
      shopId: second,
    }
  }
  if (role === 'fan' && second === 'games') {
    return { tabs: APP, current: '/fan', title: '가게 고르기', back: '/fan' }
  }
  return {
    tabs: APP,
    current: pathname,
    title: APP.find(({ to }) => to === pathname)?.title,
  }
}
