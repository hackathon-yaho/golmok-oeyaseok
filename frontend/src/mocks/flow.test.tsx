import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { routes } from '../router'
import gameData from '../../../data/games.json'
import shops from '../../../data/shops.json'
import { parseNamed } from '../lib/teams'
import { installMockServer } from './server'

// 가짜 서버가 좌석을 차례로 붙이므로, 자료의 가게가 바뀌어도 순서로 고른다(samples.ts).
const HOME_SHOP = shops[0].name
const SHOP = shops[1].name
const FULL_SHOP = shops[4].name
const CLOSED_SHOP = shops[10].name

/** 화면이 이어지는지 가짜 서버로 본다. 판정과 금액이 맞는지는 backend의 테스트가 본다. */
function open(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return router
}

const tap = async (name: string | RegExp) =>
  fireEvent.click(await screen.findByRole('button', { name }))

/** 위쪽 띠를 열어 장면을 옮긴다. */
async function moveTo(scene: RegExp) {
  await tap(/^(경기 고르기|시간 옮기기)/)
  await tap(scene)
  await waitFor(() => expect(screen.queryByRole('group', { name: '장면' })).toBeNull())
}

beforeEach(() => {
  sessionStorage.clear()
  for (const name of ['golmok_fan', 'golmok_team']) document.cookie = `${name}=; path=/; max-age=0`
  vi.stubGlobal('fetch', vi.fn())
  vi.stubGlobal('scrollTo', vi.fn())
  // jsdom에는 대화창을 여닫는 기능이 없다.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
  }
  installMockServer({ delay: 0 })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const PLAN = { name: '누구를 응원하러 가세요?' }

/** 예약 탭에 처음 들어오면 뜨는 창에서 응원팀과 인원을 정한다. */
async function plan(party: string, side: 'home' | 'away' = 'away') {
  const dialog = within(await screen.findByRole('dialog', PLAN))
  expect(dialog.getByRole('button', { name: /골라 주세요/ })).toHaveProperty('disabled', true)
  fireEvent.click(dialog.getAllByRole('radio')[side === 'home' ? 0 : 1])
  fireEvent.click(dialog.getByRole('radio', { name: party }))
  fireEvent.click(dialog.getByRole('button', { name: /가게 보기/ }))
  await waitFor(() => expect(screen.queryByRole('dialog', PLAN)).toBeNull())
}

const showAll = async () => fireEvent.click(await screen.findByRole('radio', { name: '전체' }))

/** 가게를 골라 바로 예약한다. 예약하면 티켓이 가운데에 뜬다. */
async function reserve(shopName: string) {
  await tap(`${shopName} 자세히 보기`)
  const submit = await screen.findByRole('button', { name: /예약하기/ })
  // 이름도 돈도 묻지 않는다.
  expect(within(screen.getByRole('dialog')).queryByRole('textbox')).toBeNull()
  expect(document.body.textContent).not.toMatch(/예약금|환불/)
  fireEvent.click(submit)
  return (await screen.findByText('예약했어요')).closest('dialog')!
}

test('예약하면 티켓이 홈에 보이고, 사장님이 확인하면 리포트까지 이어진다', async () => {
  const router = open('/fan')
  await plan('3명')
  // 응원팀의 구역만 먼저 보인다.
  expect(screen.queryByRole('button', { name: `${HOME_SHOP} 자세히 보기` })).toBeNull()
  const ticket = await reserve(SHOP)
  await within(ticket).findByText('6번')
  within(ticket).getByText(SHOP)
  // 세 명이 앉을 수 있는 가장 작은 좌석이 잡힌다.
  within(ticket).getByText('3명, 4인석')
  within(ticket).getByText('18:30')
  within(ticket).getByText('7일 남았어요')
  within(ticket).getByText(/응원$/)
  expect(document.cookie).toMatch(/golmok_team=/)
  await tap('닫기')

  await router.navigate('/')
  await screen.findByRole('heading', { name: '커뮤니티' })
  await tap(/예약번호.*6번/)
  await screen.findByTitle('입장 QR')
  await tap('닫기')
  await moveTo(/^입장 시작/)

  // 사장님 계정은 하나라 방금 예약한 가게로 들어간다.
  await router.navigate('/owner')
  await waitFor(() => expect(router.state.location.pathname).toBe('/owner/shop-2'))
  await router.navigate('/owner/shop-2/today')
  const guest = () => within(screen.getByText('6번 손님').closest('li')!)
  await screen.findByText('6번 손님')
  fireEvent.click(guest().getByRole('button', { name: '입장 확인' }))
  fireEvent.click(await waitFor(() => guest().getByRole('button', { name: '음식값 넣기' })))
  fireEvent.change(screen.getByLabelText(/먹은 금액/), { target: { value: '92000' } })
  await tap('결제 넣기')
  await waitFor(() => expect(guest().getByText('92,000원')).toBeTruthy())
  // 잘못 넣었으면 넣은 금액에서 고친다.
  fireEvent.click(guest().getByRole('button', { name: '음식값 고치기' }))
  expect(screen.getByLabelText(/먹은 금액/)).toHaveProperty('value', '92000')
  await tap('닫기')

  await moveTo(/^다음 날/)
  await router.navigate('/city')
  // 방금 넣은 음식값으로 줄 세우고, 가게를 누르면 자세히 보인다.
  fireEvent.click(await screen.findByRole('button', { name: '음식값' }))
  const row = screen.getByRole('button', { name: SHOP })
  fireEvent.click(row)
  expect(row.getAttribute('aria-pressed')).toBe('true')
  within(await screen.findByRole('status')).getByText(SHOP)
  // 다른 팀의 구역으로 거르면 그 가게는 빠진다.
  fireEvent.click(screen.getAllByRole('radio', { name: /^(?!골목 전체)/ })[0])
  expect(screen.queryByRole('status')).toBeNull()
  expect(screen.queryByRole('button', { name: SHOP })).toBeNull()

  await router.navigate('/city/shops')
  await screen.findByRole('heading', { name: '가게별 기록' })
  fireEvent.click(await screen.findByRole('button', { name: '음식값' }))
  expect(screen.getByRole('columnheader', { name: '음식값' }).getAttribute('aria-sort')).toBe('descending')
}, 20_000)

test('예약하자마자 QR로 입장을 확인하면 그 자리가 찬다', async () => {
  const router = open('/fan')
  await plan('4명')
  const ticket = await reserve(SHOP)
  const url = new URL(within(ticket).getByTitle('입장 QR').closest('a')!.href)

  // 폰의 기본 카메라로 찍으면 이 주소가 열린다.
  await router.navigate(url.pathname)
  await screen.findByRole('heading', { name: SHOP })
  await tap('입장 확인')
  await screen.findByText('6번 손님이 들어왔어요')
  await screen.findByText('4명, 4인석이 찼어요')
  await screen.findByText(/^앉음 1$/)

  // 한 번 들어온 손님은 다시 확인되지 않는다.
  await router.navigate('/owner/shop-2/today')
  const row = (await screen.findByText('6번 손님')).closest('li')!
  within(row).getByText('앉음')
  expect(within(row).queryByRole('button', { name: '입장 확인' })).toBeNull()

  // 사장님 화면의 QR 입장은 들어가면 바로 카메라를 켠다.
  await router.navigate('/owner/shop-2/scan')
  await screen.findByRole('heading', { name: 'QR 입장' })
  await screen.findByRole('heading', { name: '예약 코드로 확인' })
})

test('내 예약이 가게 목록보다 늦게 와도 번호 화면이 뜬다', async () => {
  const mockFetch = globalThis.fetch
  vi.stubGlobal('fetch', async (path: string, init: RequestInit) => {
    if (path === '/api/reservations' && init.method === 'GET') {
      await new Promise((resolve) => setTimeout(resolve, 50))
    }
    return mockFetch(path, init)
  })
  open('/fan')
  await plan('4명')
  await reserve(SHOP)
})

test('다 찬 가게는 매진이고, 예약을 취소하면 다른 가게를 고를 수 있다', async () => {
  open('/fan')
  await plan('2명')
  await showAll()
  const soldOut = await screen.findByRole('button', { name: `${FULL_SHOP} 자세히 보기` })
  expect(within(soldOut).getByText('매진')).toBeTruthy()
  fireEvent.click(soldOut)
  await screen.findByText(/자리가 모두 찼어요/)
  expect(screen.queryByRole('button', { name: /예약하기/ })).toBeNull()
  await tap('닫기')

  // 한 경기에 예약 하나만 한다.
  await reserve(SHOP)
  await tap('닫기')
  // 예약한 뒤에도 다른 가게를 볼 수는 있다.
  await tap(`${HOME_SHOP} 자세히 보기`)
  await screen.findByText('아직 입장하지 않은 예약이 있어요')
  await tap('닫기')

  await tap(/예약번호/)
  await tap('예약 취소')
  await tap('취소하기')
  await waitFor(() => expect(screen.queryByText('예약번호')).toBeNull())
  await tap(`${HOME_SHOP} 자세히 보기`)
  await screen.findByRole('button', { name: '2명 예약하기' })
})

test('경기가 시작하면 예약이 끝나고 응원팀이 보인다. 노쇼는 입장할 때가 지나 사장님이 눌러야 된다', async () => {
  const router = open('/fan')
  await plan('2명')
  await reserve(SHOP)
  await tap('닫기')
  const noShow = () =>
    within(screen.getByText('6번 손님').closest('li')!).getByRole('button', { name: '노쇼' })
  await moveTo(/^입장 시작/)
  await router.navigate('/owner/shop-2/today')
  await screen.findByText('6번 손님')
  expect(noShow()).toHaveProperty('disabled', true)

  await moveTo(/^경기 진행 중/)
  await router.navigate('/fan')
  await screen.findByRole('heading', { name: '지금 골목 응원' })
  await screen.findByText('입장 시간이 지났어요')
  const row = screen.getByRole('button', { name: `${SHOP} 자세히 보기` })
  expect(within(row).getByText(/팬 \d+명/)).toBeTruthy()
  fireEvent.click(row)
  await screen.findByText('경기가 시작해 예약이 끝났어요')

  await router.navigate('/owner/shop-2/today')
  await screen.findByText('6번 손님')
  fireEvent.click(noShow())
  await tap('노쇼로 처리')
  await router.navigate('/fan')
  await screen.findByText(/오지 않은 적이 1번/)
  expect(screen.queryByText('예약번호')).toBeNull()
})

test('고른 경기가 예약과 오픈톡에 함께 쓰이고, 경기를 바꾸면 인원과 응원팀을 다시 묻는다', async () => {
  const router = open('/fan')
  await plan('5명')
  await screen.findByRole('button', { name: `${SHOP} 자세히 보기` })
  await tap(/^경기 고르기/)
  // 골라 둔 재생 경기가 맨 앞이고 예약을 받는다.
  const games = within(within(await screen.findByRole('dialog')).getAllByRole('list')[0]).getAllByRole('button')
  expect(games[0].getAttribute('aria-pressed')).toBe('true')
  within(games[0]).getByText('예약 중')
  fireEvent.click(games[1])
  await screen.findByText('이 경기는 아직 골목 자리를 열지 않았어요')
  const picked = screen.getByRole('button', { name: /^경기 고르기/ }).getAttribute('aria-label')!

  await router.navigate('/community/talk')
  const main = await screen.findByRole('link', { name: /이야기하기/ })
  const date = /\d+월 \d+일/.exec(picked)![0]
  expect(main.parentElement!.textContent).toContain(date)
  expect(main.getAttribute('href')).not.toContain(gameData.replay_game_id)

  await router.navigate('/fan')
  await tap(/^경기 고르기/)
  fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: /예약 중/ }))
  const again = within(await screen.findByRole('dialog', PLAN))
  // 앞에서 고른 인원과 팀은 남아 있다.
  expect(again.getByRole('radio', { name: '5명' })).toHaveProperty('checked', true)
  fireEvent.click(again.getByRole('button', { name: /가게 보기/ }))
  // 정한 뒤에도 맨 위에서 다시 바꾼다.
  await tap(/5명.*바꾸기/)
  await screen.findByRole('dialog', PLAN)
})

