import { useState, type ReactNode } from 'react'
import { useReserve } from '../api/queries'
import type { GameRef, ReservableShop, ShopBoard, Side } from '../api/types'
import { readTeam, saveTeam } from '../lib/fan'
import { formatDateTime, formatNumber } from '../lib/format'
import { openCount, seatOptions } from '../lib/seats'
import { Dialog } from './Dialog'
import { TeamLogo } from './Matchup'
import { StreetView } from './StreetView'
import { Button, Choice, ErrorText } from './ui'

interface Props {
  board: ShopBoard
  shop: ReservableShop
  /** 예약할 수 없으면 그 까닭. 그래도 가게는 볼 수 있다 */
  blocked?: string
  isPlaying: boolean
  onClose: () => void
  onReserved: () => void
}

const STEPS = ['가게', '자리', '응원팀']

/**
 * 가게 하나를 보고 예약한다. 가게, 자리, 응원팀을 한 장에 하나씩 묻는다. 이름도 돈도 묻지 않는다.
 * 다 찬 가게와 예약할 수 없는 때는 첫 장에서 알리고 다음으로 넘어가지 않는다.
 */
export function ShopDialog({ board, shop, blocked, isPlaying, onClose, onReserved }: Props) {
  const reserve = useReserve()
  const { game, arrive_by: arriveBy } = board
  const options = seatOptions(shop)
  const [step, setStep] = useState(0)
  const [size, setSize] = useState(() => options.find(({ open }) => open > 0)?.size)
  const [cheering, setCheering] = useState<Side | undefined>(() => savedSide(game))
  const stop = blocked ?? (openCount(shop) === 0 ? '자리가 모두 찼어요. 다른 가게를 골라 주세요.' : undefined)
  // 고르는 사이에 다른 사람이 먼저 잡을 수 있다.
  const isSizeOpen = options.some((option) => option.size === size && option.open > 0)

  function submit() {
    if (!size || !cheering) return
    // 예약되면 목록이 바뀌어 이 창이 먼저 사라진다. mutate에 거는 onSuccess는 그때 불리지 않는다.
    reserve
      .mutateAsync({ game_id: game.id, shop_id: shop.id, party_size: size, seat_size: size, cheering })
      .then(
        () => {
          saveTeam(game[cheering])
          onReserved()
        },
        () => undefined,
      )
  }

  return (
    <Dialog title={shop.name} onClose={onClose}>
      {!stop && <Progress step={step} />}

      {/* 거리뷰를 다시 받지 않으려고 첫 장은 지우지 않고 가린다. */}
      <div hidden={step !== 0}>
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
          네이버 지도에서 정보 보기
        </a>
        {isPlaying && (
          <p className="mt-3 flex items-center justify-center gap-2.5 rounded-xl bg-chalk px-4 py-2.5 font-semibold">
            <TeamLogo team={game[shop.side]} className="size-8" />
            {game[shop.side]} 팬 {formatNumber(shop.seated)}명이 보고 있어요
          </p>
        )}
        {stop ? (
          <p role="status" className="mt-4 rounded-xl bg-chalk px-4 py-3.5 text-center font-semibold">
            {stop}
          </p>
        ) : (
          <Button onClick={() => setStep(1)} className="mt-4 w-full">
            다음
          </Button>
        )}
      </div>

      {!stop && step === 1 && (
        <>
          <Choice
            legend="몇 인석으로 할까요?"
            name="seat-size"
            options={options.map(({ size: value, open }) => ({
              value,
              isDisabled: open === 0,
              label: (
                <span className="grid justify-items-center gap-1 py-4 leading-snug">
                  <Chairs count={value} />
                  {value}인석
                  <span className="text-sm font-medium text-muted">{open > 0 ? `${open}개 남음` : '매진'}</span>
                </span>
              ),
            }))}
            value={size}
            onChange={setSize}
          />
          <p className="mt-3 text-center text-[0.9375rem] text-soft">1번이어도 먼저 온 팀이 좋은 자리를 골라요.</p>
          <Steps onBack={() => setStep(0)}>
            <Button disabled={!isSizeOpen} onClick={() => setStep(2)}>
              다음
            </Button>
          </Steps>
        </>
      )}

      {!stop && step === 2 && (
        <>
          <Choice
            legend="어느 팀을 응원하세요?"
            name="cheering"
            options={(['home', 'away'] as const).map((value) => ({
              value,
              label: (
                <span className="grid justify-items-center gap-2 py-4">
                  <TeamLogo team={game[value]} className="size-16" />
                  {game[value]}
                </span>
              ),
            }))}
            value={cheering}
            onChange={setCheering}
          />
          {arriveBy && (
            <div className="mt-4 rounded-xl bg-accent-soft px-4 py-3 text-center">
              <p className="text-lg font-bold text-accent-deep">{formatDateTime(arriveBy)}까지 와 주세요</p>
              <p className="mt-0.5 text-[0.9375rem] text-soft">늦으면 가게에서 노쇼로 처리할 수 있어요.</p>
            </div>
          )}
          <ErrorText error={reserve.error} />
          <Steps onBack={() => setStep(1)}>
            <Button disabled={!cheering || !isSizeOpen || reserve.isPending} onClick={submit}>
              {size}인석 예약하기
            </Button>
          </Steps>
        </>
      )}
    </Dialog>
  )
}

/** 전에 고른 팀이 이 경기에 나오면 그 팀에서 시작한다. */
function savedSide(game: GameRef): Side | undefined {
  const team = readTeam()
  return team === game.home ? 'home' : team === game.away ? 'away' : undefined
}

function Progress({ step }: { step: number }) {
  return (
    <div className="mb-4">
      <p className="sr-only">
        {STEPS.length}단계 가운데 {step + 1}단계, {STEPS[step]}
      </p>
      <div aria-hidden="true" className="grid grid-cols-3 gap-1.5">
        {STEPS.map((name, i) => (
          <span
            key={name}
            className={`h-1 rounded-full transition-colors ${i <= step ? 'bg-accent' : 'bg-chalk-deep'}`}
          />
        ))}
      </div>
    </div>
  )
}

function Steps({ onBack, children }: { onBack: () => void; children: ReactNode }) {
  return (
    <div className="mt-5 grid grid-cols-[auto_1fr] gap-2">
      <Button tone="sub" onClick={onBack}>
        이전
      </Button>
      {children}
    </div>
  )
}

/** 상에 둘러앉은 모양 */
function Chairs({ count }: { count: number }) {
  return (
    <span aria-hidden="true" className="grid grid-flow-col grid-rows-2 gap-1">
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className="size-3 rounded-[4px] bg-accent" />
      ))}
    </span>
  )
}
