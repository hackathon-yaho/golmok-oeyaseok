import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import type { GameRef, ReservableShop } from '../api/types'
import { logoOf } from '../lib/teams'
import { distanceOf, STREET, type Point } from '../lib/location'
import { loadNaverMaps, type NaverMapObject, type NaverMaps } from '../lib/naver'
import { openCount } from '../lib/seats'

interface Props {
  shops: ReservableShop[]
  /** 주면 그 가게가 응원하는 팀을 보인다 */
  teams?: Pick<GameRef, 'home' | 'away'>
  /** 함께 앉을 인원. 이 인원이 앉을 자리가 없는 가게는 매진으로 보인다 */
  party?: number
  selectedId?: string
  /** 내 위치. 주면 파란 점을 찍고 그리로 옮긴다 */
  me?: Point
  onSelect: (shopId: string) => void
  /** 지도를 옮기거나 확대할 때마다 지금 보이는 곳을 알린다. 지도가 사라지면 undefined */
  onView: (view: MapView | undefined) => void
  /** 주면 수저 대신 예매율(%)을 쓴다. 서울시 화면이 쓴다 */
  rateOf?: (shop: ReservableShop) => number
  /** 목록에서 고른 가게가 가운데 오게 지도를 옮긴다 */
  isFollowing?: boolean
  className?: string
  height?: string
  /** 지도 위에 얹을 단추. 지도가 사라지면 함께 사라진다 */
  children?: ReactNode
}

export interface MapView {
  contains: (shop: ReservableShop) => boolean
}

/** 이만큼 확대하면 모든 가게에 이름을 붙인다. 그보다 멀면 이름끼리 겹친다. */
const NAME_ZOOM = 18

/**
 * 가게 위치를 찍은 네이버 지도. 초록은 자리가 남은 가게, 회색에 빗금과 '매진'이 붙은 것은 다 찬 가게이고, 경기 중에는 응원팀 로고다.
 * 누른 가게와, 가까이 확대한 때의 모든 가게에 이름이 붙는다.
 * 지도를 쓸 수 없으면 이 칸만 사라지고 아래 목록으로 고른다.
 */
export function ShopMap({
  shops,
  teams,
  party,
  selectedId,
  me,
  rateOf,
  isFollowing = false,
  onSelect,
  onView,
  className = 'relative -mx-4 -mt-2',
  height = 'h-80',
  children,
}: Props) {
  const box = useRef<HTMLDivElement>(null)
  const [maps, setMaps] = useState<NaverMaps>()
  const [map, setMap] = useState<NaverMapObject>()
  const [isFailed, setIsFailed] = useState(false)
  const fail = useCallback(() => {
    setIsFailed(true)
    onView(undefined)
  }, [onView])
  const latest = useRef(shops)
  useEffect(() => {
    latest.current = shops
  }, [shops])
  // 자리 수만 바뀌면 지도를 그대로 두고, 보일 가게가 바뀌면 범위를 다시 잡는다.
  const ids = shops.map(({ id }) => id).join()

  useEffect(() => {
    window.navermap_authFailure = fail
    loadNaverMaps().then(setMaps, fail)
  }, [fail])

  useEffect(() => {
    if (!maps || !box.current) return
    const element = box.current
    let created: NaverMapObject | undefined
    attempt(() => {
      // 내놓은 가게가 없는 경기는 먹자골목을 보인다.
      const { lat, lng }: Point = gathered(latest.current).at(0) ?? STREET
      created = new maps.Map(element, {
        center: new maps.LatLng(lat, lng),
        zoom: 17,
        scaleControl: false,
        mapDataControl: false,
        // 바퀴로는 화면을 내리고, 확대는 단추나 두 손가락으로 한다.
        scrollWheel: false,
        zoomControl: true,
        zoomControlOptions: {
          position: maps.Position.TOP_RIGHT,
          style: maps.ZoomControlStyle.SMALL,
        },
      })
      const current = created
      const tell = () =>
        attempt(() => {
          element.classList.toggle('map-near', current.getZoom() >= NAME_ZOOM)
          const view = current.getBounds()
          onView({ contains: (shop) => view.hasLatLng(new maps.LatLng(shop.lat, shop.lng)) })
        })
      maps.Event.addListener(created, 'idle', tell)
      setMap(created)
    }, fail)
    return () => {
      setMap(undefined)
      attempt(() => created?.destroy())
    }
  }, [maps, fail, onView])

  useEffect(() => {
    if (!maps || !map || !ids) return
    attempt(() => {
      const positions = gathered(latest.current).map(({ lat, lng }) => new maps.LatLng(lat, lng))
      const bounds = new maps.LatLngBounds(positions[0], positions[0])
      for (const position of positions) bounds.extend(position)
      // 아래는 왼쪽 아래의 단추가 가게와 이름을 가리지 않게 더 비운다.
      if (positions.length > 1) map.fitBounds(bounds, { top: 24, right: 36, bottom: 70, left: 36, maxZoom: NAME_ZOOM })
    }, fail)
  }, [maps, map, ids, fail])

  useEffect(() => {
    if (!maps || !map) return
    const markers: ReturnType<typeof addPin>[] = []
    attempt(() => {
      for (const shop of shops) {
        const isOn = shop.id === selectedId
        const pin = rateOf
          ? newRatePin(shop, rateOf(shop), isOn)
          : newPin(shop, openCount(shop, party) === 0, teams?.[shop.side], isOn)
        markers.push(addPin(maps, map, shop, pin, rateOf ? 0 : 16, isOn, onSelect))
      }
    }, fail)
    return () => {
      for (const marker of markers) attempt(() => marker.setMap(null))
    }
  }, [maps, map, shops, teams, party, rateOf, selectedId, onSelect, fail])

  useEffect(() => {
    const shop = latest.current.find(({ id }) => id === selectedId)
    if (!isFollowing || !maps || !map || !shop) return
    attempt(() => map.panTo(new maps.LatLng(shop.lat, shop.lng)))
  }, [maps, map, selectedId, isFollowing])

  useEffect(() => {
    if (!maps || !map || !me) return
    let dot: { setMap: (map: NaverMapObject | null) => void } | undefined
    attempt(() => {
      const position = new maps.LatLng(me.lat, me.lng)
      const content = document.createElement('span')
      content.className = 'map-me'
      dot = new maps.Marker({
        map,
        position,
        title: '내 위치',
        icon: { content, anchor: new maps.Point(9, 9) },
        zIndex: 150,
      })
      map.panTo(position)
    })
    return () => attempt(() => dot?.setMap(null))
  }, [maps, map, me])

  if (isFailed) return null
  return (
    <div className={className}>
      <div ref={box} aria-hidden="true" className={`${height} bg-chalk`} />
      {children}
    </div>
  )
}

