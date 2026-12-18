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
  selectedId?: string
  /** 내 위치. 주면 파란 점을 찍고 그리로 옮긴다 */
  me?: Point
  onSelect: (shopId: string) => void
  /** 지도를 옮기거나 확대할 때마다 지금 보이는 곳을 알린다. 지도가 사라지면 undefined */
  onView: (view: MapView | undefined) => void
  /** 지도 위에 얹을 단추. 지도가 사라지면 함께 사라진다 */
  children?: ReactNode
}

export interface MapView {
  contains: (shop: ReservableShop) => boolean
  /** 화면 밖에 있는 가게가 있는지 */
  isPartial: boolean
}

/** 이만큼 확대하면 모든 가게에 이름을 붙인다. 그보다 멀면 이름끼리 겹친다. */
const NAME_ZOOM = 18

/**
 * 가게 위치를 찍은 네이버 지도. 초록은 자리가 남은 가게, 회색에 빗금과 '매진'이 붙은 것은 다 찬 가게이고, 경기 중에는 응원팀 로고다.
 * 누른 가게와, 가까이 확대한 때의 모든 가게에 이름이 붙는다.
 * 지도를 쓸 수 없으면 이 칸만 사라지고 아래 목록으로 고른다.
 */
export function ShopMap({ shops, teams, selectedId, me, onSelect, onView, children }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const [maps, setMaps] = useState<NaverMaps>()
  const [map, setMap] = useState<NaverMapObject>()
  const [isFailed, setIsFailed] = useState(false)
  const fail = useCallback(() => {
    setIsFailed(true)
    onView(undefined)
  }, [onView])
  // 자리 수가 바뀔 때마다 지도를 새로 맞추지 않으려고, 처음 받은 가게로만 범위를 잡는다.
  const firstShops = useRef(shops)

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
      const places: Point[] = firstShops.current.length > 0 ? gathered(firstShops.current) : [STREET]
      const positions = places.map(({ lat, lng }) => new maps.LatLng(lat, lng))
      created = new maps.Map(element, {
        center: positions[0],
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
      const bounds = new maps.LatLngBounds(positions[0], positions[0])
      for (const position of positions) bounds.extend(position)
      // 아래는 왼쪽 아래의 단추가 가게와 이름을 가리지 않게 더 비운다.
      if (places.length > 1) created.fitBounds(bounds, { top: 14, right: 28, bottom: 70, left: 28 })
      const current = created
      const tell = () =>
        attempt(() => {
          element.classList.toggle('map-near', current.getZoom() >= NAME_ZOOM)
          const view = current.getBounds()
          const contains = ({ lat, lng }: ReservableShop) => view.hasLatLng(new maps.LatLng(lat, lng))
          onView({ contains, isPartial: !firstShops.current.every(contains) })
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
    if (!maps || !map) return
    const markers: ReturnType<typeof addPin>[] = []
    attempt(() => {
      for (const shop of shops) {
        const isOn = shop.id === selectedId
        const pin = newPin(shop, teams?.[shop.side], isOn)
        markers.push(addPin(maps, map, shop, pin, isOn, onSelect))
      }
    }, fail)
    return () => {
      for (const marker of markers) attempt(() => marker.setMap(null))
    }
  }, [maps, map, shops, teams, selectedId, onSelect, fail])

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
    <div className="relative -mx-4 -mt-2">
      <div ref={box} aria-hidden="true" className="h-72 bg-chalk" />
      {children}
    </div>
  )
}

/** 모여 있는 가게. 한두 곳이 멀리 떨어져 있다고 지도가 멀어져 나머지가 겹치지 않게, 가장 먼 10%를 뺀다. */
function gathered(shops: ReservableShop[]): ReservableShop[] {
  const middle = (key: 'lat' | 'lng') =>
    shops.map((shop) => shop[key]).toSorted((a, b) => a - b)[Math.floor(shops.length / 2)]
  const center = { lat: middle('lat'), lng: middle('lng') }
  return shops
    .toSorted((a, b) => distanceOf(center, a) - distanceOf(center, b))
    .slice(0, Math.ceil(shops.length * 0.9))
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
function newPin(shop: ReservableShop, team: string | undefined, isOn: boolean): HTMLElement {
  const pin = document.createElement('span')
  const isFull = team === undefined && openCount(shop) === 0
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

const FOOD_ICON =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4v5a2.500 2.500 0 0 0 5 0V4M9.500 4v16M17 4c-1.700 1.200-2.500 3.200-2.500 5.500V13H17zM17 13v7"/></svg>'

/** 수저에 빗금을 그은 것 */
const SOLD_OUT_ICON = FOOD_ICON.replace('</svg>', '<path d="M4 4l16 16"/></svg>')

function addPin(
  maps: NaverMaps,
  map: NaverMapObject,
  shop: ReservableShop,
  content: HTMLElement,
  isOn: boolean,
  onSelect: (shopId: string) => void,
) {
  const marker = new maps.Marker({
    map,
    position: new maps.LatLng(shop.lat, shop.lng),
    title: shop.name,
    icon: { content, anchor: new maps.Point(16, 16) },
    zIndex: isOn ? 200 : 100,
  })
  maps.Event.addListener(marker, 'click', () => onSelect(shop.id))
  return marker
}
