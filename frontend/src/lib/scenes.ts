import type { Scene } from '../api/types'

/** 장면 다섯 개와, 그때로 옮기면 할 수 있는 일 */
export const SCENES: { id: Scene; label: string; hint: string }[] = [
  { id: 'week_before', label: '일주일 전', hint: '자리 예약' },
  { id: 'day_before', label: '전날', hint: '새 예보' },
  { id: 'entry', label: '입장 시작', hint: '입장 확인' },
  { id: 'in_game', label: '경기 진행 중', hint: '응원, 오픈톡' },
  { id: 'next_day', label: '다음 날', hint: '리포트' },
]
