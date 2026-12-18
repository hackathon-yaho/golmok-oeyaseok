import { useCallback, useState, type ReactNode } from 'react'
import { isFramed } from '../lib/frame'
import { askLocation, canLocate, distanceOf, formatDistance, isNear, type Point } from '../lib/location'
import type { GameRef, ReservableShop, Side } from '../api/types'
import { ChevronIcon, LocateIcon } from './icons'
import { ShopDialog } from './ShopDialog'
import { ShopMap, type MapView } from './ShopMap'
import { Button, Choice } from './ui'

interface Props {
  game: GameRef
  shops: ReservableShop[]
  /** 주면 지도의 동그라미에 응원팀을 보인다 */
  teams?: GameRef
  /** 구역을 고르는 줄의 오른쪽에 쓸 것 */
  aside: ReactNode
  /** 가게마다 오른쪽에 보일 상태 */
  badge: (shop: ReservableShop) => ReactNode
  /** 가게를 자세히 볼 때 아래에 넣을 것 */
  detail: (shop: ReservableShop, close: () => void) => ReactNode
  /** 가게가 하나도 없을 때의 말 */
  empty: string
  /** 지도와 목록 사이에 넣을 것 */
  children?: ReactNode
}

/** 지도와 목록이 한 몸으로 움직이는 가게 찾기. 지도에 보이는 가게만 목록에 나오고, 누른 가게가 맨 위에 온다. */
export function ShopBrowser({ game, shops, teams, aside, badge, detail, empty, children }: Props) {
  const [side, setSide] = useState<Side | 'all'>('all')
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
  const away = (shop: ReservableShop) => (mine.place ? distanceOf(mine.place, shop) : 0)
  const inView = onSide
    .filter((shop) => shop !== selected && (view?.contains(shop) ?? true))
    .toSorted((a, b) => away(a) - away(b))
  const distance = (shop: ReservableShop) => (mine.place ? formatDistance(away(shop)) : undefined)
  const opened = shops.find(({ id }) => id === openId)
  const close = () => setOpenId(undefined)

  return (
    <>
      <ShopMap
        shops={onSide}
        teams={teams}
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
      <div className="relative -mx-4 border-b border-rule bg-white px-5">
        <Choice
          isTab
          isWrapping
          legend="응원하는 팀"
          name="side"
          options={[
            { value: 'all', label: '전체' },
            { value: 'home', label: game.home },
            { value: 'away', label: game.away },
          ]}
          value={side}
          onChange={setSide}
        />
        <span className="absolute inset-y-0 right-5 flex items-center text-[0.9375rem] text-muted">
          {aside}
        </span>
      </div>

      {mine.shouldOffer && (
        <div className="card mt-3 flex items-center gap-1 py-2 pr-2 pl-4">
          <p className="mr-auto text-[0.9375rem] font-semibold">가까운 가게부터 볼까요?</p>
          <Button tone="small" onClick={mine.decline} className="min-h-10! border-0! text-muted">
            아니요
          </Button>
          <Button tone="small" onClick={mine.ask} className="min-h-10! border-accent! text-accent-deep">
            좋아요
          </Button>
        </div>
      )}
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
        <h2 className="mt-5 mb-2 px-1 text-[0.9375rem] font-semibold text-soft">
          {view?.isPartial ? '지도에 보이는 가게' : '골목 가게'} {inView.length + (selected ? 1 : 0)}곳
        </h2>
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

      {opened && (
        <ShopDialog shop={opened} onClose={close}>
          {detail(opened, close)}
        </ShopDialog>
      )}
    </>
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

const ASKED_KEY = 'golmok-location-asked'

/**
 * 내 위치. 처음 한 번 쓸지 묻고, 좋다고 하면 브라우저가 다시 허락을 받는다.
 * 받은 위치는 이 화면이 떠 있는 동안만 들고 있고 서버로 보내지 않는다.
 */
function useMyPlace() {
  const [place, setPlace] = useState<Point>()
  const [message, setMessage] = useState<string>()
  const [isAsking, setIsAsking] = useState(false)
  const [isAsked, setIsAsked] = useState(() => localStorage.getItem(ASKED_KEY) !== null)
  const canAsk = canLocate() && !isFramed

  const settle = () => {
    localStorage.setItem(ASKED_KEY, '1')
    setIsAsked(true)
  }
  const ask = () => {
    settle()
    setIsAsking(true)
    askLocation()
      .then((found) => {
        setPlace(isNear(found) ? found : undefined)
        setMessage(isNear(found) ? undefined : '지금 계신 곳이 멀어 잠실 골목을 보여 드려요.')
      })
      .catch(() => setMessage('위치를 쓸 수 없어 잠실 골목을 보여 드려요.'))
      .finally(() => setIsAsking(false))
  }
  return { place, message, isAsking, canAsk, shouldOffer: canAsk && !isAsked, ask, decline: settle }
}
