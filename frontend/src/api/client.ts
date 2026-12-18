export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

const FALLBACK_MESSAGE = '잠시 뒤에 다시 시도해 주세요.'

/** 서버를 부른다. 방문자를 구분하는 쿠키는 같은 주소라 저절로 함께 간다. */
export async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!response.ok) {
    const error = (await response.json().catch(() => null)) as { detail?: unknown } | null
    const message = typeof error?.detail === 'string' ? error.detail : FALLBACK_MESSAGE
    throw new ApiError(response.status, message)
  }
  return (await response.json()) as T
}