test('응원하는 팀의 구역으로 가게를 거른다', async () => {
  open('/fan')
  await plan('2명')
  await screen.findByRole('button', { name: `${SHOP} 자세히 보기` })
  const { home } = gameData.games.find(({ id }) => id === gameData.replay_game_id)!
  fireEvent.click(screen.getByRole('radio', { name: parseNamed(JSON.stringify(home)) as string }))
  expect(screen.queryByRole('button', { name: `${SHOP} 자세히 보기` })).toBeNull()
  expect(screen.getByRole('button', { name: `${HOME_SHOP} 자세히 보기` })).toBeTruthy()
})

test('자리를 내놓지 않은 가게는 팬에게 보이지 않는다', async () => {
  open('/fan')
  await plan('2명')
  await showAll()
  await screen.findByRole('button', { name: `${SHOP} 자세히 보기` })
  expect(screen.queryByRole('button', { name: `${CLOSED_SHOP} 자세히 보기` })).toBeNull()
})

test.each([
  ['JSON 404', () => Response.json({ detail: 'Not Found' }, { status: 404 })],
  ['HTML', () => new Response('<!doctype html>')],
])('서버에 없는 API를 부르면 그 화면만 다시 시도를 보인다 (%s)', async (_, respond) => {
  const mockFetch = globalThis.fetch
  vi.stubGlobal('fetch', async (path: string, init: RequestInit) =>
    path === '/api/shops' ? respond() : mockFetch(path, init),
  )
  open('/owner')

  await screen.findByRole('button', { name: '다시 시도' })
  expect(screen.getByText(/불러오지 못했습니다/)).toBeTruthy()
  expect(screen.getByRole('button', { name: '시간 옮기기' })).toBeTruthy()
})

