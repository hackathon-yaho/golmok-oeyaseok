import { useResetDemo } from '../api/queries'
import { Dialog } from './Dialog'
import { Button, ErrorText } from './ui'

interface Props {
  title: string
  /** 지우지 않는 쪽 버튼 */
  keepLabel: string
  onKeep: () => void
  /** 되돌린 뒤에 할 일 */
  onReset: () => void
  onClose: () => void
}

/** 시연을 시작 상태로 되돌리기 전에 무엇이 지워지는지 알린다. */
export function ResetDialog({ title, keepLabel, onKeep, onReset, onClose }: Props) {
  const reset = useResetDemo()
  return (
    <Dialog title={title} onClose={onClose}>
      <p className="text-muted">
        지금까지 만든 예약과 기록, 넣은 메일 주소를 지우고 일주일 전으로 돌아갑니다.
      </p>
      <ErrorText error={reset.error} />
      <div className="mt-5 grid grid-cols-2 gap-2">
        <Button tone="outline" onClick={onKeep}>
          {keepLabel}
        </Button>
        <Button
          disabled={reset.isPending}
          onClick={() => reset.mutate(undefined, { onSuccess: onReset })}
        >
          처음으로 되돌리기
        </Button>
      </div>
    </Dialog>
  )
}
