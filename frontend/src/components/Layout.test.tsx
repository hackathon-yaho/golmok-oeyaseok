import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { FanPage } from '../pages/FanPage'
import type { Scene } from '../api/types'
import { AppFrame } from './AppFrame'
import { Layout } from './Layout'

const NOW: Partial<Record<Scene, string>> = {
  week_before: '2026-03-27T18:30:00+09:00',
  eighth_inning: '2026-04-03T20:50:00+09:00',
}

/** 시연을 연 뒤에만 경기를 주는 가짜 서버. 부른 순서를 남긴다. */
function stubServer() {
  const calls: string[] = []
  let scene: Scene | undefined
  vi.stubGlobal('fetch', async (path: string, init: RequestInit) => {
    calls.push(`${init.method} ${path}`)
    if (path === '/api/congestion') return Response.json({ detail: '없음' }, { status: 503 })
    if (path === '/api/games') return Response.json([], { status: scene ? 200 : 401 })
    if (init.body) scene = (JSON.parse(init.body as string) as { scene: Scene }).scene
    scene ??= 'week_before'
    const replayGame = { id: '1', home: '홈A', away: '원정1' }
    return Response.json({ scene, now: NOW[scene], replay_game: replayGame })
  })
  return calls
}

function renderFanPage() {
  const router = createMemoryRouter([
    {
      element: <Layout />,
      children: [{ element: <AppFrame />, children: [{ path: '/', element: <FanPage /> }] }],
    },
  ])
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  // jsdom에는 대화창을 여닫는 기능이 없다.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
  }
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

test('시연을 먼저 연 다음 경기를 부른다', async () => {
  const calls = stubServer()
  renderFanPage()

  await screen.findByText('앞으로 2주 안에 경기가 없어요.')
  expect(calls[0]).toBe('GET /api/demo')
  expect(calls).toContain('GET /api/games')
})

test('장면을 옮기면 시계가 바뀌고 경기를 다시 부른다', async () => {
  const calls = stubServer()
  renderFanPage()
  await screen.findByText('앞으로 2주 안에 경기가 없어요.')

  fireEvent.click(screen.getByRole('button', { name: '시간 옮기기' }))
  fireEvent.click(screen.getByRole('button', { name: /^8회/ }))

  await screen.findByText(/4월 3일.*20:50/)
  await vi.waitFor(() => expect(calls.filter((call) => call === 'GET /api/games')).toHaveLength(2))
  fireEvent.click(screen.getByRole('button', { name: '시간 옮기기' }))
  expect(screen.getByRole('button', { name: /^8회/ }).getAttribute('aria-pressed')).toBe('true')
})
