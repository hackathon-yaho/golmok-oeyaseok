import { useId, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router'
import { useReserve, useShopBoard } from '../api/queries'
import type { ReservableShop, ShopBoard, Side } from '../api/types'
import { Dialog } from '../components/Dialog'
import { PinIcon } from '../components/icons'
import { Matchup, SideFlag } from '../components/Matchup'
import { Pending } from '../components/Notice'
import { Button, Choice, ErrorText, PageTitle, Panel } from '../components/ui'
import { formatDateTime, formatWon, peopleOptions, teamOf } from '../lib/format'

const SIDES: Side[] = ['away', 'home']

/** S-04 가게와 예약 */
export function ShopsPage() {
  const { gameId = '' } = useParams()
  const [pickedSize, setPickedSize] = useState<number>()
  const [side, setSide] = useState<Side>('away')
  const [shopId, setShopId] = useState<string>()

  // 고를 수 있는 일행 수를 먼저 받고, 그 일행이 앉을 수 있는 가게를 다시 묻는다.
  const overview = useShopBoard(gameId, null)
  const partySize = pickedSize ?? overview.data?.party_size.min ?? null
  const { data: board = overview.data } = useShopBoard(gameId, partySize)
  if (!board || partySize === null) return <Pending {...overview} />

  const shop = board.shops.find(({ id }) => id === shopId)

  return (
    <>
      <p className="font-medium text-muted">{formatDateTime(board.game.start_at)}</p>
      <PageTitle>
        <Matchup game={board.game} />
      </PageTitle>

      {board.is_accepting ? (
        <Choice
          legend="몇 명이 가나요?"
          name="party-size"
          options={peopleOptions(board.party_size)}
          value={partySize}
          onChange={setPickedSize}
          className="max-w-xl"
        />
      ) : (
        <Panel className="p-5 font-medium">이 경기는 예약이 끝났습니다.</Panel>
      )}

      {/* 폰에서는 구역을 하나씩, PC에서는 두 구역을 나란히 보인다. */}
      <Choice
        legend="응원하는 팀의 구역"
        name="side"
        options={SIDES.map((value) => ({ value, label: teamOf(board.game, value) }))}
        value={side}
        onChange={setSide}
        className="mt-6 md:hidden"
      />
      <div className="mt-4 grid gap-8 md:mt-9 md:grid-cols-2">
        {SIDES.map((value) => (
          <section key={value} className={value === side ? '' : 'max-md:hidden'}>
            <h2 className="mb-3 max-md:sr-only">
              <SideFlag side={value} className="text-lg">
                {teamOf(board.game, value)} 구역
              </SideFlag>
            </h2>
            <ul className="grid gap-3">
              {board.shops
                .filter((item) => item.side === value)
                .map((item) => (
                  <li key={item.id}>
                    <ShopCard shop={item} partySize={partySize} onPick={() => setShopId(item.id)} />
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </div>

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

interface ShopCardProps {
  shop: ReservableShop
  partySize: number
  onPick: () => void
}

function ShopCard({ shop, partySize, onPick }: ShopCardProps) {
  const isFull = shop.can_reserve === false
  return (
    <button
      type="button"
      disabled={!shop.can_reserve}
      onClick={onPick}
      className={`w-full rounded-xl border border-rule p-4 text-left transition-colors enabled:hover:border-grass ${isFull ? '' : 'bg-white'}`}
    >
      <span className="flex items-baseline justify-between gap-3">
        <span className={`font-sign text-2xl ${isFull ? 'text-muted' : ''}`}>{shop.name}</span>
        <span className="shrink-0 text-sm text-muted">최소 주문 {formatWon(shop.min_order)}</span>
      </span>
      <span className="mt-0.5 flex items-center gap-1 text-sm text-muted">
        <PinIcon className="size-4 shrink-0" />
        {shop.address}
      </span>
      {isFull ? (
        <span className="mt-3 block text-[0.9375rem] font-medium text-muted">
          {partySize}명이 앉을 자리가 없습니다
        </span>
      ) : (
        <span className="mt-3 flex gap-2">
          {shop.open_seats.map(({ size, count }) => (
            <span
              key={size}
              className={`flex-1 rounded-lg px-2 py-1.5 text-center text-sm ${count > 0 ? 'bg-fence-soft' : 'bg-chalk text-muted'}`}
            >
              {size}인석 <strong className="text-base tabular-nums">{count}</strong>
            </span>
          ))}
        </span>
      )}
    </button>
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
  const [nickname, setNickname] = useState('')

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
        onSuccess: async () => {
          await navigate('/fan/reservations')
          window.scrollTo(0, 0)
        },
      },
    )
  }

  return (
    <Dialog title={shop.name} onClose={onClose}>
      <SideFlag side={shop.side}>{teamOf(board.game, shop.side)} 구역</SideFlag>
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 [&>dd]:text-right [&>dd]:font-semibold [&>dt]:text-muted">
        <dt>경기</dt>
        <dd>{formatDateTime(board.game.start_at)}</dd>
        <dt>일행</dt>
        <dd>{partySize}명</dd>
        <dt>최소 주문</dt>
        <dd>{formatWon(shop.min_order)}</dd>
      </dl>
      <ul className="mt-4 list-disc space-y-1 rounded-lg bg-chalk py-3 pr-4 pl-8 text-[0.9375rem] marker:text-muted">
        <li>가게에서 음식값만 냅니다.</li>
        <li>경기가 시작할 때까지 오지 않으면 예약이 취소될 수 있습니다.</li>
      </ul>
      <form onSubmit={submit} className="mt-5">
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
          className="mt-2 min-h-12 w-full rounded-lg border border-rule bg-white px-4 placeholder:text-muted/70"
        />
        <ErrorText error={reserve.error} />
        <Button type="submit" disabled={reserve.isPending} className="mt-4 w-full">
          예약하기
        </Button>
      </form>
    </Dialog>
  )
}
