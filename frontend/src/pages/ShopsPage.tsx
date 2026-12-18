import { useId, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useReservations, useReserve, useShopBoard } from '../api/queries'
import type { ReservableShop, ShopBoard, Side } from '../api/types'
import { Dialog } from '../components/Dialog'
import { Matchup } from '../components/Matchup'
import { Pending } from '../components/Notice'
import { PenaltyNotice } from '../components/PenaltyNotice'
import { Button, Choice, ErrorText, Panel } from '../components/ui'
import { buttonClass } from '../lib/button'
import { formatDateTime, peopleOptions, teamOf } from '../lib/format'

const SIDES: Side[] = ['away', 'home']

/** S-04 가게와 예약 */
export function ShopsPage() {
  const { gameId = '' } = useParams()
  const [pickedSize, setPickedSize] = useState<number>()
  const [side, setSide] = useState<Side>('away')
  const [shopId, setShopId] = useState<string>()

  // 고를 수 있는 일행 수를 먼저 받고, 그 일행이 앉을 수 있는 가게를 다시 묻는다.
  const overview = useShopBoard(gameId, null)
  const { data: mine } = useReservations()
  const partySize = pickedSize ?? overview.data?.party_size.min ?? null
  const { data: board = overview.data } = useShopBoard(gameId, partySize)
  if (!board || partySize === null) return <Pending {...overview} />

  const shop = board.shops.find(({ id }) => id === shopId)
  const inSide = board.shops.filter((item) => item.side === side)
  const full = inSide.filter(({ can_reserve }) => can_reserve === false)
  const open = inSide.filter(({ can_reserve }) => can_reserve !== false)
  const isBlocked = board.is_reserved || Boolean(mine?.penalty.suspended_until)

  return (
    <>
      <p className="mb-4 text-muted">
        {formatDateTime(board.game.start_at)} <Matchup game={board.game} />
      </p>

      <PenaltyNotice />
      {board.is_reserved && (
        <Panel className="mb-5 flex flex-wrap items-center justify-between gap-3 p-4">
          <p className="font-semibold">이 경기는 이미 예약했습니다.</p>
          <Link to="/fan/reservations" className={buttonClass('outline')}>
            내 예약 보기
          </Link>
        </Panel>
      )}
      {board.is_accepting ? (
        <Choice
          legend="몇 명이 가나요?"
          name="party-size"
          options={peopleOptions(board.party_size)}
          value={partySize}
          onChange={setPickedSize}
        />
      ) : (
        <Panel className="p-4 md:p-5 font-medium">이 경기는 예약이 끝났습니다.</Panel>
      )}

      {/* 목록을 내려도 구역을 바꿀 수 있게 제목 줄 밑에 붙는다. */}
      <div className="sticky top-15 z-[5] -mx-5 mt-4 bg-white px-5">
        <Choice
          isTab
          legend="응원하는 팀의 구역"
          name="side"
          options={SIDES.map((value) => ({ value, label: `${teamOf(board.game, value)} 구역` }))}
          value={side}
          onChange={setSide}
        />
      </div>
      {board.is_accepting && (
        <p aria-live="polite" className="mt-4 text-sm text-muted">
          {partySize}명이 앉을 수 있는 가게 <strong className="text-ink">{open.length}곳</strong>
        </p>
      )}
      <ul>
        {open.map((item) => (
          <ShopItem
            key={item.id}
            shop={item}
            isDisabled={isBlocked || !item.can_reserve}
            onPick={() => setShopId(item.id)}
          />
        ))}
      </ul>
      {full.length > 0 && (
        <details className="mt-2 border-t border-rule">
          <summary className="flex min-h-12 cursor-pointer items-center text-muted">
            {partySize}명 자리가 없는 가게 {full.length}곳
          </summary>
          <ul className="pb-2 text-muted">
            {full.map(({ id, name, category }) => (
              <li key={id} className="py-1.5">
                {name} <span className="text-sm">{category}</span>
              </li>
            ))}
          </ul>
        </details>
      )}

      {shop && (
        <ReserveDialog
          board={board}
          shop={shop}
          partySize={partySize}
          onClose={() => setShopId(undefined)}
        />
      )}
    </>
  )
}

interface ShopItemProps {
  shop: ReservableShop
  isDisabled: boolean
  onPick: () => void
}

function ShopItem({ shop, isDisabled, onPick }: ShopItemProps) {
  const seats = shop.open_seats.filter(({ count }) => count > 0)
  return (
    <li className="relative flex items-center gap-4 border-rule py-4 not-first:border-t">
      <div className="min-w-0 flex-1">
        <h2 className="text-lg font-bold">{shop.name}</h2>
        <p className="truncate text-sm text-muted">
          {shop.category}, {shop.address}
        </p>
        <p className="mt-1">{seats.map(({ size, count }) => `${size}인석 ${count}개`).join(', ')}</p>
      </div>
      {/* 줄 어디를 눌러도 되게 단추의 누르는 자리를 줄 전체로 넓힌다. */}
      <button
        type="button"
        aria-label={`${shop.name} 예약하기`}
        disabled={isDisabled}
        onClick={onPick}
        className="min-h-11 shrink-0 rounded-full bg-fence-soft px-5 font-bold text-grass-dark transition-colors after:absolute after:inset-0 enabled:hover:bg-[#d3e4da] disabled:bg-chalk disabled:text-muted"
      >
        예약
      </button>
    </li>
  )
}

interface ReserveDialogProps {
  board: ShopBoard
  shop: ReservableShop
  partySize: number
  onClose: () => void
}

function ReserveDialog({ board, shop, partySize, onClose }: ReserveDialogProps) {
  const navigate = useNavigate()
  const reserve = useReserve()
  const nicknameId = useId()
  const { data: mine } = useReservations()
  // 앞에 예약한 적이 있으면 그 닉네임을 채워 둔다.
  const [nickname, setNickname] = useState(mine?.reservations.at(-1)?.nickname ?? '')

  function submit(event: FormEvent) {
    event.preventDefault()
    reserve.mutate(
      {
        game_id: board.game.id,
        shop_id: shop.id,
        party_size: partySize,
        nickname: nickname.trim(),
      },
      {
        onSuccess: () => navigate('/fan/reservations', { state: { isNew: true } }),
      },
    )
  }

  return (
    <Dialog title={shop.name} onClose={onClose}>
      <p className="text-muted">
        {formatDateTime(board.game.start_at)}, {partySize}명, {teamOf(board.game, shop.side)} 구역
      </p>
      <form onSubmit={submit} className="mt-4">
        <label htmlFor={nicknameId} className="font-semibold">
          닉네임
        </label>
        <input
          id={nicknameId}
          required
          maxLength={20}
          pattern=".*\S.*"
          autoComplete="off"
          placeholder="가게에서 부를 이름"
          value={nickname}
          onChange={(event) => setNickname(event.target.value)}
          className="mt-2 min-h-13 w-full rounded-xl border border-ink/30 bg-white px-4 placeholder:text-muted"
        />
        <ErrorText error={reserve.error} />
        <Button type="submit" disabled={reserve.isPending} className="mt-4 w-full">
          예약하기
        </Button>
        <p className="mt-3 text-sm text-muted">
          가게에서 음식값만 냅니다. 경기가 시작할 때까지 오지 않으면 예약이 취소될 수 있습니다.
        </p>
      </form>
    </Dialog>
  )
}
