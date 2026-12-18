import { cleanup, render, waitFor } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import type { ReservableShop } from '../api/types'
import { ShopMap } from './ShopMap'

/** 인증에 실패하면 네이버 스크립트가 지도를 스스로 걷어내고, 그 뒤에 만지면 오류를 낸다. */
const naver = vi.hoisted(() => ({ isBroken: false, created: 0 }))
vi.mock('../lib/naver', () => {
  const touch = () => {
    if (naver.isBroken) throw new TypeError("Cannot read properties of null (reading 'isArray')")
  }
  class Thing {
    constructor() {
      touch()
      naver.created++
    }
    extend = touch
    fitBounds = touch
    destroy = touch
    setMap = touch
    getZoom = touch
    getBounds = touch
    panTo = touch
  }
  const maps = { Map: Thing, LatLng: Thing, LatLngBounds: Thing, Point: Thing, Marker: Thing, Event: { addListener: touch }, Position: {}, ZoomControlStyle: {} }
  return { loadNaverMaps: () => Promise.resolve(maps) }
})

afterEach(cleanup)

const noop = () => undefined
const shop = { id: 's01', name: '외야치킨', lat: 37.5, lng: 127, open_seats: [{ size: 2, count: 1 }] } as ReservableShop

test('지도가 망가져도 화면은 멈추지 않고 지도 칸만 사라진다', async () => {
  const view = render(<ShopMap shops={[shop]} onSelect={noop} onView={noop} />)
  await waitFor(() => expect(naver.created).toBeGreaterThan(3))
  naver.isBroken = true

  // 망가진 뒤에 자리 수가 바뀌어도, 화면을 떠나도 오류가 새어 나오지 않는다.
  view.rerender(<ShopMap shops={[{ ...shop }]} onSelect={noop} onView={noop} />)
  await waitFor(() => expect(view.container.firstChild).toBeNull())
  view.unmount()
})
