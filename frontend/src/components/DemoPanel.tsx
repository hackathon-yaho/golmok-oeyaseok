import { useState } from 'react'
import { useCongestion, useDemo, useMoveScene } from '../api/queries'
import { formatDateTime } from '../lib/format'
import { SCENES } from '../lib/scenes'
import { useTour } from '../lib/tour'
import { Dialog } from './Dialog'
import { DownIcon } from './icons'
import { ResetDialog } from './ResetDialog'
import { Button, ErrorText, Stat } from './ui'

/** S-02 시연 띠. 지금 장면과 시각을 늘 보이고, 누르면 장면을 옮기는 창이 열린다. */
export function ClockStrip() {
  const { data: demo } = useDemo()
  const [isOpen, setIsOpen] = useState(false)
  if (!demo) return null
  return (
    <section aria-label="시연 시계" className="on-ink bg-ink px-5 text-[0.8125rem] text-white">
      <button
        type="button"
        aria-label="시간 옮기기"
        onClick={() => setIsOpen(true)}
        className="flex min-h-10 items-center gap-2 whitespace-nowrap"
      >
        <b>{SCENES.find(({ id }) => id === demo.scene)?.label}</b>
        <time dateTime={demo.now} className="text-[#c9c9c9]">
          {formatDateTime(demo.now)}
        </time>
        <DownIcon className="-ml-1 size-[1.125rem]" />
      </button>
      {isOpen && (
        <Dialog title="언제로 가 볼까요?" onClose={() => setIsOpen(false)}>
          <Scenes onMoved={() => setIsOpen(false)} />
        </Dialog>
      )}
    </section>
  )
}

/** 장면을 옮기면 시계가 그 시각으로 바뀐다. */
function Scenes({ onMoved }: { onMoved: () => void }) {
  const { data: demo } = useDemo()
  const moveScene = useMoveScene()
  const tour = useTour()
  const [isResetting, setIsResetting] = useState(false)
  if (!demo) return null
  const isBusy = moveScene.isPending || tour.isMoving

  return (
    <>
      <div role="group" aria-label="장면" className="-mx-3 grid">
        {SCENES.map(({ id, label, hint }) => (
          <button
            key={id}
            type="button"
            aria-pressed={demo.scene === id}
            disabled={isBusy}
            onClick={() => moveScene.mutate(id, { onSuccess: onMoved })}
            className="flex min-h-12 items-center justify-between gap-3 rounded-lg px-3 text-left text-base font-medium hover:bg-chalk aria-pressed:bg-chalk aria-pressed:font-bold"
          >
            {label} <span className="text-sm font-normal text-muted">{hint}</span>
          </button>
        ))}
      </div>
      <ErrorText error={moveScene.error} />
      <LiveCongestion />
      <Button tone="sub" disabled={isBusy} onClick={() => setIsResetting(true)} className="mt-4 w-full">
        초기화
      </Button>
      {isResetting && (
        <ResetDialog
          title="처음으로 되돌릴까요?"
          keepLabel="그대로 두기"
          onKeep={() => setIsResetting(false)}
          onReset={() => {
            tour.stop()
            setIsResetting(false)
            onMoved()
          }}
          onClose={() => setIsResetting(false)}
        />
      )}
    </>
  )
}

/** 실시간 도시데이터의 현재 값. 받지 못하면 이 칸만 비운다. */
function LiveCongestion() {
  const { data } = useCongestion()
  if (!data?.live.length) return null
  return (
    <dl className="mt-2">
      {data.live.map(({ place, level }) => (
        <Stat key={place} label={`지금 ${place}`}>
          {level}
        </Stat>
      ))}
    </dl>
  )
}
