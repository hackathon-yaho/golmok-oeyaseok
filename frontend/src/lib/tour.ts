import { createContext, useContext } from 'react'
import type { Scene } from '../api/types'

export interface TourStep {
  role: string
  scene: Scene
  title: string
  /** 첫 화면의 단계 이름 */
  word: string
  /** 좁은 띠에 보일 짧은 말 */
  short: string
  path: string
}

/** 따라 해 보기 다섯 단계. 순서와 장면은 PRD 4.2와 같다. */
export const TOUR: TourStep[] = [
  {
    role: '사장님',
    scene: 'week_before',
    title: '넘칠 인원을 보고 자리를 내놓습니다',
    word: '내놓기',
    short: '예보 보고 자리 내놓기',
    path: '/owner',
  },
  {
    role: '팬',
    scene: 'week_before',
    title: '응원하는 팀의 구역에서 가게를 골라 예약합니다',
    word: '예약',
    short: '가게 골라 예약하기',
    path: '/fan',
  },
  {
    role: '사장님',
    scene: 'entry',
    title: '예약한 손님의 입장을 확인하고 음식값을 넣습니다',
    word: '입장',
    short: '입장 확인, 음식값 넣기',
    path: '/owner',
  },
  {
    role: '관중',
    scene: 'eighth_inning',
    title: '일행 수를 넣고 바로 앉을 가게를 받습니다',
    word: '바로 앉기',
    short: '바로 앉을 가게 받기',
    path: '/fan/walk-in',
  },
  {
    role: '서울시',
    scene: 'next_day',
    title: '가게마다 쌓인 착석과 결제를 리포트로 봅니다',
    word: '리포트',
    short: '경기 리포트 보기',
    path: '/city',
  },
]

export interface Tour {
  /** 지금 단계의 순서. 따라 하고 있지 않으면 null */
  index: number | null
  isMoving: boolean
  error: Error | null
  go: (index: number) => Promise<void>
  stop: () => void
}

export const TourContext = createContext<Tour | null>(null)

export function useTour(): Tour {
  const tour = useContext(TourContext)
  if (!tour) throw new Error('TourProvider 안에서만 쓸 수 있습니다')
  return tour
}
