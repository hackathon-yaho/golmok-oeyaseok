import { useRef, type TouchEvent } from 'react'

/** 이만큼 옆으로 밀어야 넘긴다(px). */
const ENOUGH = 60

/** 손가락으로 옆으로 밀었는지 본다. 위아래로 내리는 것과 헷갈리지 않게 옆으로 훨씬 많이 움직였을 때만이다. */
export function useSwipe(onSwipe: (direction: 'left' | 'right') => void) {
  const from = useRef<{ x: number; y: number }>(undefined)
  return {
    onTouchStart: ({ touches }: TouchEvent) => {
      from.current = touches.length === 1 ? { x: touches[0].clientX, y: touches[0].clientY } : undefined
    },
    onTouchEnd: ({ changedTouches }: TouchEvent) => {
      if (!from.current) return
      const x = changedTouches[0].clientX - from.current.x
      const y = changedTouches[0].clientY - from.current.y
      from.current = undefined
      if (Math.abs(x) > ENOUGH && Math.abs(x) > Math.abs(y) * 1.8) onSwipe(x < 0 ? 'left' : 'right')
    },
  }
}
