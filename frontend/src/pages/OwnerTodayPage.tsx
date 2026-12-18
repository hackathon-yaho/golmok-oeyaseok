import { lazy, Suspense, useId, useState, type FormEvent } from 'react'
import { useParams } from 'react-router'
import {
  useCancelGuest,
  useCheckIn,
  usePay,
  useSetVacancy,
  useToday,
  type GuestKind,
} from '../api/queries'
import type { AssignmentGuest, ReservationGuest, Today } from '../api/types'
import { Dialog } from '../components/Dialog'
import { CameraIcon } from '../components/icons'
import { Matchup } from '../components/Matchup'
import { Notice, Pending } from '../components/Notice'
import {
  Button,
  Choice,
  ErrorText,
  PageTitle,
  Panel,
  SectionTitle,
  Stepper,
  Tag,
} from '../components/ui'
import { formatDateTime, formatWon } from '../lib/format'

const QrReader = lazy(() => import('../components/QrReader'))

type AnyGuest = ReservationGuest | AssignmentGuest

const STATUS: Record<AnyGuest['status'], { label: string; tone: 'plain' | 'good' | 'line' }> = {
  reserved: { label: '예약됨', tone: 'line' },
  assigned: { label: '오는 중', tone: 'line' },
  seated: { label: '앉음', tone: 'good' },
  paid: { label: '결제함', tone: 'good' },
  canceled: { label: '취소함', tone: 'plain' },
  no_show: { label: '오지 않음', tone: 'plain' },
  released: { label: '자리 풀림', tone: 'plain' },
}

function guestName(guest: AnyGuest): string {
  return 'nickname' in guest ? `${guest.nickname} 님` : guest.code
}

/** S-10 오늘 손님 */
export function OwnerTodayPage() {
  const { shopId = '' } = useParams()
  const today = useToday(shopId)
  const [kind, setKind] = useState<GuestKind>('reservations')
  if (!today.data) return <Pending {...today} />

  const { game, reservations, assignments } = today.data
  if (!game) {
    return (
      <>
        <PageTitle>오늘 손님</PageTitle>
        <Notice>오늘은 경기가 없습니다.</Notice>
      </>
    )
  }

  const guests: AnyGuest[] = kind === 'reservations' ? reservations : assignments
  return (
    <>
      <PageTitle
        aside={
          <p className="text-muted">
            {formatDateTime(game.start_at)} <Matchup game={game} />
          </p>
        }
      >
        오늘 손님
      </PageTitle>
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div>
          <Choice
            legend="손님 목록"
            name="guest-kind"
            options={[
              { value: 'reservations', label: `예약 손님 ${reservations.length}` },
              { value: 'assignments', label: `바로 온 손님 ${assignments.length}` },
            ]}
            value={kind}
            onChange={setKind}
          />
          <Panel className="mt-3">
            {guests.length === 0 ? (
              <Notice>
                {kind === 'reservations' ? '오늘 예약이 없습니다.' : '아직 바로 온 손님이 없습니다.'}
              </Notice>
            ) : (
              <ul>
                {guests.map((guest) => (
                  <GuestRow key={guest.id} shopId={shopId} kind={kind} guest={guest} />
                ))}
              </ul>
            )}
          </Panel>
        </div>
        <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-2 xl:grid-cols-1">
          <CodeEntry key={kind} shopId={shopId} kind={kind} />
          <Vacancy shopId={shopId} gameId={game.id} today={today.data} />
        </div>
      </div>
    </>
  )
}

interface GuestProps<G extends AnyGuest = AnyGuest> {
  shopId: string
  kind: GuestKind
  guest: G
}

function GuestRow({ shopId, kind, guest }: GuestProps) {
  const checkIn = useCheckIn(shopId, kind)
  const [dialog, setDialog] = useState<'pay' | 'cancel'>()
  const { label, tone } = STATUS[guest.status]

  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 border-rule px-4 py-3 not-first:border-t sm:px-5 md:grid-cols-[minmax(0,1fr)_auto_16rem] md:py-3">
      <div>
        <p className="truncate text-[1.0625rem] font-bold">{guestName(guest)}</p>
        <p className="text-sm text-muted">
          {guest.party_size}명{'nickname' in guest && `, ${guest.seat_size}인석, ${guest.code}`}
        </p>
      </div>
      <Tag tone={tone}>{label}</Tag>
      <div className="col-span-2 flex items-center gap-2 empty:hidden md:col-span-1 md:justify-end md:empty:flex">
        {guest.food_amount !== null && (
          <p>
            <span className="text-muted">결제액</span> <strong>{formatWon(guest.food_amount)}</strong>
          </p>
        )}
        {guest.can_check_in && (
          <Button
            disabled={checkIn.isPending}
            onClick={() => checkIn.mutate({ id: guest.id })}
            className="flex-1 md:flex-none"
          >
            {kind === 'reservations' ? '입장 확인' : '도착 확인'}
          </Button>
        )}
        {guest.can_pay && (
          <Button onClick={() => setDialog('pay')} className="flex-1 md:flex-none">
            음식값 넣기
          </Button>
        )}
        {guest.can_cancel && (
          <Button tone="outline" onClick={() => setDialog('cancel')}>
            오지 않음
          </Button>
        )}
      </div>
      <ErrorText error={checkIn.error} />
      {dialog === 'pay' && (
        <PayDialog
          shopId={shopId}
          kind={kind}
          guest={guest}
          onClose={() => setDialog(undefined)}
        />
      )}
      {dialog === 'cancel' && (
        <CancelDialog
          shopId={shopId}
          kind={kind}
          guest={guest}
          onClose={() => setDialog(undefined)}
        />
      )}
    </li>
  )
}

