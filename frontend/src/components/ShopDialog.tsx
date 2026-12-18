import { useReserve } from '../api/queries'
import type { ReservableShop, ShopBoard } from '../api/types'
import { formatNumber } from '../lib/format'
import { openCount } from '../lib/seats'
import type { Plan } from '../lib/selected'
import { Dialog } from './Dialog'
import { TeamLogo } from './Matchup'
import { StreetView } from './StreetView'
import { Button, ErrorText } from './ui'

interface Props {
  board: ShopBoard
  shop: ReservableShop
  /** 먼저 정한 인원과 응원팀. 없으면 예약하기 전에 정하게 한다 */
  plan?: Plan
  /** 예약할 수 없으면 그 까닭. 그래도 가게는 볼 수 있다 */
  blocked?: string
  isPlaying: boolean
  onPlan: () => void
  onClose: () => void
  onReserved: () => void
}

/**
 * 가게 하나를 보고 바로 예약한다. 인원과 응원팀은 이미 정했으므로 여기서는 묻지 않는다.
 * 좌석은 서버가 그 인원이 앉을 수 있는 가장 작은 빈 좌석으로 잡는다(R-RSV-04).
 */
export function ShopDialog({ board, shop, plan, blocked, isPlaying, onPlan, onClose, onReserved }: Props) {
  const reserve = useReserve()
  const { game } = board
  const stop =
    blocked ??
    (openCount(shop) === 0
      ? '자리가 모두 찼어요. 다른 가게를 골라 주세요.'
      : plan && openCount(shop, plan.party) === 0
        ? `${plan.party}명이 앉을 자리가 없어요. 다른 가게를 골라 주세요.`
        : undefined)

  function submit({ party, side }: Plan) {
    // 예약되면 목록이 바뀌어 이 창이 먼저 사라진다. mutate에 거는 onSuccess는 그때 불리지 않는다.
    reserve
      .mutateAsync({ game_id: game.id, shop_id: shop.id, party_size: party, cheering: side })
      .then(onReserved, () => undefined)
  }

  return (
    <Dialog title={shop.name} onClose={onClose}>
      <p className="text-[0.9375rem] text-muted">
        {shop.category}, {shop.address}
      </p>
      <StreetView lat={shop.lat} lng={shop.lng} />
      <a
        href={`https://map.naver.com/p/search/${encodeURIComponent(`잠실새내 ${shop.name}`)}`}
        target="_blank"
        rel="noreferrer"
        className="mt-3 flex min-h-12 items-center justify-center rounded-xl border border-rule text-[0.9375rem] font-semibold text-soft hover:bg-chalk"
      >
        네이버 지도에서 보기
      </a>
      {isPlaying && (
        <p className="mt-3 flex items-center justify-center gap-2.5 rounded-xl bg-chalk px-4 py-2.5 font-semibold">
          <TeamLogo team={game[shop.side]} className="size-8" />
          {game[shop.side]} 팬 {formatNumber(shop.seated)}명이 보고 있어요
        </p>
      )}
      <ErrorText error={reserve.error} />
      {stop ? (
        <p role="status" className="mt-4 rounded-xl bg-chalk px-4 py-3.5 text-center font-semibold">
          {stop}
        </p>
      ) : plan ? (
        <Button disabled={reserve.isPending} onClick={() => submit(plan)} className="mt-4 w-full">
          {plan.party}명 예약하기
        </Button>
      ) : (
        <Button onClick={onPlan} className="mt-4 w-full">
          인원과 응원팀 정하기
        </Button>
      )}
    </Dialog>
  )
}
