import { useId, useState } from 'react'
import { useCheckIn, useDemo, useShopBoard, useToday } from '../api/queries'
import type { ReservationGuest } from '../api/types'
import { seatsOf } from '../lib/seats'
import { FloorPlan } from './FloorPlan'
import { CheckIcon } from './icons'
import { Button, ErrorText } from './ui'

/** 방금 입장을 확인한 손님. 어느 자리가 찼는지 크게 보인다. */
export function CheckedIn({ guest }: { guest: ReservationGuest }) {
  return (
    <div role="status" className="animate-rise rounded-2xl bg-accent px-5 py-7 text-center text-white">
      <span className="mx-auto grid size-16 place-items-center rounded-full bg-white text-accent">
        <CheckIcon className="size-10" />
      </span>
      <p className="mt-4 text-2xl font-bold">{guest.number}번 손님이 들어왔어요</p>
      <p className="mt-1 text-lg text-white/90">
        {guest.party_size}명, {guest.seat_size}인석이 찼어요
      </p>
    </div>
  )
}

/** 지금 가게의 자리. 입장을 확인하면 그 상이 바로 채워진다. */
export function ShopFloor({ shopId }: { shopId: string }) {
  const { data: demo } = useDemo()
  const { data: board } = useShopBoard(demo?.replay_game.id ?? '')
  const { data: today } = useToday(shopId)
  const shop = board?.shops.find(({ id }) => id === shopId)
  if (!board || !shop) return null
  return (
    <FloorPlan seats={seatsOf([shop])} guests={today?.game?.id === board.game.id ? today.reservations : undefined} />
  )
}

/** 예약 코드를 넣어 확인한다. 카메라를 쓸 수 없을 때도 된다. */
export function CodeEntry({ shopId }: { shopId: string }) {
  const checkIn = useCheckIn(shopId)
  const codeId = useId()
  const [code, setCode] = useState('')

  return (
    <section>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          checkIn.mutate({ code: code.trim() }, { onSuccess: () => setCode('') })
        }}
        className="flex gap-2"
      >
        <label htmlFor={codeId} className="sr-only">
          예약 코드
        </label>
        <input
          id={codeId}
          required
          autoComplete="off"
          autoCapitalize="characters"
          placeholder="예약 코드"
          value={code}
          onChange={(event) => setCode(event.target.value)}
          className="field flex-1 text-xl font-bold tracking-[0.08em] uppercase"
        />
        <Button type="submit" tone="sub" disabled={checkIn.isPending} className="shrink-0">
          확인
        </Button>
      </form>
      <ErrorText error={checkIn.error} />
      {checkIn.data && (
        <p role="status" className="mt-2.5 font-semibold">
          {checkIn.data.number}번 손님을 확인했어요. {checkIn.data.seat_size}인석이 찼어요.
        </p>
      )}
    </section>
  )
}
