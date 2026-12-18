/**
 * 입장 QR에 넣는 주소. 사장님 화면에서 읽으면 바로 확인하고, 폰의 기본 카메라로 찍으면 그 예약의 확인 화면이 열린다.
 * 뒤에 붙는 값은 예약이 겉으로 읽히지 않게 섞기만 한 것이다. 비밀을 지키는 암호가 아니고, 맞는 QR인지는 서버가 본다.
 */
export interface Qr {
  shopId: string
  /** 서버가 준 `qr_value` */
  value: string
}

const PREFIX = 'golmok:'

/** 같은 일을 두 번 하면 처음으로 돌아온다. */
const mix = (bytes: Uint8Array) => bytes.map((byte, i) => byte ^ ((i * 73 + 41) & 255))

export function qrUrl({ shopId, value }: Qr): string {
  const bytes = mix(new TextEncoder().encode(`${shopId} ${value.replace(PREFIX, '')}`))
  const token = btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '')
  return `${location.origin}/qr/${token}`
}

/** 주소 끝의 값을 푼다. 우리 QR이 아니면 undefined */
export function readToken(token: string): Qr | undefined {
  try {
    const raw = atob(token.replaceAll('-', '+').replaceAll('_', '/'))
    const text = new TextDecoder().decode(mix(Uint8Array.from(raw, (char) => char.charCodeAt(0))))
    const found = /^([\w-]+) ([\w:]+)$/.exec(text)
    return found ? { shopId: found[1], value: PREFIX + found[2] } : undefined
  } catch {
    return undefined
  }
}

/** 카메라가 읽은 글에서 우리 QR을 찾는다. */
export function readQr(text: string): Qr | undefined {
  const token = /\/qr\/([\w-]+)\/?$/.exec(text.trim())?.[1]
  return token ? readToken(token) : undefined
}
