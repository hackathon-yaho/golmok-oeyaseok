import { useId, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import {
  useCancelGuest,
  useCheckIn,
  usePay,
  useToday,
} from '../api/queries'
import type { ReservationGuest, ReservationStatus } from '../api/types'
import { CodeEntry } from '../components/CheckIn'
import { Dialog } from '../components/Dialog'
import { CameraIcon } from '../components/icons'
import { GameTitle } from '../components/GameTitle'
import { GuestStatus } from '../components/GuestStatus'
import { Notice, Pending } from '../components/Notice'
import { Panel, Segmented } from '../components/Panel'
import {
  Button,
  ErrorText,
  PageTitle,
} from '../components/ui'
import { formatTime, formatWon } from '../lib/format'
import { buttonClass } from '../lib/button'
import { GUEST_STATUS } from '../lib/guest'

/** 손님은 번호표로 부른다. */
function guestName({ number }: ReservationGuest): string {
  return `${number}번 손님`
}

type Filter = 'all' | ReservationStatus

/** S-10 오늘 손님. 안 온 손님만 따로 볼 수 있다. */
export function OwnerTodayPage() {
  const { shopId = '' } = useParams()
  const today = useToday(shopId)
  const [filter, setFilter] = useState<Filter>('all')
  if (!today.data) return <Pending {...today} />

  const { game, reservations: guests } = today.data
  if (!game || guests.length === 0) {
    return (
      <>
        <PageTitle>손님</PageTitle>
        <div className="panel">
          <Notice>{game ? '예약한 손님이 없어요.' : '오늘은 경기가 없어요.'}</Notice>
        </div>
      </>
    )
  }

  const countOf = (status: ReservationStatus) => guests.filter((guest) => guest.status === status).length
  const waiting = countOf('reserved')
  const filters = (['reserved', 'seated', 'paid', 'no_show'] as const).filter((status) => countOf(status) > 0)
  // 고른 상태의 손님이 모두 바뀌면 전체로 돌아간다.
  const shown = filters.some((status) => status === filter) ? guests.filter(({ status }) => status === filter) : guests
  return (
    <>
      <GameTitle title={waiting > 0 ? `${waiting}팀이 아직 안 왔어요` : '손님이 모두 왔어요'} game={game} />
      <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-[1.4fr_1fr]">
        <Panel title={`예약 ${guests.length}팀`}>
          <div className="relative -mx-5 -mt-1 mb-2 overflow-x-auto px-5 [scrollbar-width:none] lg:mx-0 lg:px-0">
            <Segmented<Filter>
              legend="손님의 상태"
              name="guest-filter"
              options={[
                { value: 'all', label: '전체' },
                ...filters.map((status) => ({ value: status, label: `${GUEST_STATUS[status]} ${countOf(status)}` })),
              ]}
              value={shown === guests ? 'all' : filter}
              onChange={setFilter}
            />
          </div>
          <ul>
            {shown.map((guest) => (
              <GuestRow key={guest.id} shopId={shopId} guest={guest} />
            ))}
          </ul>
        </Panel>
        <Panel title="입장 확인" className="max-lg:order-first lg:sticky lg:top-22">
          <Link to={`/owner/${shopId}/scan`} className={buttonClass('primary', 'mb-3 w-full')}>
            <CameraIcon className="size-5" />
            QR 읽기
          </Link>
          <CodeEntry shopId={shopId} />
        </Panel>
      </div>
    </>
  )
}

interface GuestProps {
  shopId: string
  guest: ReservationGuest
}

function GuestRow({ shopId, guest }: GuestProps) {
  const checkIn = useCheckIn(shopId)
  const [dialog, setDialog] = useState<'pay' | 'cancel'>()
  const isWaiting = guest.status === 'reserved'

  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2.5 border-rule py-3.5 not-first:border-t">
      <div>
        <p className="truncate font-semibold">{guestName(guest)}</p>
        <p className="text-[0.9375rem] text-muted">
          {guest.party_size}명, {guest.seat_size}인석, {guest.code}
          {isWaiting && `, ${formatTime(guest.arrive_by)}까지`}
        </p>
      </div>
      <GuestStatus status={guest.status} />
      <div className="col-span-2 flex items-center gap-2 empty:hidden">
        {guest.food_amount !== null && (
          <p className="text-[0.9375rem] text-muted">
            음식값 <strong className="text-ink">{formatWon(guest.food_amount)}</strong>
          </p>
        )}
        {guest.can_check_in && (
          <Button
            tone="small"
            disabled={checkIn.isPending}
            onClick={() => checkIn.mutate({ id: guest.id })}
            className="flex-1"
          >
            입장 확인
          </Button>
        )}
        {guest.can_pay && (
          <Button tone="small" onClick={() => setDialog('pay')} className="flex-1">
            {guest.food_amount === null ? '음식값 넣기' : '음식값 고치기'}
          </Button>
        )}
        {/* 입장해야 하는 때가 지나야 켜진다(R-RSV-09). */}
        {isWaiting && (
          <Button tone="small" disabled={!guest.can_cancel} onClick={() => setDialog('cancel')}>
            노쇼
          </Button>
        )}
      </div>
      <ErrorText error={checkIn.error} />
      {dialog === 'pay' && (
        <PayDialog
          shopId={shopId}
          guest={guest}
          onClose={() => setDialog(undefined)}
        />
      )}
      {dialog === 'cancel' && (
        <CancelDialog
          shopId={shopId}
          guest={guest}
          onClose={() => setDialog(undefined)}
        />
      )}
    </li>
  )
}

