import { useReservations } from '../api/queries'
import { formatDate } from '../lib/format'

/**
 * 노쇼 경고와 정지(R-RSV-13). 몇 번에 며칠인지는 서버가 준 값으로 쓴다.
 * 바로 앉을 자리에서는 정지만 보인다.
 */
export function PenaltyNotice({ onlySuspension = false }: { onlySuspension?: boolean }) {
  const { data } = useReservations()
  const penalty = data?.penalty
  if (!penalty) return null

  if (penalty.suspended_until) {
    return (
      <p role="status" className="mb-5 rounded-xl bg-ink px-4 py-3.5 text-white">
        <strong className="block">
          {formatDate(penalty.suspended_until)}까지 자리를 잡을 수 없어요
        </strong>
        <span className="text-[0.9375rem] text-white/80">
          자리를 잡고 오지 않은 적이 {penalty.no_show_count}번 있어요.
        </span>
      </p>
    )
  }
  if (penalty.is_warned && !onlySuspension) {
    return (
      <p role="status" className="mb-5 rounded-xl bg-chalk px-4 py-3.5">
        <strong className="block">
          자리를 잡고 오지 않은 적이 {penalty.no_show_count}번 있어요
        </strong>
        <span className="text-[0.9375rem] text-soft">
          {penalty.suspension_count}번이 되면 {penalty.suspension_days}일 동안 자리를 잡을 수 없어요.
        </span>
      </p>
    )
  }
  return null
}
