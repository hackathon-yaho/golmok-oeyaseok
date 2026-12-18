import { useState } from 'react'
import type { GameRef, ShopBoard, Side } from '../api/types'
import { readTeam, saveTeam } from '../lib/fan'
import { formatDateTime } from '../lib/format'
import { readPlan, savePlan, type Plan } from '../lib/selected'
import { Dialog } from './Dialog'
import { Place, TeamLogo } from './Matchup'
import { Button, Choice } from './ui'

const SIDES: Side[] = ['home', 'away']

/** 예약 탭에 처음 들어왔을 때와 경기를 바꿨을 때 뜨는 창. 인원과 응원팀을 정하면 그 팀의 가게부터 보인다. */
export function PlanDialog({ board, onClose }: { board: ShopBoard; onClose: () => void }) {
  const { game, party_size: range, arrive_by: arriveBy } = board
  const [party, setParty] = useState(() => readPlan()?.party ?? range.min)
  const [side, setSide] = useState(() => SIDES.find((value) => game[value] === readTeam()))

  return (
    <Dialog title="누구를 응원하러 가세요?" onClose={onClose}>
      <p className="-mt-1 text-[0.9375rem] text-muted">{formatDateTime(game.start_at)} 경기</p>
      <Choice
        legend="응원하는 팀"
        name="plan-side"
        options={SIDES.map((value) => ({
          value,
          label: (
            <span className="grid justify-items-center gap-1.5 py-3.5">
              <TeamLogo team={game[value]} className="size-16" />
              <span className="flex items-center gap-1.5">
                {game[value]} <Place side={value} />
              </span>
            </span>
          ),
        }))}
        value={side}
        onChange={setSide}
        className="mt-4"
      />
      <Choice
        legend="인원"
        name="plan-party"
        options={Array.from({ length: range.max - range.min + 1 }, (_, i) => ({
          value: range.min + i,
          label: `${range.min + i}명`,
        }))}
        value={party}
        onChange={setParty}
        className="mt-5"
      />
      <p className="mt-2 text-center text-sm text-muted">{range.max}명이 넘으면 가게로 전화해 주세요.</p>
      {arriveBy && (
        <p className="mt-4 rounded-xl bg-accent-soft px-4 py-3 text-center text-[0.9375rem] text-soft">
          <strong className="block text-lg text-accent-deep">{formatDateTime(arriveBy)}까지 와 주세요</strong>
          늦으면 가게에서 노쇼로 처리할 수 있어요.
        </p>
      )}
      <Button
        disabled={!side}
        onClick={() => {
          if (!side) return
          saveTeam(game[side])
          savePlan({ gameId: game.id, party, side })
          onClose()
        }}
        className="mt-4 w-full"
      >
        {side ? `${game[side]} 가게 보기` : '응원하는 팀을 골라 주세요'}
      </Button>
    </Dialog>
  )
}

interface PlanBarProps {
  game: GameRef
  plan: Plan | undefined
  onEdit: () => void
}

/** 예약 탭 맨 위. 지금 정한 인원과 응원팀을 보이고, 누르면 다시 정한다. */
export function PlanBar({ game, plan, onEdit }: PlanBarProps) {
  return (
    <button
      type="button"
      onClick={onEdit}
      className="-mx-4 -mt-2 mb-2 flex min-h-15 items-center gap-3 border-b border-rule bg-white px-5 py-2 text-left hover:bg-side"
    >
      {plan && <TeamLogo team={game[plan.side]} className="size-10" />}
      <span className="min-w-0 flex-1 truncate text-lg font-bold">
        {plan ? `${game[plan.side]} 응원, ${plan.party}명` : '인원과 응원팀을 정해 주세요'}
      </span>
      <span className="shrink-0 rounded-full bg-accent px-3.5 py-1.5 text-[0.9375rem] font-semibold text-white">
        {plan ? '바꾸기' : '정하기'}
      </span>
    </button>
  )
}
