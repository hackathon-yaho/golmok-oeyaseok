/** 자리가 찬 비율 막대. 숫자는 늘 옆에 함께 쓴다. */
export function OccupancyBar({ value }: { value: number }) {
  return (
    <span aria-hidden="true" className="block h-2 w-full overflow-hidden rounded-[2px] bg-chalk-deep">
      <span className="block h-full bg-tone" style={{ width: `${Math.min(value, 100)}%` }} />
    </span>
  )
}
