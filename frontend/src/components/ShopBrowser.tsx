import { useCallback, useState, type ReactNode } from 'react'
import { isFramed } from '../lib/frame'
import { askLocation, canLocate, distanceOf, formatDistance, isNear, type Point } from '../lib/location'
import type { GameRef, ReservableShop, Side } from '../api/types'
import { openCount } from '../lib/seats'
import { ChevronIcon, LocateIcon } from './icons'
import { TeamLogo } from './Matchup'
import { ShopMap, type MapView } from './ShopMap'

interface Props {
  game: GameRef
  shops: ReservableShop[]
  /** 주면 지도의 동그라미에 응원팀을 보인다 */
  teams?: GameRef
  /** 먼저 보일 구역. 응원팀을 정했으면 그 팀이다 */
  defaultSide?: Side
  /** 함께 앉을 인원 */
  party?: number
  /** 목록 제목의 오른쪽에 쓸 것 */
  aside: (shops: ReservableShop[]) => ReactNode
  /** 가게마다 오른쪽에 보일 상태 */
  badge: (shop: ReservableShop) => ReactNode
  /** 가게를 누르면 띄울 창 */
  dialog: (shop: ReservableShop, close: () => void) => ReactNode
  /** 가게가 하나도 없을 때의 말 */
  empty: string
  /** 지도와 목록 사이에 넣을 것 */
  children?: ReactNode
}

/** 지도와 목록이 한 몸으로 움직이는 가게 찾기. 지도에 보이는 가게만 목록에 나오고, 누른 가게가 맨 위에 온다. */
export function ShopBrowser({ game, shops, teams, defaultSide, party, aside, badge, dialog, empty, children }: Props) {
  // 손으로 고른 구역은 응원팀을 바꾸면 버리고 새 팀의 구역으로 간다.
  const [picked, setPicked] = useState<{ from?: Side; side: Side | 'all' }>()
  const side = picked && picked.from === defaultSide ? picked.side : (defaultSide ?? 'all')
  const [view, setView] = useState<MapView>()
  const [selectedId, setSelectedId] = useState<string>()
  const [openId, setOpenId] = useState<string>()
  const select = useCallback((id: string) => setSelectedId(id), [])
  const open = (id: string) => {
    setSelectedId(id)
    setOpenId(id)
  }

  const mine = useMyPlace()

  const onSide = shops.filter((shop) => side === 'all' || shop.side === side)
  const selected = onSide.find(({ id }) => id === selectedId)
  const isFull = (shop: ReservableShop) => Number(openCount(shop, party) === 0)
  const away = (shop: ReservableShop) => (mine.place ? distanceOf(mine.place, shop) : 0)
  const inView = onSide
    .filter((shop) => shop !== selected && (view?.contains(shop) ?? true))
    // 자리를 고를 때는 다 찬 가게를 뒤로 보낸다.
    .toSorted((a, b) => (teams ? 0 : isFull(a) - isFull(b)) || away(a) - away(b))
  const outside = onSide.length - inView.length - (selected ? 1 : 0)
  const distance = (shop: ReservableShop) => (mine.place ? formatDistance(away(shop)) : undefined)
  const opened = shops.find(({ id }) => id === openId)
  const close = () => setOpenId(undefined)

  return (
    <>
      <ShopMap
        shops={onSide}
        teams={teams}
        party={party}
        selectedId={selected?.id}
        me={mine.place}
        onSelect={select}
        onView={setView}
      >
        {mine.canAsk && (
          <button
            type="button"
            disabled={mine.isAsking}
            onClick={mine.ask}
            className="absolute bottom-3 left-3 flex min-h-10 items-center gap-1.5 rounded-full bg-white pr-3.5 pl-2.5 text-sm font-semibold shadow-[0_1px_5px_rgb(0_0_0/0.3)] disabled:text-muted"
          >
            <LocateIcon className="size-5 text-accent" />
            {mine.isAsking ? '찾는 중' : '내 위치'}
          </button>
        )}
      </ShopMap>
      <SideFilter game={game} value={side} onChange={(value) => setPicked({ from: defaultSide, side: value })} />

      {mine.message && (
        <p role="status" className="mt-3 px-1 text-[0.9375rem] text-soft">
          {mine.message}
        </p>
      )}

      {selected && (
        <div aria-live="polite" className="mt-3 rounded-2xl border-2 border-accent bg-white px-4">
          <ShopRow shop={selected} distance={distance(selected)} badge={badge(selected)} onOpen={open} />
        </div>
      )}
      {children}

      {shops.length === 0 ? (
        <p className="card mt-3 px-5 py-8 text-center text-soft">{empty}</p>
      ) : (
        <div className="mt-5 mb-2 flex items-baseline justify-between gap-3 px-1">
          <h2 className="text-lg font-bold">
            {side === 'all' ? '골목 가게' : `${game[side]} 응원 구역`} {onSide.length}곳
          </h2>
          <span className="text-[0.9375rem] text-muted">{aside(onSide)}</span>
        </div>
      )}
      {inView.length > 0 && (
        <ul className="card px-4">
          {inView.map((shop) => (
            <li key={shop.id} className="border-rule not-first:border-t">
              <ShopRow shop={shop} distance={distance(shop)} badge={badge(shop)} onOpen={open} />
            </li>
          ))}
        </ul>
      )}
      {outside > 0 && (
        <p className="mt-3 text-center text-[0.9375rem] text-muted">지도를 옮기면 {outside}곳이 더 보여요</p>
      )}

      {opened && dialog(opened, close)}
    </>
  )
}

