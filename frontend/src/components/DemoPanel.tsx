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
export function DemoPanel({ title, onMoved }: { title?: string; onMoved?: () => void }) {
  const { data: demo } = useDemo()
  const moveScene = useMoveScene()
  const tour = useTour()
  const [isResetting, setIsResetting] = useState(false)
  if (!demo) return null
  const isBusy = moveScene.isPending || tour.isMoving

  return (
    <section aria-label="시연 시계">
      {title && <h2 className="text-lg font-bold">{title}</h2>}
      <p className="text-sm opacity-75">경기 앞뒤로 시간을 옮겨 볼 수 있습니다.</p>
      <div role="group" aria-label="장면" className="mt-3 grid gap-0.5">
        {SCENES.map(({ id, label, hint }) => (
          <button
            key={id}
            type="button"
            aria-pressed={demo.scene === id}
            disabled={isBusy}
            onClick={() => moveScene.mutate(id, { onSuccess: onMoved })}
            className="flex min-h-11 items-center justify-between gap-3 rounded-lg px-3 text-left transition-colors hover:bg-current/8 aria-pressed:bg-line aria-pressed:text-ink"
          >
            <span className="font-semibold">{label}</span>{' '}
            <span className="text-sm opacity-70">{hint}</span>
          </button>
        ))}
      </div>
      <ErrorText error={moveScene.error} />
      <div className="mt-3 border-t border-current/15 pt-3 text-sm">
        <p className="flex flex-wrap justify-between gap-x-3">
          <time dateTime={demo.now} className="font-semibold">
            {formatDateTime(demo.now)}
          </time>
          <Matchup game={demo.replay_game} className="opacity-75" />
        </p>
        <LiveCongestion />
        <button
          type="button"
          disabled={isBusy}
          onClick={() => setIsResetting(true)}
          className="min-h-11 underline underline-offset-4 opacity-75 hover:opacity-100"
        >
          초기화
        </button>
      </div>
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
  return data?.live.map(({ place, level }) => (
    <p key={place} className="mt-1 flex justify-between gap-3">
      <span className="opacity-75">지금 {place}</span>
      <span className="font-semibold">{level}</span>
    </p>
  ))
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
