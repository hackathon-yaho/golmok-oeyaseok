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
      <p className="text-[0.9375rem] text-soft">
        예약과 내놓은 자리, 메일 주소가 모두 지워지고 일주일 전으로 돌아가요.
      </p>
      <ErrorText error={reset.error} />
      <div className="mt-5 grid gap-2">
        <Button
          disabled={reset.isPending}
          onClick={() => reset.mutate(undefined, { onSuccess: onReset })}
        >
          처음으로 되돌리기
        </Button>
        <Button tone="sub" onClick={onKeep}>
          {keepLabel}
        </Button>
      </div>
    </Dialog>
  )
}
