import { useState } from 'react'
import { useAssign, useCongestion, useReservations, useWalkIn } from '../api/queries'
import type { Assignment, WalkIn } from '../api/types'
import { PinIcon } from '../components/icons'
import { Matchup } from '../components/Matchup'
import { Pending } from '../components/Notice'
import { PenaltyNotice } from '../components/PenaltyNotice'
import { Button, Choice, ErrorText, PageTitle, Panel, SectionTitle, Tag } from '../components/ui'
import { formatTime, peopleOptions } from '../lib/format'

const CLOSED: Record<Exclude<WalkIn['status'], 'open'>, { title: string; detail: string }> = {
  before: {
    title: '경기가 시작하면 열립니다',
    detail: '경기 중에 빈자리가 있는 가게를 바로 잡아 드립니다.',
  },
  after: { title: '오늘은 끝났습니다', detail: '경기가 끝나면 자리를 더 받지 않습니다.' },
  paused: {
    title: '지금은 잠시 멈췄습니다',
    detail: '잠실새내역이 붐벼 새 자리를 받지 않습니다.',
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
      <PageTitle
        aside={
          game && (
            <p className="text-muted">
              <Matchup game={game} /> {formatTime(game.start_at)}
            </p>
          )
        }
      >
        바로 앉을 자리
      </PageTitle>
      <PenaltyNotice onlySuspension />
      <div className="grid grid-cols-1 gap-5">
        {assignments.toReversed().map((assignment) => (
          <AssignedShop key={assignment.id} assignment={assignment} />
        ))}
        {status !== 'open' && (
          <Panel className="p-4 md:p-6">
            <p className="font-sign text-2xl">{CLOSED[status].title}</p>
            <p className="mt-1 text-muted">{CLOSED[status].detail}</p>
          </Panel>
        )}
        {status === 'open' && game && !mine?.penalty.suspended_until && (
          <AssignForm gameId={game.id} range={walkIn.data.party_size} />
        )}
        <GameDayCongestion />
      </div>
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
          window.scrollTo(0, 0)
        },
      },
    )
  }

  return (
    <Panel className="p-4 md:p-6">
      <Choice
        legend="몇 명이 앉을까요?"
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
      <p className="mt-3 text-[0.9375rem] text-muted">
        빈자리가 넉넉한 가게 한 곳을 골라 드립니다.
      </p>
    </Panel>
  )
}

function AssignedShop({ assignment }: { assignment: Assignment }) {
  const isWaiting = assignment.status === 'assigned'
  const faint = isWaiting ? 'text-white/85' : 'text-muted'
  return (
    <article
      className={`rounded-xl p-4 md:p-7 ${isWaiting ? 'bg-fence text-white' : 'border border-rule bg-white'}`}
    >
      <div className="flex items-center justify-between gap-3">
        <p className={faint}>{assignment.party_size}명 자리</p>
        <Tag tone={isWaiting ? 'line' : assignment.status === 'released' ? 'plain' : 'good'}>
          {STATUS[assignment.status]}
        </Tag>
      </div>
      <h2 className="mt-2 font-sign text-[2rem] leading-tight md:text-[2.75rem]">{assignment.shop.name}</h2>
      <p className={`mt-1 flex items-center gap-1 ${faint}`}>
        <PinIcon className="size-4 shrink-0" />
        {assignment.shop.address}
      </p>
      {isWaiting && (
        <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-3 border-t-3 border-line pt-3">
          <div>
            <dt className="text-sm text-white/75">가게에 보여 줄 코드</dt>
            <dd className="font-sign text-3xl tracking-wide text-line md:text-4xl">{assignment.code}</dd>
          </div>
          <div>
            <dt className="text-sm text-white/75">자리를 잡아 두는 시각</dt>
            <dd className="font-sign text-3xl md:text-4xl">{formatTime(assignment.hold_until)}까지</dd>
          </div>
        </dl>
      )}
    </article>
  )
}

/** 경기 날의 혼잡만 보인다. 오늘의 실시간 값은 시연 띠에 있다. */
function GameDayCongestion() {
  const { data } = useCongestion()
  if (!data?.game_day.length) return null
  return (
    <Panel className="p-4 md:p-5">
      <SectionTitle>주변 혼잡</SectionTitle>
      <dl className="mt-2">
        {data.game_day.map(({ place, level }) => (
          <div
            key={place}
            className="flex items-center justify-between gap-3 border-rule py-3 not-first:border-t last:pb-0"
          >
            <dt>{place}</dt>
            <dd className="text-lg font-bold">{level}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  )
}
