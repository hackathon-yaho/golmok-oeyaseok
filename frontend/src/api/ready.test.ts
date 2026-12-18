import { afterEach, expect, test, vi } from 'vitest'
import { chooseSource } from './ready'

afterEach(() => vi.unstubAllGlobals())

const answer = (names: string[]) =>
  vi.stubGlobal('fetch', async () =>
    Response.json({ paths: Object.fromEntries(names.map((name) => [`/api/${name}`, {}])) }),
  )

const MAIN = ['demo', 'games', 'shops', 'reservations', 'congestion', 'reports', 'street-flow', 'mail']

test('화면이 쓰는 API가 모두 있을 때만 서버를 쓴다', async () => {
  answer([...MAIN, 'posts', 'talks', 'cheers/{game_id}'])
  expect(await chooseSource()).toEqual({ missing: [], hasLive: false })

  answer(['demo', 'games', 'shops'])
  expect(await chooseSource()).toBe('sample')
})

test('게시글과 오픈톡은 서버에 없는 것만 임시 자료로 움직인다', async () => {
  answer(MAIN)
  expect(await chooseSource()).toEqual({ missing: ['posts', 'talks', 'cheers'], hasLive: false })

  answer([...MAIN, 'talks'])
  expect(await chooseSource()).toEqual({ missing: ['posts', 'cheers'], hasLive: false })

  answer([...MAIN, 'games/{game_id}/innings', 'games/{game_id}/chat'])
  expect(await chooseSource()).toEqual({ missing: ['posts', 'talks', 'cheers'], hasLive: true })
})

test('서버가 시연을 열지 못하면 임시 자료로 움직인다', async () => {
  answer(MAIN)
  const working = globalThis.fetch
  vi.stubGlobal('fetch', async (path: string) =>
    path === '/api/demo' ? new Response('Internal Server Error', { status: 500 }) : working(path),
  )
  expect(await chooseSource()).toBe('sample')
})

test('서버가 없으면 임시 자료로 움직인다', async () => {
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('연결 실패')))
  expect(await chooseSource()).toBe('sample')
})
