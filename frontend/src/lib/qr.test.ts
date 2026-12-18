import { expect, test } from 'vitest'
import { qrUrl, readQr, readToken } from './qr'

const value = `golmok:${'0123456789abcdef'.repeat(2)}:W45B`

test('QR에는 우리 주소가 들어가고, 읽으면 가게와 예약이 그대로 나온다', () => {
  const url = qrUrl({ shopId: 's05', value })
  expect(url).toMatch(new RegExp(`^${location.origin}/qr/[\\w-]+$`))
  // 주소만 보고는 예약 코드와 시연을 알 수 없다.
  expect(url).not.toContain('W45B')
  expect(readQr(url)).toEqual({ shopId: 's05', value })
})

test('우리 QR이 아니면 읽지 않는다', () => {
  expect(readQr('https://example.com/')).toBeUndefined()
  expect(readQr('https://example.com/qr/abcd')).toBeUndefined()
  expect(readToken('%%%')).toBeUndefined()
})