/** 모여 있는 가게. 한두 곳이 멀리 떨어져 있다고 지도가 멀어져 나머지가 겹치지 않게, 유난히 먼 곳은 뺀다. */
function gathered(shops: ReservableShop[]): ReservableShop[] {
  const middle = (values: number[]) => values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)]
  const center = { lat: middle(shops.map(({ lat }) => lat)), lng: middle(shops.map(({ lng }) => lng)) }
  const usual = middle(shops.map((shop) => distanceOf(center, shop)))
  return shops.filter((shop) => distanceOf(center, shop) <= usual * 3.2)
}

/**
 * 지도를 만지는 일은 모두 이것으로 감싼다. 키가 맞지 않으면 네이버 스크립트가 지도를 스스로 걷어내고,
 * 그 뒤에는 지우기만 해도 오류가 난다. 지도 때문에 화면 전체가 멈추면 안 된다.
 */
function attempt(run: () => void, onFail?: () => void) {
  try {
    run()
  } catch {
    onFail?.()
  }
}

/** 동그라미와 그 아래의 이름. 응원팀을 주면 로고를, 아니면 수저를 그린다. */
function newPin(shop: ReservableShop, isSoldOut: boolean, team: string | undefined, isOn: boolean): HTMLElement {
  const pin = document.createElement('span')
  const isFull = team === undefined && isSoldOut
  pin.className = `map-pin ${isFull ? 'map-pin-full' : ''} ${team ? 'map-pin-team' : ''} ${isOn ? 'map-pin-on' : ''}`

  const logo = team && logoOf(team)
  if (logo) pin.append(Object.assign(new Image(), { src: logo, alt: '' }))
  else if (team) pin.append(team.slice(0, 1))
  else pin.innerHTML = isFull ? SOLD_OUT_ICON : FOOD_ICON
  if (isFull) {
    const tag = document.createElement('span')
    tag.className = 'map-tag'
    tag.textContent = '매진'
    pin.append(tag)
  }

  const name = document.createElement('span')
  name.className = 'map-name'
  name.textContent = shop.name
  pin.append(name)
  return pin
}

/** 예매율을 쓴 알약. 많이 찬 가게일수록 짙다. */
function newRatePin(shop: ReservableShop, rate: number, isOn: boolean): HTMLElement {
  const pin = document.createElement('span')
  pin.className = `map-rate ${rate === 100 ? 'map-rate-full' : rate >= 75 ? 'map-rate-high' : ''} ${isOn ? 'map-rate-on' : ''}`
  pin.textContent = rate === 100 ? '매진' : `${rate}%`
  const name = document.createElement('span')
  name.className = 'map-name'
  name.textContent = shop.name
  pin.append(name)
  return pin
}

const FOOD_ICON =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4v5a2.500 2.500 0 0 0 5 0V4M9.500 4v16M17 4c-1.700 1.200-2.500 3.200-2.500 5.500V13H17zM17 13v7"/></svg>'

/** 수저에 빗금을 그은 것 */
const SOLD_OUT_ICON = FOOD_ICON.replace('</svg>', '<path d="M4 4l16 16"/></svg>')

function addPin(
  maps: NaverMaps,
  map: NaverMapObject,
  shop: ReservableShop,
  content: HTMLElement,
  /** 그림의 왼쪽 위에서 가게 자리까지(px) */
  anchor: number,
  isOn: boolean,
  onSelect: (shopId: string) => void,
) {
  const marker = new maps.Marker({
    map,
    position: new maps.LatLng(shop.lat, shop.lng),
    title: shop.name,
    icon: { content, anchor: new maps.Point(anchor, anchor) },
    zIndex: isOn ? 200 : 100,
  })
  maps.Event.addListener(marker, 'click', () => onSelect(shop.id))
  return marker
}
