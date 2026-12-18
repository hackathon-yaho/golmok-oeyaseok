import { afterEach, expect, test, vi } from 'vitest'
import type { Talk, TalkRoom } from '../api/types'
import { installCommunity } from './community'

const DEMO = {
  scene: 'in_game',
  now: '2026-04-03T20:30:00+09:00',
  replay_game: { id: 'g1', home: '두산', away: 'LG' },
}

/** 시연, 예약과 #14의 API만 있는 서버 */
function stubServer() {
  const calls: string[] = []
  const messages = [{ id: 'a', name: '팬', text: '선취점!', is_mine: false, number: 1, half: 'bottom' }]
  vi.stubGlobal('fetch', async (path: string, init?: RequestInit) => {
    calls.push(`${init?.method ?? 'GET'} ${path}`)
    if (path === '/api/demo') return Response.json(DEMO)
    if (path === '/api/reservations') return Response.json({ reservations: [], penalty: {} })
    if (path === '/api/games/g1/innings') {
      return Response.json({ game: {}, innings: [{ number: 1, away: 0, home: 3 }] })
    }
    if (path !== '/api/games/g1/chat') return Response.json({ detail: 'Not Found' }, { status: 404 })
    if (init?.method === 'POST') {
      const sent = JSON.parse(init.body as string) as { text: string; number: number; half: string }
      messages.push({ id: 'b', name: '7번', is_mine: true, ...sent })
      return Response.json(messages.at(-1))
    }
    return Response.json({ is_open: true, messages })
  })
  return calls
}

afterEach(() => {
  sessionStorage.clear()
  vi.unstubAllGlobals()
})

const get = async <T>(path: string) => (await fetch(path)).json() as Promise<T>

test('서버에 이닝 점수와 채팅이 있으면 재생 경기의 방은 그것을 쓴다', async () => {
  const calls = stubServer()
  installCommunity({ missing: ['posts', 'talks'], hasLive: true })

  const [room] = await get<TalkRoom[]>('/api/talks')
  expect(room.innings).toEqual([{ number: 1, away: 0, home: 3 }])

  await fetch('/api/talks/g1/messages', {
    method: 'POST',
    body: JSON.stringify({ text: '와', number: null, half: null }),
  })
  const { messages } = await get<Talk>('/api/talks/g1')
  expect(messages.map(({ name, text }) => `${name} ${text}`)).toEqual(['팬 선취점!', '7번 와'])
  expect(messages[1]).toMatchObject({ number: 1, half: 'top' })
  // 몇 초마다 부르는 동안 시계와 예약을 다시 묻지 않는다.
  expect(calls.filter((call) => call === 'GET /api/demo')).toHaveLength(1)
})

test('서버에 없으면 지어낸 자료로 움직인다', async () => {
  stubServer()
  installCommunity({ missing: ['posts', 'talks'], hasLive: false })
  expect((await get<Talk>('/api/talks/g1')).messages.length).toBeGreaterThan(10)
})