interface SideFilterProps {
  game: GameRef
  value: Side | 'all'
  onChange: (side: Side | 'all') => void
}

/** 어느 팀의 구역을 볼지. 지도 바로 아래에 크게 두고, 고른 구역에 지도와 목록을 맞춘다. */
function SideFilter({ game, value, onChange }: SideFilterProps) {
  return (
    <fieldset className="-mx-4 border-b border-rule bg-white px-4 py-2.5">
      <legend className="sr-only">응원하는 팀의 구역</legend>
      <div className="grid grid-cols-[1fr_1fr_auto] gap-2">
        {(['home', 'away', 'all'] as const).map((side) => (
          <label
            key={side}
            className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl bg-chalk px-4 font-semibold transition-colors hover:bg-chalk-deep has-checked:bg-accent has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink"
          >
            <input
              type="radio"
              name="side"
              className="sr-only"
              checked={side === value}
              onChange={() => onChange(side)}
            />
            {side !== 'all' && <TeamLogo team={game[side]} className="size-8" />}
            {side === 'all' ? '전체' : game[side]}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

interface ShopRowProps {
  shop: ReservableShop
  /** 내 위치를 쓸 때의 거리 */
  distance?: string
  badge: ReactNode
  onOpen: (shopId: string) => void
}

function ShopRow({ shop, distance, badge, onOpen }: ShopRowProps) {
  return (
    <button
      type="button"
      aria-label={`${shop.name} 자세히 보기`}
      onClick={() => onOpen(shop.id)}
      className="flex w-full items-center gap-3 py-3.5 text-left"
    >
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{shop.name}</span>
        <span className="block truncate text-[0.9375rem] text-muted">
          {distance && <strong className="text-accent">{distance} </strong>}
          {shop.category}, {shop.address}
        </span>
      </span>
      {badge}
      <ChevronIcon className="-mx-1 size-5 shrink-0 text-faint" />
    </button>
  )
}

/**
 * 내 위치. 지도의 단추를 누르면 브라우저가 허락을 받는다.
 * 받은 위치는 이 화면이 떠 있는 동안만 들고 있고 서버로 보내지 않는다.
 */
function useMyPlace() {
  const [place, setPlace] = useState<Point>()
  const [message, setMessage] = useState<string>()
  const [isAsking, setIsAsking] = useState(false)
  const canAsk = canLocate() && !isFramed

  const ask = () => {
    setIsAsking(true)
    askLocation()
      .then((found) => {
        setPlace(isNear(found) ? found : undefined)
        setMessage(isNear(found) ? undefined : '지금 계신 곳이 멀어 잠실 골목을 보여 드려요.')
      })
      .catch(() => setMessage('위치를 쓸 수 없어 잠실 골목을 보여 드려요.'))
      .finally(() => setIsAsking(false))
  }
  return { place, message, isAsking, canAsk, ask }
}
