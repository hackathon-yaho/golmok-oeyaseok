import { useCallback, useState, type ReactNode } from 'react'
import type { GameRef, ReservableShop, Side } from '../api/types'
import { ChevronIcon } from './icons'
import { ShopDialog } from './ShopDialog'
import { ShopMap, type MapView } from './ShopMap'
import { Choice } from './ui'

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
  /** 지도와 목록 사이에 넣을 것 */
  children?: ReactNode
}

/** 지도와 목록이 한 몸으로 움직이는 가게 찾기. 지도에 보이는 가게만 목록에 나오고, 누른 가게가 맨 위에 온다. */
export function ShopBrowser({ game, shops, teams, aside, badge, detail, children }: Props) {
  const [side, setSide] = useState<Side | 'all'>('all')
  const [view, setView] = useState<MapView>()
  const [selectedId, setSelectedId] = useState<string>()
  const [openId, setOpenId] = useState<string>()
  const select = useCallback((id: string) => setSelectedId(id), [])
  const open = (id: string) => {
    setSelectedId(id)
    setOpenId(id)
  }

  const onSide = shops.filter((shop) => side === 'all' || shop.side === side)
  const selected = onSide.find(({ id }) => id === selectedId)
  const inView = onSide.filter((shop) => shop !== selected && (view?.contains(shop) ?? true))
  const opened = shops.find(({ id }) => id === openId)
  const close = () => setOpenId(undefined)

  return (
    <>
      <ShopMap shops={onSide} teams={teams} selectedId={selected?.id} onSelect={select} onView={setView} />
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

      {selected && (
        <div aria-live="polite" className="mt-3 rounded-2xl border-2 border-accent bg-white px-4">
          <ShopRow shop={selected} badge={badge(selected)} onOpen={open} />
        </div>
      )}
      {children}

      <h2 className="mt-5 mb-2 px-1 text-[0.9375rem] font-semibold text-soft">
        {view?.isPartial ? '지도에 보이는 가게' : '골목 가게'} {inView.length + (selected ? 1 : 0)}곳
      </h2>
      {inView.length > 0 && (
        <ul className="card px-4">
          {inView.map((shop) => (
            <li key={shop.id} className="border-rule not-first:border-t">
              <ShopRow shop={shop} badge={badge(shop)} onOpen={open} />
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
  badge: ReactNode
  onOpen: (shopId: string) => void
}

function ShopRow({ shop, badge, onOpen }: ShopRowProps) {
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
          {shop.category}, {shop.address}
        </span>
      </span>
      {badge}
      <ChevronIcon className="-mx-1 size-5 shrink-0 text-faint" />
    </button>
  )
}