function PayDialog({ shopId, guest, onClose }: GuestProps & { onClose: () => void }) {
  const pay = usePay(shopId)
  const amountId = useId()
  const [amount, setAmount] = useState(guest.food_amount?.toString() ?? '')

  function submit(event: FormEvent) {
    event.preventDefault()
    pay.mutate({ id: guest.id, foodAmount: Number(amount) }, { onSuccess: onClose })
  }

  return (
    <Dialog title={`${guestName(guest)} 음식값`} onClose={onClose}>
      <form onSubmit={submit}>
        <label htmlFor={amountId} className="text-[0.9375rem] text-soft">
          {guest.party_size}명이 먹은 금액을 넣어 주세요.
        </label>
        <div className="mt-3 flex items-center gap-2">
          <input
            id={amountId}
            required
            inputMode="numeric"
            pattern="[0-9]*[1-9][0-9]*"
            title="숫자만 넣어 주세요"
            maxLength={8}
            autoComplete="off"
            value={amount}
            onChange={(event) => setAmount(event.target.value.replace(/\D/g, ''))}
            className="field flex-1 text-right text-2xl font-bold"
          />
          <span className="text-lg font-semibold">원</span>
        </div>
        <ErrorText error={pay.error} />
        <Button type="submit" disabled={pay.isPending} className="mt-5 w-full">
          결제 넣기
        </Button>
      </form>
    </Dialog>
  )
}

function CancelDialog({ shopId, guest, onClose }: GuestProps & { onClose: () => void }) {
  const cancel = useCancelGuest(shopId)
  return (
    <Dialog title="노쇼로 처리할까요?" onClose={onClose}>
      <p className="text-[0.9375rem] text-soft">
        {guestName(guest)}에게 노쇼 1번으로 남고, 되돌릴 수 없어요.
      </p>
      <ErrorText error={cancel.error} />
      <div className="mt-5 grid grid-cols-2 gap-2">
        <Button tone="sub" onClick={onClose}>
          더 기다리기
        </Button>
        <Button
          disabled={cancel.isPending}
          onClick={() => cancel.mutate(guest.id, { onSuccess: onClose })}
        >
          노쇼로 처리
        </Button>
      </div>
    </Dialog>
  )
}
