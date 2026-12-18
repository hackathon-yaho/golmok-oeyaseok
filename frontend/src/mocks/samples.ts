/**
 * 화면을 보려고 지어낸 좌석 수. `data/shops.json`의 가게에 차례로 붙인다.
 * 서비스는 backend의 값을 쓴다.
 */

interface SampleSeats {
  /** 내놓은 2, 4, 6인석의 수. 모두 0이면 자리를 내놓지 않은 가게라 팬에게 보이지 않는다 */
  seats: [number, number, number]
  /** 그 가운데 아직 비어 있는 수 */
  open: [number, number, number]
  maxSeats: number
}

/** 짝수 번째(0부터)는 홈팀 구역, 홀수 번째는 원정팀 구역이다. */
export const SAMPLE_SEATS: SampleSeats[] = [
  { seats: [3, 4, 1], open: [1, 1, 0], maxSeats: 32 },
  { seats: [3, 3, 1], open: [1, 1, 0], maxSeats: 28 },
  { seats: [2, 3, 1], open: [0, 1, 1], maxSeats: 24 },
  { seats: [4, 2, 0], open: [2, 0, 0], maxSeats: 20 },
  { seats: [2, 4, 1], open: [0, 0, 0], maxSeats: 30 },
  { seats: [1, 3, 2], open: [0, 0, 0], maxSeats: 30 },
  { seats: [4, 2, 0], open: [1, 1, 0], maxSeats: 18 },
  { seats: [1, 4, 1], open: [1, 1, 0], maxSeats: 26 },
  { seats: [0, 0, 0], open: [0, 0, 0], maxSeats: 16 },
  { seats: [3, 3, 0], open: [0, 1, 0], maxSeats: 22 },
  { seats: [0, 0, 0], open: [0, 0, 0], maxSeats: 18 },
  { seats: [2, 3, 2], open: [0, 1, 1], maxSeats: 32 },
  { seats: [0, 0, 0], open: [0, 0, 0], maxSeats: 22 },
  { seats: [4, 3, 0], open: [1, 1, 0], maxSeats: 24 },
  { seats: [0, 0, 0], open: [0, 0, 0], maxSeats: 24 },
  { seats: [4, 1, 0], open: [1, 0, 0], maxSeats: 14 },
  { seats: [0, 0, 0], open: [0, 0, 0], maxSeats: 16 },
  { seats: [2, 4, 1], open: [0, 1, 0], maxSeats: 30 },
  { seats: [3, 3, 0], open: [1, 1, 0], maxSeats: 22 },
  { seats: [0, 0, 0], open: [0, 0, 0], maxSeats: 24 },
]
