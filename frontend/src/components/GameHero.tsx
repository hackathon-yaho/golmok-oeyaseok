import { useDemo } from '../api/queries'
import type { Side, TalkRoom } from '../api/types'
import { formatDate, formatTime, formatUntil } from '../lib/format'
import { useReveal } from '../lib/replay'
import { Place, TeamLogo } from './Matchup'

/**
 * 첫 화면 맨 위. 사진 위에 지금 경기 하나만 크게 보인다. 폰에서는 야구장이고,
 * PC에서는 폰 틀 뒤에 같은 야구장이 있어 파울라인 위의 공 사진을 쓴다. 공이 보이도록 아래를 비운다.
 */
export function GameHero({ room }: { room: TalkRoom | undefined }) {
  return (
    <section className="relative isolate flex min-h-72 flex-col justify-end bg-[#0b1714] bg-cover bg-bottom px-6 pt-16 pb-14 text-white max-md:bg-[url(/hero-stadium.webp)] md:min-h-88 md:bg-[url(/hero-ball.webp)] md:pb-31">
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-linear-to-b from-black/45 via-black/25 to-black/45 md:hidden"
      />
      {room && <Match room={room} />}
    </section>
  )
}

function Match({ room }: { room: TalkRoom }) {
  const { data: demo } = useDemo()
  const { label, score } = useReveal(room)
  const { game, status } = room

  return (
    <>
      <p className="flex items-center justify-center gap-2 text-[0.9375rem] font-semibold">
        {status === 'playing' && (
          <span className="size-2 rounded-full bg-[#ff6b5e] motion-safe:animate-pulse" />
        )}
        {status === 'playing'
          ? `지금 경기 중${label ? `, ${label}` : ''}`
          : status === 'after'
            ? '경기 끝'
            : demo && `경기까지 ${formatUntil(game.start_at, demo.now)}`}
      </p>
      <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center text-center">
        <Team name={game.home} side="home" />
        {score ? (
          <p className="px-1 text-5xl font-bold">
            {score.home}
            <span className="mx-2 text-3xl text-white/70">:</span>
            {score.away}
          </p>
        ) : (
          <p className="px-1">
            <span className="block text-4xl leading-tight font-bold">{formatTime(game.start_at)}</span>
            <span className="block text-[0.9375rem] text-white/85">{formatDate(game.start_at)}</span>
          </p>
        )}
        <Team name={game.away} side="away" />
      </div>
    </>
  )
}

function Team({ name, side }: { name: string; side: Side }) {
  return (
    <div className="grid justify-items-center gap-2 text-lg font-bold">
      <TeamLogo team={name} className="size-[4.5rem]" />
      <span className="flex items-center gap-1.5">
        {name} <Place side={side} className="bg-white/20 text-white" />
      </span>
    </div>
  )
}