function PayDialog({ shopId, kind, guest, onClose }: GuestProps & { onClose: () => void }) {
  const pay = usePay(shopId, kind)
  const amountId = useId()
  const [amount, setAmount] = useState('')

  function submit(event: FormEvent) {
    event.preventDefault()
    pay.mutate({ id: guest.id, foodAmount: Number(amount) }, { onSuccess: onClose })
  }

  return (
    <Dialog title={`${guestName(guest)} 음식값`} onClose={onClose}>
      <form onSubmit={submit}>
        <label htmlFor={amountId} className="text-muted">
          {guest.party_size}명이 먹은 금액을 넣어 주세요.
        </label>
        <div className="mt-2 flex items-center gap-2">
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
            className="min-h-14 w-full min-w-0 flex-1 rounded-lg border border-rule px-4 text-right text-2xl font-bold tabular-nums"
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

function CancelDialog({ shopId, kind, guest, onClose }: GuestProps & { onClose: () => void }) {
  const cancel = useCancelGuest(shopId, kind)
  return (
    <Dialog title="오지 않은 손님인가요?" onClose={onClose}>
      <p className="text-muted">
        {guestName(guest)} {guest.party_size}명의 자리를 비웁니다. 비운 자리는 빈자리에 더해져 다른
        손님이 앉을 수 있습니다.
      </p>
      <ErrorText error={cancel.error} />
      <div className="mt-5 grid grid-cols-2 gap-2">
        <Button tone="outline" onClick={onClose}>
          더 기다리기
        </Button>
        <Button
          tone="danger"
          disabled={cancel.isPending}
          onClick={() => cancel.mutate(guest.id, { onSuccess: onClose })}
        >
          자리 비우기
        </Button>
      </div>
    </Dialog>
  )
}

/** 코드를 넣거나 QR을 읽어 확인한다. 카메라를 쓸 수 없어도 코드와 목록으로 된다. */
function CodeEntry({ shopId, kind }: { shopId: string; kind: GuestKind }) {
  const checkIn = useCheckIn(shopId, kind)
  const codeId = useId()
  const [code, setCode] = useState('')
  const [camera, setCamera] = useState<'closed' | 'open' | 'failed'>('closed')
  const isReservation = kind === 'reservations'

  function confirm(value: string) {
    checkIn.mutate({ code: value.trim() }, { onSuccess: () => setCode('') })
  }

  return (
    <Panel className="p-4 md:p-5">
      <label htmlFor={codeId} className="text-lg font-bold">
        {isReservation ? '예약 코드로 확인' : '배정 코드로 확인'}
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
          className="min-h-12 w-full min-w-0 flex-1 rounded-lg border border-rule px-4 text-lg font-bold uppercase"
        />
        <Button type="submit" tone="outline" disabled={checkIn.isPending}>
          확인
        </Button>
      </form>
      {isReservation && camera !== 'open' && (
        <Button tone="outline" onClick={() => setCamera('open')} className="mt-2 w-full">
          <CameraIcon className="size-5" />
          QR 읽기
        </Button>
      )}
      {camera === 'open' && (
        <div className="mt-3">
          <div className="overflow-hidden rounded-lg">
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
          <Button tone="outline" onClick={() => setCamera('closed')} className="mt-2 w-full">
            카메라 닫기
          </Button>
        </div>
      )}
      {camera === 'failed' && (
        <p role="alert" className="mt-2 text-sm text-muted">
          카메라를 쓸 수 없습니다. 코드를 넣거나 목록에서 확인해 주세요.
        </p>
      )}
      {checkIn.data && (
        <p role="status" className="mt-2 text-sm font-medium text-grass-dark">
          {guestName(checkIn.data)} {checkIn.data.party_size}명을 확인했습니다.
        </p>
      )}
      <ErrorText error={checkIn.error} />
    </Panel>
  )
}

interface VacancyProps {
  shopId: string
  gameId: string
  today: Today
}

function Vacancy({ shopId, gameId, today }: VacancyProps) {
  const save = useSetVacancy(shopId, gameId)
  const [draft, setDraft] = useState<number>()
  const value = draft ?? today.vacancy ?? 0
  const isChanged = draft !== undefined && draft !== today.vacancy

  return (
    <Panel className="p-4 md:p-5">
      <SectionTitle>지금 빈자리</SectionTitle>
      <p className="mt-1 text-[0.9375rem] text-muted">
        예약된 자리를 빼고 더 앉을 수 있는 인원입니다.
      </p>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <Stepper
          label="빈자리"
          unit="명"
          value={value}
          disabled={!today.can_set_vacancy}
          onChange={setDraft}
        />
        <Button
          tone={isChanged ? 'primary' : 'outline'}
          disabled={!isChanged || save.isPending}
          onClick={() => save.mutate(value, { onSuccess: () => setDraft(undefined) })}
        >
          {save.isSuccess && !isChanged ? '저장됨' : '저장'}
        </Button>
      </div>
      <ErrorText error={save.error} />
    </Panel>
  )
}
