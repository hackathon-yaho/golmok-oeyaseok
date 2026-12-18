import { useState } from 'react'
import { useCongestion, useDemo, useMoveScene } from '../api/queries'
import { formatDateTime } from '../lib/format'
import { SCENES } from '../lib/scenes'
import { useTour } from '../lib/tour'
import { Dialog } from './Dialog'
import { ClockIcon } from './icons'
import { Matchup } from './Matchup'
import { ResetDialog } from './ResetDialog'
import { ErrorText } from './ui'

/**
 * S-02 시연 띠. 장면을 옮기면 시계가 그 시각으로 바뀐다.
 * PC에서는 화면 옆의 빈 자리에 늘 펼쳐 두고, 폰에서는 위쪽 단추(ClockButton)로 연다.
 * 글자색은 놓인 바탕을 따른다.
 */
export function DemoPanel({ onMoved }: { onMoved?: () => void }) {
  const { data: demo } = useDemo()
  const moveScene = useMoveScene()
  const tour = useTour()
  const [isResetting, setIsResetting] = useState(false)
  if (!demo) return null
  const isBusy = moveScene.isPending || tour.isMoving

  return (
    <section aria-label="시연 시계">
      <time dateTime={demo.now} className="block text-lg font-bold">
        {formatDateTime(demo.now)}
      </time>
      <Matchup game={demo.replay_game} className="opacity-75" />
      <div role="group" aria-label="장면" className="mt-3 grid gap-1">
        {SCENES.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={demo.scene === id}
            disabled={isBusy}
            onClick={() => moveScene.mutate(id, { onSuccess: onMoved })}
            className="min-h-11 rounded-lg px-3.5 text-left font-medium transition-colors hover:bg-current/8 aria-pressed:bg-line aria-pressed:font-bold aria-pressed:text-ink"
          >
            {label}
          </button>
        ))}
      </div>
      <ErrorText error={moveScene.error} />
      <LiveCongestion />
      <button
        type="button"
        disabled={isBusy}
        onClick={() => setIsResetting(true)}
        className="mt-2 min-h-11 text-sm underline underline-offset-4 opacity-75 hover:opacity-100"
      >
        초기화
      </button>
      {isResetting && (
        <ResetDialog
          title="처음으로 되돌릴까요?"
          keepLabel="그대로 두기"
          onKeep={() => setIsResetting(false)}
          onReset={() => {
            tour.stop()
            setIsResetting(false)
            onMoved?.()
          }}
          onClose={() => setIsResetting(false)}
        />
      )}
    </section>
  )
}

/** 실시간 도시데이터의 현재 값. 받지 못하면 이 칸만 비운다. */
function LiveCongestion() {
  const { data } = useCongestion()
  if (!data?.live.length) return null
  return (
    <dl className="mt-4 border-t border-current/15 pt-3 text-sm">
      <dt className="sr-only">지금 혼잡</dt>
      {data.live.map(({ place, level }) => (
        <dd key={place} className="flex justify-between gap-3 py-0.5">
          <span className="opacity-75">{place}</span>
          <strong>{level}</strong>
        </dd>
      ))}
    </dl>
  )
}

/** 폰에서 시연 시계를 여는 단추. 지금 장면만 작게 보인다. */
export function ClockButton() {
  const { data: demo } = useDemo()
  const [isOpen, setIsOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        aria-label="시간 옮기기"
        onClick={() => setIsOpen(true)}
        className="flex min-h-10 shrink-0 items-center gap-1.5 rounded-full bg-chalk px-3.5 text-sm font-semibold lg:hidden"
      >
        <ClockIcon className="size-4" />
        {SCENES.find(({ id }) => id === demo?.scene)?.label}
      </button>
      {isOpen && (
        <Dialog title="시간 옮기기" onClose={() => setIsOpen(false)}>
          <DemoPanel onMoved={() => setIsOpen(false)} />
        </Dialog>
      )}
    </>
  )
}
