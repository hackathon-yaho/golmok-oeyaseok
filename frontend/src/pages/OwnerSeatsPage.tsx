import { useState } from 'react'
import { useParams } from 'react-router'
import { useOffers, useSaveOffer } from '../api/queries'
import type { Offer } from '../api/types'
import { Floor } from '../components/Floor'
import { Matchup, TeamLogos } from '../components/Matchup'
import { Notice, Pending } from '../components/Notice'
import { Button, ErrorText, PageTitle, Stepper } from '../components/ui'
import { formatDateTime, formatNumber } from '../lib/format'

/** S-09 자리 내놓기 */
export function OwnerSeatsPage() {
  const { shopId = '' } = useParams()
  const offers = useOffers(shopId)
  if (!offers.data) return <Pending {...offers} />

  return (
    <>
      <PageTitle>자리 내놓기</PageTitle>
      {offers.data.length === 0 && <Notice>지금 자리를 내놓을 수 있는 경기가 없어요.</Notice>}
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
    <section>
      <div className="flex items-center gap-3">
        <TeamLogos game={offer.game} />
        <div>
          <h2 className="font-semibold">
            <Matchup game={offer.game} />
          </h2>
          <p className="text-[0.9375rem] text-muted">{formatDateTime(offer.game.start_at)}</p>
        </div>
      </div>

      <p className="mt-6 text-xl font-bold">{formatNumber(capacity)}자리를 내놓아요</p>
      <p className="mt-0.5 mb-5 text-soft">
        이날은 <strong className="text-ink">{formatNumber(offer.recommended_seats)}자리</strong>쯤이
        알맞아요
      </p>
      <Floor seats={offer.seats.map((seat, i) => ({ ...seat, count: counts[i] }))} />

      <ul className="mt-4">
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
    </section>
  )
}
