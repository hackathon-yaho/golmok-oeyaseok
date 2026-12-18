import { Link } from 'react-router'
import { useMoveScene, useResetDemo } from '../api/queries'
import type { Demo } from '../api/types'
import { formatDateTime } from '../lib/format'
import { SCENES } from '../lib/scenes'

/** 모든 화면에 붙는 시연 띠. 장면을 옮기면 시계가 그 시각으로 바뀐다. */
export function DemoBar({ demo }: { demo: Demo }) {
  const moveScene = useMoveScene()
  const reset = useResetDemo()
  const isBusy = moveScene.isPending || reset.isPending
  const error = moveScene.error ?? reset.error

  return (
    <div className="sticky top-0 z-10 bg-night text-white">
      <div className="mx-auto max-w-5xl px-4 py-2">
        <div className="flex items-center gap-3 text-sm">
          <div className="flex min-w-0 flex-1 flex-col sm:flex-row sm:gap-3">
            <time dateTime={demo.now} className="font-semibold tabular-nums">
              {formatDateTime(demo.now)}
            </time>
            <span className="truncate text-white/70">
              {demo.replay_game.away} vs {demo.replay_game.home}
            </span>
          </div>
          <Link to="/" className="shrink-0 py-1 underline underline-offset-4">
            역할 바꾸기
          </Link>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => reset.mutate(undefined)}
            className="shrink-0 py-1 underline underline-offset-4 disabled:opacity-50"
          >
            초기화
          </button>
        </div>
        <div role="group" aria-label="장면" className="mt-1 grid grid-cols-5 gap-1">
          {SCENES.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              aria-pressed={demo.scene === id}
              disabled={isBusy}
              onClick={() => moveScene.mutate(id)}
              className="min-h-10 rounded-md bg-white/10 text-sm aria-pressed:bg-white aria-pressed:font-semibold aria-pressed:text-night"
            >
              {label}
            </button>
          ))}
        </div>
        {error && (
          <p role="alert" className="mt-1 text-sm">
            {error.message}
          </p>
        )}
      </div>
    </div>
  )
}
