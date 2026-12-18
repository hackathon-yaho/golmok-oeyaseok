import { useState } from 'react'
import { randomName, randomTeam, readFan, readTeam, saveFan } from '../lib/fan'
import { Dialog } from './Dialog'
import { TeamLogo } from './Matchup'
import { Button, Choice } from './ui'

interface Props {
  game: { home: string; away: string }
  onClose: () => void
}

/** 오픈톡 참가. 별명은 뽑아 주고 응원팀만 고른다. 이 브라우저에만 한 달 동안 둔다. */
export function JoinDialog({ game, onClose }: Props) {
  const teams = [game.home, game.away]
  const [saved] = useState(readFan)
  const [name, setName] = useState(() => saved?.name ?? randomName())
  // 예약할 때 고른 팀이 있으면 그 팀에서 시작한다.
  const [team, setTeam] = useState(
    () => [saved?.team, readTeam()].find((value) => value && teams.includes(value)) ?? randomTeam(teams),
  )

  return (
    <Dialog title={saved ? '내 별명' : '오픈톡 참가하기'} onClose={onClose}>
      <div className="flex items-center gap-3 rounded-xl bg-chalk p-3.5">
        <TeamLogo team={team} className="size-11" />
        <strong aria-live="polite" className="min-w-0 flex-1 truncate text-lg">
          {name}
        </strong>
        <Button tone="small" onClick={() => setName(randomName())}>
          다시 뽑기
        </Button>
      </div>
      <Choice
        legend="응원하는 팀"
        name="talk-team"
        options={teams.map((value) => ({ value, label: value }))}
        value={team}
        onChange={setTeam}
        className="mt-5"
      />
      <Button
        onClick={() => {
          saveFan({ name, team })
          onClose()
        }}
        className="mt-5 w-full"
      >
        {saved ? '바꾸기' : '참가하기'}
      </Button>
    </Dialog>
  )
}
