/** 화면이 쓰는 주소 가운데 값이 끼지 않는 것. 이것이 다 있으면 나머지도 있는 것으로 본다. */
const NEEDED = [
  '/api/demo',
  '/api/games',
  '/api/shops',
  '/api/reservations',
  '/api/congestion',
  '/api/reports',
  '/api/street-flow',
  '/api/mail',
]

/** 다른 기록과 얽히지 않아 따로 임시 자료로 움직일 수 있는 것 */
export type Extra = 'posts' | 'talks' | 'cheers'
const EXTRAS: Extra[] = ['posts', 'talks', 'cheers']

/** 재생 경기의 이닝 점수와 채팅(A-22, A-23). 있으면 오픈톡의 그 방만 서버를 쓴다. */
const LIVE = ['/api/games/{game_id}/innings', '/api/games/{game_id}/chat']

/** `sample`은 모두 임시 자료로, 나머지는 서버를 쓰고 `missing`만 임시 자료로 움직인다. */
export type Source = 'sample' | { missing: Extra[]; hasLive: boolean }

/**
 * 서버에 화면이 쓰는 API가 모두 있는지 서버의 API 목록에서 본다.
 * 일부만 있을 때 섞어 쓰면 예약은 서버에, 시계는 화면에 있는 식으로 어긋나므로 전부 아니면 전무다.
 */
export async function chooseSource(): Promise<Source> {
  try {
    const [response, demo] = await Promise.all([fetch('/api/openapi.json'), fetch('/api/demo')])
    // 서버가 이 방문자의 시연을 열지 못하면 오류 글만 보이는 것보다 임시 자료라도 보이는 편이 낫다.
    if (demo.status >= 500) return 'sample'
    const { paths } = (await response.json()) as { paths: Record<string, unknown> }
    if (!NEEDED.every((path) => path in paths)) return 'sample'
    return {
      missing: EXTRAS.filter((name) => !Object.keys(paths).some((path) => `${path}/`.startsWith(`/api/${name}/`))),
      hasLive: LIVE.every((path) => path in paths),
    }
  } catch {
    return 'sample'
  }
}
