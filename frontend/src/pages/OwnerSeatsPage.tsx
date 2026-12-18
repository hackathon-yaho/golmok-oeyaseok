import { useState } from 'react'
import { useParams } from 'react-router'
import { useOffers, useSaveOffer } from '../api/queries'
import type { Offer } from '../api/types'
import { FloorPlan } from '../components/FloorPlan'
import { GameTitle } from '../components/GameTitle'
import { Notice, Pending } from '../components/Notice'
import { Panel } from '../components/Panel'
import { Button, ErrorText, PageTitle, Stepper } from '../components/ui'
import { formatNumber } from '../lib/format'

/** S-09 자리 내놓기 */
export function OwnerSeatsPage() {
  const { shopId = '' } = useParams()
  const offers = useOffers(shopId)
  if (!offers.data) return <Pending {...offers} />

  return (
    <>
      {offers.data.length === 0 && (
        <>
          <PageTitle>자리 내놓기</PageTitle>
          <div className="card">
            <Notice>지금 자리를 내놓을 수 있는 경기가 없어요.</Notice>
          </div>
        </>
      )}
      {offers.data.map((offer) => (
        <OfferForm key={offer.game.id} shopId={shopId} offer={offer} />
      ))}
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
    <>
      <GameTitle title="자리 내놓기" game={offer.game} />
      <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-[1.4fr_1fr] lg:gap-4">
        <Panel title="자리 배치" aside={`모두 ${formatNumber(capacity)}자리`}>
          <FloorPlan seats={offer.seats.map((seat, i) => ({ ...seat, count: counts[i] }))} />
        </Panel>
        <Panel title="몇 개를 내놓을까요?">
          <p className="rounded-xl bg-accent-soft px-4 py-3 text-[0.9375rem] text-accent-deep">
            이날은 <strong>{formatNumber(offer.recommended_seats)}자리</strong>쯤이 알맞아요
          </p>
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
    </>
  )
}
