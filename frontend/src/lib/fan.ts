import { useSyncExternalStore } from 'react'

/** 오픈톡에서 쓰는 별명과 응원팀. 사람이 적는 것이 아니라 아래 표에서 뽑는다. */
export interface Fan {
  name: string
  team: string
}

const FRONT = ['불금', '치맥', '만루', '역전', '끝내기', '외야', '새내', '직관', '연장', '응원', '홈런', '도루']
const BACK = ['수달', '너구리', '고양이', '펭귄', '다람쥐', '감자', '만두', '꽈배기', '메가폰', '풍선', '단골', '아저씨']

const pick = <T>(list: T[]) => list[Math.floor(Math.random() * list.length)]

/** 미리 넣어 둔 사람의 별명. 같은 번호면 늘 같은 별명이다. */
export function nameAt(index: number): string {
  return `${FRONT[(index * 5) % FRONT.length]}${BACK[(index * 7 + Math.floor(index / FRONT.length)) % BACK.length]} ${((index * 37) % 90) + 10}`
}

/** 예: 불금수달 27 */
export function randomName(): string {
  return `${pick(FRONT)}${pick(BACK)} ${Math.floor(Math.random() * 90) + 10}`
}

export const randomTeam = (teams: string[]) => pick(teams)

const COOKIE = 'golmok_fan'
const KEPT_DAYS = 30
const listeners = new Set<() => void>()

const rawCookie = () => document.cookie.match(new RegExp(`(?:^|; )${COOKIE}=([^;]*)`))?.[1] ?? ''

function parse(raw: string): Fan | null {
  try {
    const { name, team } = JSON.parse(decodeURIComponent(raw)) as Partial<Fan>
    return typeof name === 'string' && typeof team === 'string' ? { name, team } : null
  } catch {
    return null
  }
}

export const readFan = () => parse(rawCookie())

function write(value: string, seconds: number) {
  document.cookie = `${COOKIE}=${value}; path=/; max-age=${seconds}; samesite=lax`
  for (const listener of listeners) listener()
}

/** 한 달 동안 같은 별명을 쓴다. */
export function saveFan(fan: Fan) {
  write(encodeURIComponent(JSON.stringify(fan)), KEPT_DAYS * 24 * 60 * 60)
}

export const forgetFan = () => write('', 0)

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** 이 브라우저의 별명. 아직 참가하지 않았으면 null */
export function useFan(): Fan | null {
  return parse(useSyncExternalStore(subscribe, rawCookie))
}
