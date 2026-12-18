import { Fragment, useState } from 'react'
import { useAssign, useCongestion, useReservations, useWalkIn } from '../api/queries'
import type { Assignment, WalkIn } from '../api/types'
import { Pending } from '../components/Notice'
import { PenaltyNotice } from '../components/PenaltyNotice'
import { Band, Button, Choice, Empty, ErrorText, SectionTitle, Stat, Tag } from '../components/ui'
import { formatTime, peopleOptions } from '../lib/format'
import { scrollToTop } from '../lib/scroll'

const CLOSED: Record<Exclude<WalkIn['status'], 'open'>, { title: string; detail: string }> = {
  before: {
    title: '경기가 시작하면 찾을 수 있어요',
    detail: '경기 중에 빈자리가 있는 가게 한 곳을 바로 잡아 드려요.',
  },
  after: { title: '오늘은 끝났어요', detail: '경기가 끝나면 자리를 더 받지 않아요.' },
  paused: {
    title: '역이 붐벼서 잠시 멈췄어요',
    detail: '잠실새내역이 한산해지면 다시 찾을 수 있어요.',
  },
}

const STATUS: Record<Assignment['status'], string> = {
  assigned: '자리 잡아 둠',
  seated: '도착함',
  paid: '결제함',
  released: '자리 풀림',
}

/** S-06 바로 앉을 자리 */
export function WalkInPage() {
  const walkIn = useWalkIn()
  const { data: mine } = useReservations()
  if (!walkIn.data) return <Pending {...walkIn} />

  const { game, status, assignments } = walkIn.data
  return (
    <>
      <PenaltyNotice onlySuspension />
      {assignments.toReversed().map((assignment) => (
        <Fragment key={assignment.id}>
          <AssignedShop assignment={assignment} />
          <Band />
        </Fragment>
      ))}
      {status !== 'open' && <Empty title={CLOSED[status].title}>{CLOSED[status].detail}</Empty>}
      {status === 'open' && game && !mine?.penalty.suspended_until && (
        <AssignForm gameId={game.id} range={walkIn.data.party_size} />
      )}
      <GameDayCongestion />
    </>
  )
}

function AssignForm({ gameId, range }: { gameId: string; range: WalkIn['party_size'] }) {
  const assign = useAssign()
  const [partySize, setPartySize] = useState<number>()

  function submit() {
    if (partySize === undefined) return
    assign.mutate(
      { game_id: gameId, party_size: partySize },
      {
        onSuccess: () => {
          setPartySize(undefined)
          scrollToTop()
        },
      },
    )
  }

  return (
    <section>
      <Choice
        legend="지금 몇 명이에요?"
        name="walk-in-size"
        options={peopleOptions(range)}
        value={partySize}
        onChange={setPartySize}
      />
      <Button
        disabled={partySize === undefined || assign.isPending}
        onClick={submit}
        className="mt-4 w-full"
      >
        가게 한 곳 받기
      </Button>
      <ErrorText error={assign.error} />
      <p className="mt-3 text-[0.9375rem] text-muted">빈자리가 넉넉한 가게 한 곳을 골라 드려요.</p>
    </section>
  )
}

function AssignedShop({ assignment }: { assignment: Assignment }) {
  const isWaiting = assignment.status === 'assigned'
  return (
    <article>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-xl leading-snug font-bold">{assignment.shop.name}</h2>
        <Tag isStrong={isWaiting}>{STATUS[assignment.status]}</Tag>
      </div>
      <p className="mt-0.5 text-soft">{assignment.shop.address}</p>
      {isWaiting && (
        <div className="mt-5">
          <p className="text-[4rem] leading-none font-bold tracking-[0.02em]">{assignment.code}</p>
          <p className="mt-2 text-[0.9375rem] text-soft">가게에 보여 줄 코드</p>
        </div>
      )}
      <dl className="mt-4">
        <Stat label="인원">{assignment.party_size}명</Stat>
        {isWaiting && <Stat label="잡아 둔 시간">{formatTime(assignment.hold_until)}까지</Stat>}
      </dl>
    </article>
  )
}

/** 경기 날의 혼잡만 보인다. 오늘의 실시간 값은 시연 띠에 있다. */
function GameDayCongestion() {
  const { data } = useCongestion()
  if (!data?.game_day.length) return null
  return (
    <>
      <Band />
      <SectionTitle>주변 혼잡</SectionTitle>
      <dl className="mt-2">
        {data.game_day.map(({ place, level }) => (
          <Stat key={place} label={place}>
            {level}
          </Stat>
        ))}
      </dl>
    </>
  )
}
