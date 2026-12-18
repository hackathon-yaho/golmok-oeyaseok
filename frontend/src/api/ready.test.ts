import { afterEach, expect, test, vi } from 'vitest'
import { hasEveryApi } from './ready'

afterEach(() => vi.unstubAllGlobals())

const answer = (paths: string[]) =>
  vi.stubGlobal('fetch', async () =>
    Response.json({ paths: Object.fromEntries(paths.map((path) => [path, {}])) }),
  )

const ALL = ['demo', 'games', 'shops', 'reservations', 'walk-in', 'congestion', 'reports', 'street-flow', 'mail']

test('화면이 쓰는 API가 모두 있을 때만 서버를 쓴다', async () => {
  answer(ALL.map((name) => `/api/${name}`))
  expect(await hasEveryApi()).toBe(true)

  answer(['/api/demo', '/api/games', '/api/shops'])
  expect(await hasEveryApi()).toBe(false)
})

test('서버가 없으면 임시 자료로 움직인다', async () => {
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('연결 실패')))
  expect(await hasEveryApi()).toBe(false)
})
