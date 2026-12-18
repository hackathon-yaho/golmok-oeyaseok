import { useState } from 'react'
import { useParams } from 'react-router'
import { useOffers, useSaveOffer } from '../api/queries'
import type { Offer } from '../api/types'
import { Meter } from '../components/Charts'
import { FloorPlan } from '../components/FloorPlan'
import { GameTitle } from '../components/GameTitle'
import { Notice, Pending } from '../components/Notice'
import { Panel, Segmented } from '../components/Panel'
import { Button, ErrorText, PageTitle, Stepper } from '../components/ui'
import { formatDay, formatNumber } from '../lib/format'

/** S-09 자리 내놓기. 일주일 안의 경기마다 따로 내놓는다. 재생 경기가 먼저 나온다. */
export function OwnerSeatsPage() {
  const { shopId = '' } = useParams()
  const offers = useOffers(shopId)
  const [pickedId, setPickedId] = useState<string>()
  if (!offers.data) return <Pending {...offers} />

  const offer = offers.data.find(({ game }) => game.id === pickedId) ?? offers.data.at(0)
  if (!offer) {
    return (
      <>
        <PageTitle>자리 내놓기</PageTitle>
        <div className="panel">
          <Notice>지금 자리를 내놓을 수 있는 경기가 없어요.</Notice>
        </div>
      </>
    )
  }
  return (
    <>
      <GameTitle title="자리 내놓기" game={offer.game} />
      {offers.data.length > 1 && (
        <div className="relative -mx-4 mb-3 overflow-x-auto px-4 [scrollbar-width:none]">
          <Segmented
            legend="경기"
            name="offer-game"
            options={offers.data.map(({ game }) => ({
              value: game.id,
              label: `${formatDay(game.start_at)} ${game.home} 대 ${game.away}`,
            }))}
            value={offer.game.id}
            onChange={setPickedId}
          />
        </div>
      )}
      <OfferForm key={offer.game.id} shopId={shopId} offer={offer} />
    </>
  )
}

function OfferForm({ shopId, offer }: { shopId: string; offer: Offer }) {
  const save = useSaveOffer(shopId, offer.game.id)
  const [counts, setCounts] = useState(() => offer.seats.map(({ count }) => count))

  // 저장하기 전에 몇 명이 앉는지 바로 보이려고 더한다. 저장한 값은 서버가 센 것을 쓴다.
  const capacity = offer.seats.reduce((sum, { size }, i) => sum + size * counts[i], 0)
  const isChanged = offer.seats.some(({ count }, i) => count !== counts[i])

  function submit() {
    save.mutate({
      seats: offer.seats.map(({ size }, i) => ({ size, count: counts[i] })),
    })
  }

  return (
    <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-[1.4fr_1fr]">
      <Panel title="자리 배치">
        <FloorPlan seats={offer.seats.map((seat, i) => ({ ...seat, count: counts[i] }))} />
      </Panel>
      <Panel title="몇 개를 내놓을까요?">
        <p aria-live="polite" className="text-3xl font-bold tracking-tight">
          {formatNumber(capacity)}자리
        </p>
        <div className="mt-3">
          {offer.recommended_seats > 0 ? (
            <Meter
              value={capacity}
              mark={offer.recommended_seats}
              markLabel={`알맞은 자리 ${formatNumber(offer.recommended_seats)}`}
            />
          ) : (
            <p className="text-[0.9375rem] text-soft">이날은 구장에 자리가 남아 평소대로 열어도 좋아요</p>
          )}
        </div>
        <ul className="mt-2">
          {offer.seats.map(({ size, reserved }, i) => (
            <li
              key={size}
              className="flex min-h-17 items-center justify-between gap-3 border-rule py-3 not-first:border-t"
            >
              <div>
                <p className="font-semibold">{size}인석</p>
                {reserved > 0 && (
                  <p className="text-[0.9375rem] text-muted">{reserved}개는 예약됐어요</p>
                )}
              </div>
              <Stepper
                label={`${size}인석`}
                unit="개"
                value={counts[i]}
                min={reserved}
                onChange={(next) => setCounts(counts.with(i, next))}
              />
            </li>
          ))}
        </ul>

        <Button disabled={save.isPending} onClick={submit} className="mt-4 w-full">
          자리 내놓기
        </Button>
        {save.isSuccess && !isChanged && (
          <p role="status" className="mt-3 text-center font-semibold">
            자리를 내놓았어요. 팬이 바로 예약할 수 있어요.
          </p>
        )}
        <ErrorText error={save.error} />
      </Panel>
    </div>
  )
}
