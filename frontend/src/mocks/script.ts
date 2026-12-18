import { request } from '../api/client'
import type { Scene, WalkIn } from '../api/types'
import type { Director } from './director'

const SHOP = { id: 'shop-2', name: '외야치킨' }
const FAN = '야호팬'

export interface DemoStep {
  when: string
  title: string
  scene: Scene
  phone: string
  pc: string
  pcLabel: string
  play: (director: Director, setPcLabel: (label: string) => void) => Promise<void>
}

/** 경기 하나가 일주일 전 예보에서 다음 날 리포트까지 가는 순서. PRD 4.2와 같다. */
export const demoSteps = (gameId: string): DemoStep[] => [
  {
    when: '일주일 전',
    title: '자리 내놓기',
    scene: 'week_before',
    phone: `/fan/games/${gameId}`,
    pc: `/owner/${SHOP.id}`,
    pcLabel: `${SHOP.name} 사장님`,
    async play(director) {
      await director.say('pc', '사장님이 일주일 뒤 경기의 예보를 봅니다')
      await director.point('pc', '자리 내놓기', { selector: 'main a' })
      await director.tap('pc', '자리 내놓기', { selector: 'main a' })
      await director.say('pc', '그날 남는 4인석을 하나 더 내놓습니다')
      await director.tap('pc', '4인석 늘리기')
      await director.tap('pc', '자리 내놓기', { selector: 'main button' })
      await director.say('phone', '팬의 폰에서 그 가게의 4인석이 바로 늘어납니다')
      await director.point('phone', SHOP.name)
    },
  },
  {
    when: '일주일 전',
    title: '골목 자리 예약',
    scene: 'week_before',
    phone: '/fan',
    pc: `/owner/${SHOP.id}/seats`,
    pcLabel: `${SHOP.name} 사장님`,
    async play(director) {
      await director.say('phone', '표를 못 구한 팬이 경기를 고릅니다')
      await director.tap('phone', '골목 자리 예약하기')
      await director.say('phone', '네 명이 앉을 수 있는 가게를 찾습니다')
      await director.tap('phone', '4명')
      await director.tap('phone', SHOP.name)
      await director.say('phone', '닉네임만 넣으면 예약됩니다. 돈은 받지 않습니다')
      await director.type('phone', '닉네임', FAN)
      await director.tap('phone', '예약하기')
      await director.see('phone', '예약 코드')
      await director.say('phone', '입장 QR과 예약 코드를 받았습니다')
      await director.say('pc', '사장님 화면에도 4인석 예약이 하나 늘었습니다')
      await director.point('pc', '4인석', { selector: 'main li' })
    },
  },
  {
    when: '경기 30분 전',
    title: '입장과 결제',
    scene: 'entry',
    phone: '/fan/reservations',
    pc: `/owner/${SHOP.id}/today`,
    pcLabel: `${SHOP.name} 사장님`,
    async play(director) {
      await director.say('phone', '팬이 가게에 도착해 QR을 보여 줍니다')
      await director.say('pc', '사장님이 입장을 확인합니다')
      await director.tap('pc', '입장 확인', { within: FAN })
      await director.see('phone', '입장함')
      await director.say('phone', '팬의 예약도 입장함으로 바뀝니다')
      await director.say('pc', '경기를 보며 먹은 금액을 넣습니다')
      await director.tap('pc', '음식값 넣기', { within: FAN })
      await director.type('pc', '먹은 금액', '92000')
      await director.tap('pc', '결제 넣기')
      await director.say('pc', '결제가 기록됐습니다')
    },
  },
  {
    when: '8회',
    title: '바로 앉을 자리',
    scene: 'eighth_inning',
    phone: '/fan/walk-in',
    pc: `/owner/${SHOP.id}/today`,
    pcLabel: `${SHOP.name} 사장님`,
    async play(director, setPcLabel) {
      await director.say('phone', '경기 중에 자리를 찾는 관중은 일행 수만 넣습니다')
      await director.tap('phone', '3명')
      await director.tap('phone', '가게 한 곳 받기')
      await director.see('phone', '가게에 보여 줄 코드')
      const shop = (await request<WalkIn>('GET', '/walk-in')).assignments.at(-1)!.shop
      setPcLabel(`${shop.name} 사장님`)
      await director.open('pc', `/owner/${shop.id}/today`)
      await director.say('phone', '빈자리가 가장 많은 가게를 바로 받았습니다')
      await director.say('pc', '그 가게의 화면에 바로 온 손님이 뜹니다')
      await director.tap('pc', '바로 온 손님')
      await director.tap('pc', '도착 확인')
      await director.see('phone', '도착함')
      await director.say('phone', '도착을 확인하면 팬의 화면도 바뀝니다')
    },
  },
  {
    when: '다음 날',
    title: '경기 리포트',
    scene: 'next_day',
    phone: '/fan/reservations',
    pc: '/city',
    pcLabel: '서울시 담당자',
    async play(director) {
      await director.say('pc', '다음 날, 방금 쌓인 기록이 서울시 리포트로 모입니다')
      await director.point('pc', '가게별 기록', { selector: 'main h2' })
      await director.say('pc', '가게마다 착석률과 결제액을 견줍니다')
      await director.tap('pc', '골목 흐름', { selector: 'aside a, nav a' })
      await director.say('pc', '달마다 골목에 사람이 얼마나 늘었는지도 봅니다')
      await director.tap('pc', '6월')
      await director.say('pc', '끝났습니다. 이제 두 화면을 직접 눌러 보세요')
    },
  },
]
