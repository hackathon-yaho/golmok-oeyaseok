/** 화면이 쓰는 주소 가운데 값이 끼지 않는 것. 이것이 다 있으면 나머지도 있는 것으로 본다. */
const NEEDED = [
  '/api/demo',
  '/api/games',
  '/api/shops',
  '/api/reservations',
  '/api/walk-in',
  '/api/congestion',
  '/api/reports',
  '/api/street-flow',
  '/api/mail',
]

/**
 * 서버에 화면이 쓰는 API가 모두 있는지 서버의 API 목록에서 본다.
 * 일부만 있을 때 섞어 쓰면 예약은 서버에, 시계는 화면에 있는 식으로 어긋나므로 전부 아니면 전무다.
 */
export async function hasEveryApi(): Promise<boolean> {
  try {
    const response = await fetch('/api/openapi.json')
    const { paths } = (await response.json()) as { paths: Record<string, unknown> }
    return NEEDED.every((path) => path in paths)
  } catch {
    return false
  }
}
