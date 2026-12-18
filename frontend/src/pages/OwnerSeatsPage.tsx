import { useState } from 'react'
import { useParams } from 'react-router'
import { useOffers, useSaveOffer } from '../api/queries'
import type { Offer } from '../api/types'
import { Matchup } from '../components/Matchup'
import { Notice, Pending } from '../components/Notice'
import { Button, ErrorText, PageTitle, Panel, SectionTitle, Stepper } from '../components/ui'
import { formatDateTime, formatNumber } from '../lib/format'

/** S-09 자리 내놓기 */
export function OwnerSeatsPage() {
  const { shopId = '' } = useParams()
  const offers = useOffers(shopId)
  if (!offers.data) return <Pending {...offers} />

  return (
    <>
      <PageTitle>자리 내놓기</PageTitle>
      {offers.data.length === 0 && <Notice>지금 자리를 내놓을 수 있는 경기가 없습니다.</Notice>}
      {offers.data.map((offer) => (
        <OfferForm key={offer.game.id} shopId={shopId} offer={offer} />
      ))}
    </>
  )
}

function OfferForm({ shopId, offer }: { shopId: string; offer: Offer }) {
  const save = useSaveOffer(shopId, offer.game.id)
  const [counts, setCounts] = useState(() => offer.seats.map(({ count }) => count))
  const [minOrder, setMinOrder] = useState(offer.min_order)

  // 저장하기 전에 몇 명이 앉는지 바로 보이려고 더한다. 저장한 값은 서버가 센 것을 쓴다.
  const capacity = offer.seats.reduce((sum, { size }, i) => sum + size * counts[i], 0)
  const isChanged =
    minOrder !== offer.min_order || offer.seats.some(({ count }, i) => count !== counts[i])
  const scale = Math.max(capacity, offer.recommended_seats, 1)

  function submit() {
    save.mutate({
      seats: offer.seats.map(({ size }, i) => ({ size, count: counts[i] })),
      min_order: minOrder,
    })
  }

  return (
    <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[3fr_2fr] xl:gap-8">
      <Panel>
        <div className="border-b border-rule p-4 md:p-5">
          <p className="text-muted">{formatDateTime(offer.game.start_at)}</p>
          <h2 className="font-sign text-2xl md:text-3xl">
            <Matchup game={offer.game} />
          </h2>
        </div>
        <ul>
          {offer.seats.map(({ size, reserved }, i) => (
            <li
              key={size}
              className="flex items-center justify-between gap-3 border-b border-rule px-4 py-2.5 md:px-5 md:py-3.5"
            >
              <div>
                <p className="font-semibold">{size}인석</p>
                <p className="text-sm text-muted">
                  {reserved > 0 ? `${reserved}개 예약됨` : '예약 없음'}
                </p>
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
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 md:px-5 md:py-3.5">
          <p className="font-semibold">최소 주문 금액</p>
          <Stepper
            label="최소 주문 금액"
            unit="원"
            value={minOrder}
            step={offer.min_order_step}
            onChange={setMinOrder}
          />
        </div>
      </Panel>

      <Panel className="p-4 md:p-5">
        <SectionTitle>내놓는 자리</SectionTitle>
        <p className="mt-1">
          <strong className="font-sign text-4xl md:text-5xl font-normal">{formatNumber(capacity)}</strong>
          <span className="ml-1 text-lg font-semibold">명이 앉을 수 있습니다</span>
        </p>
        <dl className="mt-4 grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-2 text-sm">
          <Bar label="내놓는 자리" value={capacity} scale={scale} className="bg-grass" />
          <Bar
            label="권장 좌석"
            value={offer.recommended_seats}
            scale={scale}
            className="bg-ink/35"
          />
        </dl>
        <Button disabled={save.isPending} onClick={submit} className="mt-5 w-full">
          자리 내놓기
        </Button>
        {save.isSuccess && !isChanged && (
          <p role="status" className="mt-2 text-sm font-medium text-grass-dark">
            자리를 내놓았습니다. 팬이 바로 예약할 수 있습니다.
          </p>
        )}
        <ErrorText error={save.error} />
      </Panel>
    </div>
  )
}

interface BarProps {
  label: string
  value: number
  scale: number
  className: string
}

function Bar({ label, value, scale, className }: BarProps) {
  return (
    <>
      <dt className="text-muted">{label}</dt>
      <dd className="col-span-2 grid grid-cols-subgrid items-center">
        <span className="h-3 rounded-r-sm bg-chalk">
          <span
            className={`block h-full rounded-r-sm transition-[width] ${className}`}
            style={{ width: `${(value / scale) * 100}%` }}
          />
        </span>
        <span className="min-w-10 text-right font-semibold tabular-nums">
          {formatNumber(value)}석
        </span>
      </dd>
    </>
  )
}
