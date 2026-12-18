import { useId, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useReservations, useReserve, useShopBoard } from '../api/queries'
import type { ReservableShop, ShopBoard, Side } from '../api/types'
import { Dialog } from '../components/Dialog'
import { ChevronIcon } from '../components/icons'
import { Matchup, TeamLogo } from '../components/Matchup'
import { Pending } from '../components/Notice'
import { PenaltyNotice } from '../components/PenaltyNotice'
import { Button, Choice, Empty, ErrorText } from '../components/ui'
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
      <p className="mb-5 text-[0.9375rem] text-muted">
        <Matchup game={board.game} />, {formatDateTime(board.game.start_at)}
      </p>

      <PenaltyNotice />
      {board.is_reserved && (
        <div className="mb-6 flex items-center justify-between gap-3 rounded-xl bg-chalk py-2.5 pr-2.5 pl-4">
          <p className="font-semibold">이 경기는 이미 예약했어요.</p>
          <Link to="/fan/reservations" className={buttonClass('small')}>
            내 예약 보기
          </Link>
        </div>
      )}
      {board.is_accepting ? (
        <Choice
          legend="몇 명이 같이 보나요?"
          name="party-size"
          options={peopleOptions(board.party_size)}
          value={partySize}
          onChange={setPickedSize}
        />
      ) : (
        <Empty title="이 경기는 예약이 끝났어요." />
      )}

      {/* 목록을 내려도 구역을 바꿀 수 있게 제목 줄 밑에 붙는다. */}
      <div className="sticky top-23 z-[5] -mx-6 mt-6 bg-white px-6">
        <Choice
          isTab
          legend="응원하는 팀의 구역"
          name="side"
          options={SIDES.map((value) => ({
            value,
            label: (
              <>
                <TeamLogo team={teamOf(board.game, value)} className="size-7" />
                {teamOf(board.game, value)} 구역
              </>
            ),
          }))}
          value={side}
          onChange={setSide}
        />
      </div>
      {board.is_accepting && (
        <p aria-live="polite" className="mt-5 text-[0.9375rem] font-semibold text-soft">
          {partySize}명이 앉을 수 있는 가게 {open.length}곳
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
          <summary className="flex min-h-12 cursor-pointer items-center text-[0.9375rem] text-soft">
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
    <li className="relative flex items-center gap-3 border-rule py-3.5 not-first:border-t">
      <div className="min-w-0 flex-1">
        <h2 className="font-semibold">{shop.name}</h2>
        <p className="truncate text-[0.9375rem] text-muted">
          {shop.category}, {shop.address}
        </p>
        <p className="text-[0.9375rem]">{seats.map(({ size, count }) => `${size}인석 ${count}개`).join(', ')}</p>
      </div>
      {/* 줄 어디를 눌러도 되게 단추의 누르는 자리를 줄 전체로 넓힌다. */}
      <button
        type="button"
        aria-label={`${shop.name} 예약하기`}
        disabled={isDisabled}
        onClick={onPick}
        className="-mr-2 grid size-11 shrink-0 place-items-center text-muted after:absolute after:inset-0 enabled:hover:text-ink disabled:opacity-40"
      >
        <ChevronIcon className="size-5" />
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
      <p className="text-[0.9375rem] text-soft">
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
          className="field mt-2"
        />
        <ErrorText error={reserve.error} />
        <Button type="submit" disabled={reserve.isPending} className="mt-4 w-full">
          예약하기
        </Button>
        <p className="mt-3 text-[0.9375rem] text-muted">
          가게에서 음식값만 내요. 경기 시작까지 오지 않으면 취소될 수 있어요.
        </p>
      </form>
    </Dialog>
  )
}
