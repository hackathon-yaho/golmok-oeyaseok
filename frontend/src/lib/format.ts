/** 날짜와 시각은 서버가 준 값만 보인다. 기기의 시각과 시간대를 쓰지 않는다. */
function formatter(options: Intl.DateTimeFormatOptions) {
  const format = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', ...options })
  return (iso: string) => format.format(new Date(iso))
}

const DATE = { month: 'long', day: 'numeric', weekday: 'short' } as const
const TIME = { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' } as const

export const formatDateTime = formatter({ ...DATE, ...TIME })
export const formatDate = formatter(DATE)
export const formatTime = formatter(TIME)
/** 예: 25일 */
export const formatDayNumber = formatter({ day: 'numeric' })
/** 예: 토 */
export const formatWeekday = formatter({ weekday: 'short' })

const number = new Intl.NumberFormat('ko-KR')

export function formatNumber(value: number): string {
  return number.format(value)
}

export function formatWon(value: number): string {
  return `${number.format(value)}원`
}

/** `2026-04`를 `4월`로 */
export function formatMonth(month: string): string {
  return `${Number(month.slice(5, 7))}월`
}

/** 시연 시계로 얼마 전인지. 하루가 넘으면 날짜를 쓴다. */
export function formatAgo(iso: string, now: string): string {
  const minutes = Math.floor((Date.parse(now) - Date.parse(iso)) / 60_000)
  if (minutes < 1) return '방금'
  if (minutes < 60) return `${minutes}분 전`
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)}시간 전`
  return formatDate(iso)
}

/** 예: 4월 3일 */
export const formatDay = formatter({ month: 'long', day: 'numeric' })

/** 앞으로 얼마나 남았는지. 가장 큰 단위 하나로 쓴다. */
export function formatUntil(iso: string, now: string): string {
  const minutes = Math.max(0, Math.round((Date.parse(iso) - Date.parse(now)) / 60_000))
  if (minutes >= 24 * 60) return `${Math.round(minutes / (24 * 60))}일`
  return minutes >= 60 ? `${Math.floor(minutes / 60)}시간` : `${minutes}분`
}
