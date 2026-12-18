import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { routes } from '../router'
import { installMockServer } from './server'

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
  await tap('시간 옮기기')
  await tap(scene)
  await waitFor(() => expect(screen.queryByRole('group', { name: '장면' })).toBeNull())
}

beforeEach(() => {
  sessionStorage.clear()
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

async function reserve(shopName: string, nickname: string) {
  fireEvent.click(await screen.findByRole('link', { name: '골목 자리 예약하기' }))
  fireEvent.click(await screen.findByRole('radio', { name: '4명' }))
  const shop = await screen.findByRole('button', { name: `${shopName} 예약하기` })
  await waitFor(() => expect(shop).toHaveProperty('disabled', false))
  fireEvent.click(shop)
  fireEvent.change(await screen.findByLabelText('닉네임'), { target: { value: nickname } })
  // 예약할 때 돈을 받지 않는다(R-RSV-05).
  expect(document.body.textContent).not.toMatch(/예약금|환불/)
  await tap('예약하기')
  await screen.findByText('예약 코드')
}

test('따라 해 보기 다섯 단계가 이어진다', async () => {
  const router = open('/')

  await tap(/^1 내놓기/)
  fireEvent.click(await screen.findByRole('link', { name: /외야치킨/ }))
  fireEvent.click((await screen.findAllByRole('link', { name: '자리 내놓기' }))[0])
  await tap('6인석 늘리기')
  await tap('자리 내놓기')
  await screen.findByText(/자리를 내놓았어요/)

  await tap('다음 단계')
  await reserve('외야치킨', '야호팬')
  expect(screen.getByTitle('입장 QR')).toBeTruthy()

  // 방금 예약한 가게의 오늘 손님으로 바로 간다.
  await tap('다음 단계')
  await screen.findByRole('heading', { name: '오늘 손님' })
  await screen.findByText('야호팬 님')
  expect(router.state.location.pathname).toBe('/owner/shop-2/today')
  const guest = () => within(screen.getByText('야호팬 님').closest('li')!)
  fireEvent.click(guest().getByRole('button', { name: '입장 확인' }))
  fireEvent.click(await waitFor(() => guest().getByRole('button', { name: '음식값 넣기' })))
  fireEvent.change(screen.getByLabelText(/먹은 금액/), { target: { value: '92000' } })
  await tap('결제 넣기')
  await waitFor(() => expect(guest().getByText('92,000원')).toBeTruthy())
  expect(screen.queryByRole('dialog')).toBeNull()

  await tap('다음 단계')
  fireEvent.click(await screen.findByRole('radio', { name: '3명' }))
  await tap('가게 한 곳 받기')
  await screen.findByText('가게에 보여 줄 코드')

  await tap('다음 단계')
  await screen.findByRole('heading', { name: '가게별 기록' })
  await tap('마치기')
  expect(router.state.location.pathname).toBe('/')
}, 20_000)

test('예약을 취소하면 입장권이 사라지고 기록만 남는다', async () => {
  open('/fan')
  await reserve('외야치킨', '야호팬')
  await tap('예약 취소')
  const dialog = await screen.findByRole('dialog')
  expect(document.body.textContent).not.toMatch(/예약금|환불|돌려/)
  fireEvent.click(within(dialog).getByRole('button', { name: '예약 취소' }))

  await screen.findByText('취소함')
  expect(screen.queryByTitle('입장 QR')).toBeNull()
})

test('이미 예약한 경기는 다시 예약할 수 없고, 취소하면 다시 할 수 있다', async () => {
  const router = open('/fan')
  await reserve('외야치킨', '야호팬')

  await router.navigate('/fan/games/2026-04-03')
  await screen.findByText('이 경기는 이미 예약했어요.')
  expect(screen.getByRole('button', { name: /외야치킨/ })).toHaveProperty('disabled', true)

  fireEvent.click(screen.getByRole('link', { name: '내 예약 보기' }))
  await tap('예약 취소')
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '예약 취소' }))
  await screen.findByText('취소함')
  await router.navigate('/fan/games/2026-04-03')
  await waitFor(() =>
    expect(screen.getByRole('button', { name: /외야치킨/ })).toHaveProperty('disabled', false),
  )
  expect(screen.queryByText('이 경기는 이미 예약했어요.')).toBeNull()
})

test('한 번 오지 않으면 경고를, 두 번이면 정지와 풀리는 날을 보인다', async () => {
  const router = open('/fan')
  await reserve('외야치킨', '야호팬')
  await moveTo(/^다음 날/)
  await screen.findByText('자리를 잡고 오지 않은 적이 1번 있어요')
  await screen.findByText(/2번이 되면 30일 동안/)

  await router.navigate('/fan/walk-in')
  await moveTo(/^8회/)
  fireEvent.click(await screen.findByRole('radio', { name: '2명' }))
  await tap('가게 한 곳 받기')
  await screen.findByText('가게에 보여 줄 코드')
  await moveTo(/^다음 날/)
  await screen.findByText(/5월 3일.*까지 자리를 잡을 수 없어요/)
  await moveTo(/^8회/)
  await screen.findByText('주변 혼잡')
  await waitFor(() =>
    expect(screen.queryByRole('button', { name: '가게 한 곳 받기' })).toBeNull(),
  )

  // 초기화하면 노쇼와 정지가 지워진다.
  await tap('시간 옮기기')
  await tap('초기화')
  await tap('처음으로 되돌리기')
  await waitFor(() => expect(screen.queryByText(/까지 자리를 잡을 수 없어요/)).toBeNull())
})

test('이미 해 본 사람이 처음부터 다시 하려 하면 되돌릴지 묻는다', async () => {
  const router = open('/fan')
  await reserve('외야치킨', '야호팬')
  await router.navigate('/')

  await tap(/^1 내놓기/)
  await screen.findByText('처음부터 다시 해 볼까요?')
  await tap('처음으로 되돌리기')
  await screen.findByText('어느 가게 사장님인가요?')
  await router.navigate('/fan/reservations')
  await screen.findByText(/아직 예약이 없어요/)
})

test('혼잡으로 멈추면 까닭을 보이고 자리를 받지 않는다', async () => {
  const mockFetch = globalThis.fetch
  vi.stubGlobal('fetch', async (path: string, init: RequestInit) => {
    const response = await mockFetch(path, init)
    if (path !== '/api/walk-in') return response
    return Response.json({ ...((await response.json()) as object), status: 'paused' })
  })
  open('/fan/walk-in')

  await screen.findByText('역이 붐벼서 잠시 멈췄어요')
  expect(screen.queryByRole('button', { name: '가게 한 곳 받기' })).toBeNull()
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
