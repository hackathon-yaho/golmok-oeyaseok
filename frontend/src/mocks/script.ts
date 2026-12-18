import games from '../../../data/games.json'
import shops from '../../../data/shops.json'
import type { Scene } from '../api/types'
import { forgetFan } from '../lib/fan'
import { parseNamed } from '../lib/teams'
import type { Director } from './director'

const SHOP = { id: 'shop-2', name: shops[1].name }
const TEAM = parseNamed(JSON.stringify(games.games.find(({ id }) => id === games.replay_game_id)!.away)) as string
/** 미리 넣어 둔 예약이 다섯이라 재생하면 늘 이 번호를 받는다. */
const MINE = '6번 손님'

export interface DemoStep {
  when: string
  title: string
  scene: Scene
  phone: string
  pc: string
  pcLabel: string
  play: (director: Director) => Promise<void>
}

/** 자리를 내놓는 때부터 다음 날 리포트까지 */
export const DEMO_STEPS: DemoStep[] = [
  {
    when: '일주일 전',
    title: '자리 내놓기',
    scene: 'week_before',
    phone: '/fan',
    pc: `/owner/${SHOP.id}`,
    pcLabel: `${SHOP.name} 사장님`,
    async play(director) {
      await director.say('pc', '사장님이 일주일 뒤 경기의 예매를 봐요')
      await director.tap('pc', '자리 고치기', { selector: 'main a' })
      await director.say('pc', '그날 남는 4인석을 하나 더 내놓아요')
      await director.tap('pc', '4인석 늘리기')
      await director.tap('pc', '자리 내놓기', { selector: 'main button' })
      await director.say('phone', '팬의 폰에서 그 가게의 자리가 바로 늘어나요')
      await director.point('phone', SHOP.name)
    },
  },
  {
    when: '일주일 전',
    title: '티켓 예약하기',
    scene: 'week_before',
    phone: '/fan',
    pc: `/owner/${SHOP.id}/seats`,
    pcLabel: `${SHOP.name} 사장님`,
    async play(director) {
      await director.say('phone', '표를 못 구한 팬이 골목 가게를 골라요')
      await director.tap('phone', SHOP.name)
      await director.say('phone', '가게 앞을 먼저 보고, 자리와 응원팀을 차례로 골라요')
      await director.tap('phone', '다음')
      await director.tap('phone', '4인석')
      await director.tap('phone', '다음')
      await director.tap('phone', TEAM)
      await director.say('phone', '이름도 돈도 받지 않고 티켓을 드려요')
      await director.tap('phone', '예약하기')
      await director.see('phone', '가게에 보여 주세요')
      await director.say('phone', '예약번호와 언제까지 와야 하는지 나와요')
      await director.say('pc', '사장님 화면에도 4인석 예약이 하나 늘었어요')
      await director.point('pc', '4인석', { selector: 'main li' })
    },
  },
  {
    when: '경기 30분 전',
    title: '입장과 결제',
    scene: 'entry',
    phone: '/',
    pc: `/owner/${SHOP.id}/today`,
    pcLabel: `${SHOP.name} 사장님`,
    async play(director) {
      await director.say('pc', '도착한 손님의 번호를 확인해요')
      await director.tap('pc', '입장 확인', { within: MINE })
      await director.see('phone', '입장했어요')
      await director.say('phone', '팬의 첫 화면도 바로 바뀌어요')
      await director.say('pc', '경기를 보며 먹은 금액을 넣어요')
      await director.tap('pc', '음식값 넣기', { within: MINE })
      await director.type('pc', '먹은 금액', '92000')
      await director.tap('pc', '결제 넣기')
    },
  },
  {
    when: '경기 중',
    title: '응원과 오픈톡',
    scene: 'in_game',
    phone: '/fan',
    pc: `/owner/${SHOP.id}/today`,
    pcLabel: `${SHOP.name} 사장님`,
    async play(director) {
      // 별명이 남아 있으면 참가하기가 나오지 않는다.
      forgetFan()
      await director.say('phone', '경기가 시작되면 예약은 끝나고, 어느 팀 팬이 어디 있는지 보여요')
      await director.nap(3500)
      await director.tap('phone', '커뮤니티', { selector: 'nav a' })
      await director.tap('phone', '오픈톡', { selector: 'a' })
      await director.say('phone', '같은 경기를 보는 사람들과 이야기해요')
      await director.tap('phone', '이야기하기')
      await director.tap('phone', '참가하기')
      await director.say('phone', '별명은 뽑아 드리고, 응원팀만 고르면 돼요')
      await director.tap('phone', '참가하기', { selector: 'dialog button' })
      await director.say('phone', '점수가 한 회씩 펼쳐지고 반응이 올라와요')
      await director.nap(3500)
      await director.type('phone', '메시지 쓰기', '여기 분위기 최고예요')
      await director.tap('phone', '보내기')
      await director.nap(4000)
    },
  },
  {
    when: '다음 날',
    title: '경기 리포트',
    scene: 'next_day',
    phone: '/community',
    pc: '/city',
    pcLabel: '서울시 담당자',
    async play(director) {
      await director.say('pc', '다음 날, 방금 쌓인 기록이 서울시 리포트로 모여요')
      await director.point('pc', '가게별 음식값', { selector: 'main h2' })
      await director.tap('pc', '골목 흐름', { selector: 'aside a, nav a' })
      await director.say('pc', '달마다 골목에 사람이 얼마나 늘었는지도 봐요')
      await director.tap('pc', '6월')
      await director.say('pc', '끝났어요. 이제 두 화면을 직접 눌러 보세요')
    },
  },
]
