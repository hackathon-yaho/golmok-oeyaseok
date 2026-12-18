import { useState } from 'react'
import { Link } from 'react-router'
import { useCongestion, useMoveScene, useResetDemo } from '../api/queries'
import type { Demo } from '../api/types'
import { formatDateTime } from '../lib/format'
import { SCENES } from '../lib/scenes'
import { useTour } from '../lib/tour'
import { Dialog } from './Dialog'
import { Matchup } from './Matchup'
import { Button, ErrorText } from './ui'

/** 모든 화면에 붙는 시연 띠. 장면을 옮기면 시계가 그 시각으로 바뀐다. */
export function DemoBar({ demo }: { demo: Demo }) {
  const moveScene = useMoveScene()
  const tour = useTour()
  const [isResetting, setIsResetting] = useState(false)
  const isBusy = moveScene.isPending || tour.isMoving

  return (
    // 맨 윗줄(h-7)은 내리면 화면 밖으로 나간다. 폰에서 자리를 덜 차지하게 한다.
    <header className="on-fence sticky -top-7 z-20 bg-fence-deep text-white">
      <div className="mx-auto max-w-6xl px-4 pb-2 md:px-6">
        <div className="flex h-7 items-center justify-between gap-3 text-[0.8125rem]">
          <Link to="/" className="shrink-0 font-sign text-base">
            골목 외야석
          </Link>
          <LiveCongestion />
        </div>
        <div className="md:flex md:items-center md:gap-6">
          <div className="flex min-h-11 flex-1 items-center gap-3">
            <p className="min-w-0 flex-1 leading-tight sm:flex sm:items-baseline sm:gap-3">
              <time dateTime={demo.now} className="block text-[1.0625rem] font-bold">
                {formatDateTime(demo.now)}
              </time>
              <Matchup game={demo.replay_game} className="text-sm text-white/75" />
            </p>
            <Link
              to="/"
              className="flex min-h-11 shrink-0 items-center text-sm text-white/85 underline underline-offset-4 hover:text-white"
            >
              역할 바꾸기
            </Link>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => setIsResetting(true)}
              className="min-h-11 shrink-0 text-sm text-white/85 underline underline-offset-4 hover:text-white disabled:opacity-50"
            >
              초기화
            </button>
          </div>
          <div
            role="group"
            aria-label="장면"
            className="grid grid-cols-5 divide-x divide-white/15 overflow-hidden rounded-md border border-white/15 bg-fence md:w-[30rem]"
          >
            {SCENES.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                aria-pressed={demo.scene === id}
                disabled={isBusy}
                onClick={() => moveScene.mutate(id)}
                className="min-h-10 text-sm whitespace-nowrap text-white/85 transition-colors hover:text-white focus-visible:-outline-offset-3 aria-pressed:bg-line aria-pressed:font-bold aria-pressed:text-ink"
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        {moveScene.error && (
          <p role="alert" className="mt-1 text-sm">
            {moveScene.error.message}
          </p>
        )}
      </div>
      {isResetting && <ResetDialog onClose={() => setIsResetting(false)} />}
    </header>
  )
}

/** 실시간 도시데이터의 현재 값. 받지 못하면 이 칸만 비운다. */
function LiveCongestion() {
  const { data } = useCongestion()
  if (!data?.live.length) return null
  return (
    <p className="truncate text-white/75">
      <span className="sr-only">지금 혼잡 </span>
      {data.live.map(({ place, level }, i) => (
        <span key={place}>
          {i > 0 && <span className="mx-1.5 text-white/35">|</span>}
          {place} <strong className="font-semibold text-white">{level}</strong>
        </span>
      ))}
    </p>
  )
}

function ResetDialog({ onClose }: { onClose: () => void }) {
  const reset = useResetDemo()
  const tour = useTour()

  return (
    <Dialog title="처음으로 되돌릴까요?" onClose={onClose}>
      <p className="text-muted">
        지금까지 만든 예약과 기록, 넣은 메일 주소를 지우고 일주일 전으로 돌아갑니다.
      </p>
      <ErrorText error={reset.error} />
      <div className="mt-5 grid grid-cols-2 gap-2">
        <Button tone="outline" onClick={onClose}>
          그대로 두기
        </Button>
        <Button
          disabled={reset.isPending}
          onClick={() =>
            reset.mutate(undefined, {
              onSuccess: () => {
                tour.stop()
                onClose()
              },
            })
          }
        >
          되돌리기
        </Button>
      </div>
    </Dialog>
  )
}
