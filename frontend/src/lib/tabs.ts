import type { ComponentType } from 'react'
import {
  CalendarIcon,
  CameraIcon,
  ChatIcon,
  FlowIcon,
  GuestsIcon,
  HomeIcon,
  ReportIcon,
  SeatIcon,
} from '../components/icons'

export interface Tab {
  to: string
  label: string
  /** 화면 맨 위의 제목 */
  title?: string
  Icon: ComponentType<{ className?: string }>
}

const APP: Tab[] = [
  { to: '/', label: '홈', title: '골목 외야석', Icon: HomeIcon },
  { to: '/fan', label: '예약', title: '골목 식당 예약', Icon: CalendarIcon },
  { to: '/community', label: '커뮤니티', title: '커뮤니티', Icon: ChatIcon },
]

const CITY: Tab[] = [
  { to: '/city', label: '한눈에 보기', Icon: ReportIcon },
  { to: '/city/shops', label: '가게별 기록', Icon: SeatIcon },
  { to: '/city/flow', label: '골목 흐름', Icon: FlowIcon },
]

function ownerTabs(shopId: string): Tab[] {
  const base = `/owner/${shopId}`
  return [
    { to: base, label: '한눈에 보기', Icon: HomeIcon },
    { to: `${base}/seats`, label: '자리', Icon: SeatIcon },
    { to: `${base}/scan`, label: 'QR 입장', Icon: CameraIcon },
    { to: `${base}/today`, label: '손님', Icon: GuestsIcon },
    { to: `${base}/report`, label: '리포트', Icon: ReportIcon },
  ]
}

/** 커뮤니티의 목록 셋. 옆으로 밀면 이 순서로 넘어간다. */
export const BOARDS = [
  { id: 'posts', to: '/community', label: '게시글' },
  { id: 'talk', to: '/community/talk', label: '오픈톡' },
  { id: 'cheer', to: '/community/cheer', label: '응원' },
] as const

export type Board = (typeof BOARDS)[number]['id']

interface Place {
  tabs: Tab[]
  /** 지금 켜진 탭의 주소 */
  current: string
  /** 맨 위 줄에 쓰는 제목 */
  title?: string
  back?: string
  shopId?: string
  /** 커뮤니티의 목록 가운데 어느 것인지 */
  board?: Board
  /** 오픈톡 방 */
  roomId?: string
  /** 옅은 바탕에 흰 상자를 얹는 화면 */
  isGround?: boolean
  /** 맨 아래에 쓰는 칸이 붙어 있는 화면 */
  hasComposer?: boolean
  /** 쓰는 일만 하도록 아래 메뉴를 감추는 화면 */
  isWriting?: boolean
  /** 카메라가 먼저인 화면 */
  isScanning?: boolean
}

/** 지금 주소가 어느 역할의 화면인지, 그 안의 탭과 제목 */
export function placeOf(pathname: string): Place {
  const [, role, second, third] = pathname.split('/')
  if (role === 'qr') return { tabs: [], current: pathname, title: '사장님' }
  if (role === 'city') return { tabs: CITY, current: pathname, title: '서울시' }
  if (role === 'owner') {
    return {
      tabs: second ? ownerTabs(second) : [],
      current: pathname,
      title: '사장님',
      shopId: second,
      isScanning: third === 'scan',
    }
  }
  if (role === 'community') return communityPlace(second, third)
  return {
    tabs: APP,
    current: pathname,
    title: APP.find(({ to }) => to === pathname)?.title,
    isGround: pathname === '/fan',
  }
}

function communityPlace(second?: string, third?: string): Place {
  const place = { tabs: APP, current: '/community' }
  if (second === 'write') {
    return { ...place, title: '글쓰기', back: '/community', hasComposer: true, isWriting: true }
  }
  if (second === 'posts') return { ...place, title: '', back: '/community', hasComposer: true }
  if (second === 'talk' && third) {
    return { ...place, back: '/community/talk', roomId: third, hasComposer: true }
  }
  const board = BOARDS.find(({ to }) => to === `/community/${second}`)?.id ?? 'posts'
  return { ...place, title: '커뮤니티', isGround: true, board }
}
