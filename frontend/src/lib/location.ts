export interface Point {
  lat: number
  lng: number
}

/** 잠실새내 먹자골목. 위치를 쓰지 않거나 멀리 있으면 지도가 여기서 시작한다. */
export const STREET: Point = { lat: 37.5109, lng: 127.0819 }
/** 걸어올 만한 거리(m). 이보다 멀면 골목을 그대로 보인다. */
const NEAR = 3000

/** 두 곳 사이의 거리(m) */
export function distanceOf(a: Point, b: Point): number {
  const rad = (degree: number) => (degree * Math.PI) / 180
  const half = (from: number, to: number) => Math.sin(rad(to - from) / 2) ** 2
  const part = half(a.lat, b.lat) + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * half(a.lng, b.lng)
  return 2 * 6_371_000 * Math.asin(Math.sqrt(part))
}

export const isNear = (point: Point) => distanceOf(point, STREET) <= NEAR

export function formatDistance(meters: number): string {
  return meters < 1000 ? `${Math.round(meters / 10) * 10}m` : `${(meters / 1000).toFixed(1)}km`
}

export const canLocate = () => typeof navigator !== 'undefined' && 'geolocation' in navigator

/** 브라우저에 위치를 묻는다. 받은 위치는 이 화면에서만 쓰고 서버로 보내거나 남기지 않는다. */
export function askLocation(): Promise<Point> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude }),
      reject,
      { timeout: 10_000, maximumAge: 60_000 },
    )
  })
}
