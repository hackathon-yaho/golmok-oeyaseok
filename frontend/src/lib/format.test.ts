import { expect, test } from 'vitest'
import { formatDateTime, formatNumber } from './format'

test('기기의 시간대와 상관없이 서울 시각으로 보인다', () => {
  const seoul = formatDateTime('2026-04-03T18:30:00+09:00')
  expect(seoul).toBe(formatDateTime('2026-04-03T09:30:00Z'))
  expect(seoul).toContain('18:30')
  expect(seoul).toContain('4월 3일')
})

test('숫자는 세 자리마다 끊는다', () => {
  expect(formatNumber(4802)).toBe('4,802')
})
