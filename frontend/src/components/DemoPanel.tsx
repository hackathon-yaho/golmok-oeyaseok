import { useState } from 'react'
import { useCongestion, useDemo, useMoveScene } from '../api/queries'
import { formatDateTime } from '../lib/format'
import { SCENES } from '../lib/scenes'
import { Dialog } from './Dialog'
import { DownIcon } from './icons'
import { ResetDialog } from './ResetDialog'
import { Button, ErrorText, Stat } from './ui'

/** S-02 시연 시계. 지금 장면을 작은 알약으로 보이고, 누르면 장면을 옮기는 창이 열린다. */
export function ClockButton({ isOnImage = false }: { isOnImage?: boolean }) {
  const { data: demo } = useDemo()
  const [isOpen, setIsOpen] = useState(false)
  if (!demo) return null
  return (
    <>
      <button
        type="button"
        aria-label="시간 옮기기"
        onClick={() => setIsOpen(true)}
        className={`flex min-h-9 shrink-0 items-center gap-1 rounded-full pr-2.5 pl-3.5 text-sm font-semibold ${isOnImage ? 'bg-black/35 text-white' : 'bg-accent-soft text-accent-deep'}`}
      >
        {SCENES.find(({ id }) => id === demo.scene)?.label}
        <DownIcon className="size-4" />
      </button>
      {isOpen && (
        <Dialog title="언제로 가 볼까요?" onClose={() => setIsOpen(false)}>
          <time dateTime={demo.now} className="text-[0.9375rem] text-muted">
            지금 {formatDateTime(demo.now)}
          </time>
          <Scenes onMoved={() => setIsOpen(false)} />
        </Dialog>
      )}
    </>
  )
}

/** 장면을 옮기면 시계가 그 시각으로 바뀐다. */
function Scenes({ onMoved }: { onMoved: () => void }) {
  const { data: demo } = useDemo()
  const moveScene = useMoveScene()
  const [isResetting, setIsResetting] = useState(false)
  if (!demo) return null
  const isBusy = moveScene.isPending

  return (
    <>
      <div role="group" aria-label="장면" className="-mx-3 mt-2 grid">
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
