import type { Scene } from '../api/types'

export const SCENES: { id: Scene; label: string }[] = [
  { id: 'week_before', label: '일주일 전' },
  { id: 'day_before', label: '전날' },
  { id: 'entry', label: '입장 시작' },
  { id: 'eighth_inning', label: '8회' },
  { id: 'next_day', label: '다음 날' },
]
