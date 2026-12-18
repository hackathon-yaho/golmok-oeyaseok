import { lazy, Suspense, useId, useState, type FormEvent } from 'react'
import { useParams } from 'react-router'
import {
  useCancelGuest,
  useCheckIn,
  usePay,
  useToday,
} from '../api/queries'
import type { ReservationGuest } from '../api/types'
import { Dialog } from '../components/Dialog'
import { CameraIcon } from '../components/icons'
import { Matchup } from '../components/Matchup'
import { Notice, Pending } from '../components/Notice'
import {
  Band,
  Button,
  ErrorText,
  PageTitle,
  Tag,
} from '../components/ui'
import { formatDateTime, formatTime, formatWon } from '../lib/format'

const QrReader = lazy(() => import('../components/QrReader'))

const STATUS: Record<ReservationGuest['status'], string> = {
  reserved: '예약됨',
  seated: '앉음',
  paid: '결제함',
  canceled: '취소함',
  no_show: '노쇼',
}

/** 손님은 번호표로 부른다. */
function guestName({ number }: ReservationGuest): string {
  return `${number}번 손님`
}

/** S-10 오늘 손님 */
export function OwnerTodayPage() {
  const { shopId = '' } = useParams()
  const today = useToday(shopId)
  if (!today.data) return <Pending {...today} />

  const { game, reservations: guests } = today.data
  if (!game) {
    return (
      <>
        <PageTitle>오늘 손님</PageTitle>
        <Notice>오늘은 경기가 없어요.</Notice>
      </>
    )
  }

  return (
    <>
      <PageTitle
        aside={
          <p>
            <Matchup game={game} />, {formatDateTime(game.start_at)}
          </p>
        }
      >
        오늘 손님
      </PageTitle>
      {guests.length === 0 ? (
        <Notice>오늘 예약이 없어요.</Notice>
      ) : (
        <ul>
          {guests.map((guest) => (
            <GuestRow key={guest.id} shopId={shopId} guest={guest} />
          ))}
        </ul>
      )}
      <Band />
      <CodeEntry shopId={shopId} />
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
          {guest.seat_size}인석, {guest.code}
          {isWaiting && guest.arrive_by && `, ${formatTime(guest.arrive_by)}까지`}
        </p>
      </div>
      <Tag isStrong={isWaiting}>{STATUS[guest.status]}</Tag>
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

/** 코드를 넣거나 QR을 읽어 확인한다. 카메라를 쓸 수 없어도 코드와 목록으로 된다. */
function CodeEntry({ shopId }: { shopId: string }) {
  const checkIn = useCheckIn(shopId)
  const codeId = useId()
  const [code, setCode] = useState('')
  const [camera, setCamera] = useState<'closed' | 'open' | 'failed'>('closed')

  function confirm(value: string) {
    checkIn.mutate({ code: value.trim() }, { onSuccess: () => setCode('') })
  }

  return (
    <section>
      <label htmlFor={codeId} className="text-[0.9375rem] font-semibold text-soft">
        예약 코드로 확인
      </label>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          confirm(code)
        }}
        className="mt-3 flex gap-2"
      >
        <input
          id={codeId}
          required
          autoComplete="off"
          autoCapitalize="characters"
          value={code}
          onChange={(event) => setCode(event.target.value)}
          className="field flex-1 text-xl font-bold tracking-[0.08em] uppercase"
        />
        <Button type="submit" tone="sub" disabled={checkIn.isPending} className="shrink-0">
          확인
        </Button>
      </form>
      {camera !== 'open' && (
        <Button onClick={() => setCamera('open')} className="mt-2 w-full">
          <CameraIcon className="size-5" />
          QR 읽기
        </Button>
      )}
      {camera === 'open' && (
        <div className="mt-3">
          <div className="overflow-hidden rounded-xl">
            <Suspense fallback={<Notice>카메라를 여는 중</Notice>}>
              <QrReader
                onRead={(value) => {
                  setCamera('closed')
                  confirm(value)
                }}
                onError={() => setCamera('failed')}
              />
            </Suspense>
          </div>
          <Button tone="sub" onClick={() => setCamera('closed')} className="mt-2 w-full">
            카메라 닫기
          </Button>
        </div>
      )}
      {camera === 'failed' && (
        <p role="alert" className="mt-2.5 text-[0.9375rem] text-soft">
          카메라를 쓸 수 없어요. 코드를 넣거나 목록에서 확인해 주세요.
        </p>
      )}
      {checkIn.data && (
        <p role="status" className="mt-2.5 font-semibold">
          {guestName(checkIn.data)}을 확인했어요.
        </p>
      )}
      <ErrorText error={checkIn.error} />
    </section>
  )
}
