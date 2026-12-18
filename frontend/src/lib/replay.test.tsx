import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { TalkMessage, TalkRoom } from '../api/types'
import { restartReplay, useReveal } from './replay'

const ROOM: TalkRoom = {
  game: { id: '1', start_at: '2026-04-03T18:30:00+09:00', home: '홈', away: '원정' },
  place: '잠실',
  status: 'playing',
  innings: [
    { number: 1, away: 0, home: 2 },
    { number: 2, away: 1, home: null },
  ],
  inning: null,
  score: null,
  online_count: 1,
}

const message = (id: string, number: number, half: 'top' | 'bottom', is_mine = false): TalkMessage => ({
  id,
  name: '팬',
  team: null,
  text: id,
  is_mine,
  number,
  half,
  sent_at: null,
})

beforeEach(() => {
  vi.useFakeTimers()
  restartReplay()
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const pass = (seconds: number) => act(() => vi.advanceTimersByTime(seconds * 1000))

test('4초마다 다음 회를 펼치고, 다 펼치면 최종 점수가 된다', () => {
  const { result } = renderHook(() => useReveal(ROOM))
  expect(result.current).toMatchObject({ label: '1회초', score: { home: 0, away: 0 } })

  pass(4)
  expect(result.current).toMatchObject({ label: '1회말', score: { home: 2, away: 0 } })
  // 아직 펼치지 않은 회의 점수는 비어 있다.
  expect(result.current.innings?.[1]).toEqual({ number: 2, away: null, home: null })

  // 이긴 홈팀의 마지막 말은 없다.
  pass(60)
  expect(result.current).toMatchObject({ label: '2회초', score: { home: 2, away: 1 } })
})

test('펼친 회까지의 글만 보이고, 내 글은 바로 보인다', () => {
  const messages = [
    message('a', 1, 'top'),
    message('b', 1, 'top'),
    message('내 글', 1, 'top', true),
    message('다음 회', 1, 'bottom'),
  ]
  const { result } = renderHook(() => useReveal(ROOM))
  const ids = () => result.current.shown(messages).map(({ id }) => id)
  expect(ids()).toEqual(['a', '내 글'])
  pass(1)
  expect(ids()).toEqual(['a', 'b', '내 글'])
  pass(3)
  expect(ids()).toContain('다음 회')
})

test('이닝별 점수가 비어 있으면 점수 없이 보인다', () => {
  const { result } = renderHook(() => useReveal({ ...ROOM, innings: [] }))
  expect(result.current).toMatchObject({ now: null, label: null, score: null, innings: null })
})

test('다음 날에는 모두 펼쳐져 있다', () => {
  const { result } = renderHook(() => useReveal({ ...ROOM, status: 'after' }))
  expect(result.current).toMatchObject({ label: null, score: { home: 2, away: 1 } })
})
