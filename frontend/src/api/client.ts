import { parseNamed } from '../lib/teams'

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

const FALLBACK_MESSAGE = '불러오지 못했습니다. 잠시 뒤에 다시 시도해 주세요.'

/** 서버를 부른다. 방문자를 구분하는 쿠키는 같은 주소라 저절로 함께 간다. */
export async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => {
    throw new ApiError(0, FALLBACK_MESSAGE)
  })
  // 없는 주소를 부르면 서버가 화면(HTML)을 돌려줄 수 있다. JSON이 아니면 실패로 본다.
  const data = (await response
    .text()
    .then(parseNamed)
    .catch(() => null)) as { detail?: unknown } | null
  if (!response.ok || data === null) {
    // 서버가 이용자에게 쓴 말만 보인다. `Not Found` 같은 틀의 기본 문구는 보이지 않는다.
    const detail = typeof data?.detail === 'string' ? data.detail : ''
    throw new ApiError(response.status, /[가-힣]/.test(detail) ? detail : FALLBACK_MESSAGE)
  }
  return data as T
}