test('응원은 한 경기에 한 번만 세고, 다른 팀을 누르면 옮겨 간다', async () => {
  open('/community/cheer')
  const read = () =>
    screen
      .getAllByRole('button', { name: /응원하기, / })
      .map((button) => Number(/([\d,]+)명/.exec(button.getAttribute('aria-label')!)![1].replace(',', '')))
  const teams = async () => screen.findAllByRole('button', { name: /응원하기, / })
  const [home, away] = (await teams(), read())

  fireEvent.click((await teams())[0])
  await waitFor(() => expect(read()).toEqual([home + 1, away]))
  fireEvent.click((await teams())[0])
  await new Promise((resolve) => setTimeout(resolve, 30))
  expect(read()).toEqual([home + 1, away])
  fireEvent.click((await teams())[1])
  await waitFor(() => expect(read()).toEqual([home, away + 1]))
})

test('글에 댓글과 답글을 달고, 오픈톡에 참가해 말한다', async () => {
  const router = open('/community')
  const write = async (label: string, text: string) => {
    fireEvent.change(await screen.findByLabelText(label), { target: { value: text } })
    await tap('보내기')
  }

  fireEvent.click(await screen.findByRole('link', { name: /혼자 가도 괜찮을까요/ }))
  await write('댓글 쓰기', '저도 혼자 가요')
  const mine = (await screen.findByText('저도 혼자 가요')).closest('li')!
  fireEvent.click(within(mine).getByRole('button', { name: /답글 달기/ }))
  await write('답글 쓰기', '같이 앉아요')
  // 답글은 그 댓글 안에 들어가고, 답글에는 다시 답글을 달 수 없다.
  const reply = await within(mine).findByText('같이 앉아요')
  expect(within(reply.closest('li')!).queryByRole('button')).toBeNull()

  await router.navigate('/community/talk')
  fireEvent.click(await screen.findByRole('link', { name: /이야기하기/ }))
  // 참가하면 별명이 뽑혀 나오고, 이름을 적는 칸은 없다.
  await tap('참가하기')
  const dialog = await screen.findByRole('dialog')
  expect(within(dialog).queryByRole('textbox')).toBeNull()
  fireEvent.click(within(dialog).getByRole('button', { name: '참가하기' }))
  await write('메시지 쓰기', '반가워요')
  await screen.findByText('반가워요')
  expect(document.cookie).toMatch(/golmok_fan=/)

  // 경기 중에는 이닝별 점수가 1회부터 펼쳐지고 뒤의 반응은 아직 없다.
  await router.navigate('/community/talk')
  await moveTo(/^경기 진행 중/)
  fireEvent.click(await screen.findByRole('link', { name: /이야기하기/ }))
  await screen.findByRole('table', { name: '이닝별 점수' })
  await screen.findByText('시작했다')
  expect(screen.queryByText(/끝났다/)).toBeNull()
})
