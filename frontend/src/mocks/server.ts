/**
 * 화면을 먼저 만들려고 둔 가짜 서버. `npm run dev:mock`으로 켰을 때만 쓰고 배포본에는 들어가지 않는다.
 *
 * 서비스의 판정과 금액은 backend가 낸다. 여기의 값과 규칙은 기능명세서 1.4와 3장을 화면 확인에
 * 필요한 만큼만 흉내 낸 것이다. 가게와 기록은 만들어 낸 샘플이다. backend에 API가 모두 생기면 지운다.
 */
import type {
  Assignment,
  AssignmentGuest,
  AssignmentStatus,
  GameRef,
  OfferInput,
  ReportNumbers,
  Reservation,
  ReservationGuest,
  ReservationInput,
  ReservationStatus,
  Scene,
  SeatCount,
  Shop,
  StreetFlow,
} from '../api/types'
import gameData from '../../../data/games.json'
import { NICKNAMES, SAMPLE_SHOPS, TEAMS } from './samples'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const CAP_SHARE = 5 / 60
const SEAT_SIZES = [2, 4, 6]
const SCENES: Scene[] = ['week_before', 'day_before', 'entry', 'eighth_inning', 'next_day']
const STORAGE_KEY = 'golmok-mock-4'

const replay = gameData.games.find((game) => game.id === gameData.replay_game_id)!
const start = Date.parse(replay.start_at)
const end = Date.parse(replay.end_at)

const SHOPS = SAMPLE_SHOPS.map(({ name, category, address, ...sample }, i) => {
  const shop: Shop = { id: `shop-${i + 1}`, name, category, address, side: i % 2 === 0 ? 'home' : 'away' }
  return { ...sample, shop, offer: [...sample.seats] as number[] }
})
const MAX_SEATS_TOTAL = SHOPS.reduce((sum, { maxSeats }) => sum + maxSeats, 0)

interface ReservationRecord {
  id: string
  code: string
  shopId: string
  nickname: string
  partySize: number
  seatSize: number
  status: ReservationStatus
  foodAmount: number | null
}

interface AssignmentRecord {
  id: string
  code: string
  shopId: string
  partySize: number
  status: AssignmentStatus
  foodAmount: number | null
}

interface State {
  scene: Scene
  sequence: number
  reservations: ReservationRecord[]
  assignments: AssignmentRecord[]
  /** 미리 넣어 둔 기록 가운데 방문자가 바꾼 것 */
  changedSeeds: Record<string, Partial<ReservationRecord>>
  /** 가게마다 내놓은 2, 4, 6인석의 수 */
  offers: Record<string, number[]>
  vacancy: Record<string, number>
  /** 방문자가 오지 않은 때. 예약과 배정을 함께 센다. */
  noShows: number[]
}

const INITIAL: State = {
  scene: 'week_before',
  sequence: 0,
  reservations: [],
  assignments: [],
  changedSeeds: {},
  offers: {},
  vacancy: {},
  noShows: [],
}

let state: State = structuredClone(INITIAL)

class Failure extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

// ---- 시계 ----

function sceneTime(): number {
  switch (state.scene) {
    case 'week_before':
      return start - 7 * DAY
    case 'day_before':
      return start - DAY
    case 'entry':
      return start - 30 * MINUTE
    case 'eighth_inning':
      return start + 140 * MINUTE
    case 'next_day':
      return Date.parse(`${seoulDate(start + DAY)}T09:00:00+09:00`)
  }
}

function seoulIso(time: number): string {
  return `${new Date(time + 9 * HOUR).toISOString().slice(0, 19)}+09:00`
}

function seoulDate(time: number): string {
  return seoulIso(time).slice(0, 10)
}

function isPlaying(): boolean {
  return sceneTime() >= start && sceneTime() <= end
}

function demo() {
  const { id, home, away } = gameRef(replay)
  return { scene: state.scene, now: seoulIso(sceneTime()), replay_game: { id, home, away } }
}

// ---- 경기와 예보 ----

type SourceGame = (typeof gameData.games)[number]

function gameRef({ id, start_at, home, away }: SourceGame): GameRef {
  return { id, start_at, home: TEAMS[home] ?? home, away: TEAMS[away] ?? away }
}

function releasedForecast(game: SourceGame) {
  const startsIn = Date.parse(game.start_at) - sceneTime()
  const forecast = startsIn <= DAY ? game.day_before : startsIn <= 7 * DAY ? game.week_before : null
  return (
    forecast && {
      ...forecast,
      sentence: forecast.sentence ?? sampleSentence(forecast),
      recommended_seats: Math.floor(forecast.overflow * CAP_SHARE),
    }
  )
}

/** 예보 문장의 자리를 보려고 지은 문장. 숫자는 예보의 것을 그대로 쓴다. */
function sampleSentence({ attendance, overflow }: { attendance: number; overflow: number }) {
  const number = (value: number) => value.toLocaleString('ko-KR')
  return overflow > 0
    ? `관중 ${number(attendance)}명이 몰려 ${number(overflow)}명은 표를 구하지 못할 것으로 보입니다.`
    : null
}

function listGames() {
  const today = Date.parse(`${seoulDate(sceneTime())}T00:00:00+09:00`)
  return gameData.games
    .filter(({ start_at }) => {
      const time = Date.parse(start_at)
      return time >= today && time <= sceneTime() + 14 * DAY
    })
    .map((game) => ({
      ...gameRef(game),
      is_replay: game.id === replay.id,
      forecast: releasedForecast(game),
    }))
}

function shopRecommended(shopId: string, total: number): number {
  return Math.floor((total * findShop(shopId).maxSeats) / MAX_SEATS_TOTAL)
}

// ---- 노쇼 벌칙 ----

const SUSPENSION_COUNT = 2
const SUSPENSION_DAYS = 30

function penalty() {
  const suspendedAt = state.noShows.at(SUSPENSION_COUNT - 1)
  const until = suspendedAt === undefined ? null : suspendedAt + SUSPENSION_DAYS * DAY
  const isSuspended = until !== null && sceneTime() < until
  return {
    no_show_count: state.noShows.length,
    is_warned: state.noShows.length > 0,
    suspended_until: isSuspended ? seoulIso(until) : null,
    suspension_count: SUSPENSION_COUNT,
    suspension_days: SUSPENSION_DAYS,
  }
}

function checkSuspension() {
  if (penalty().suspended_until) throw new Failure(403, '지금은 자리를 잡을 수 없습니다.')
}

function isReserved() {
  return state.reservations.some(({ status }) => status !== 'canceled')
}

// ---- 가게와 기록 ----

function findShop(shopId: string) {
  const found = SHOPS.find(({ shop }) => shop.id === shopId)
  if (!found) throw new Failure(404, '없는 가게입니다.')
  return found
}

function offerOf(shopId: string) {
  return state.offers[shopId] ?? findShop(shopId).offer
}

/** 미리 넣어 둔 예약. 장면이 앞으로 갈수록 착석과 결제가 늘어난다. */
function seedReservations(): ReservationRecord[] {
  const step = SCENES.indexOf(state.scene)
  return SHOPS.flatMap(({ shop, seats, open }, shopIndex) =>
    // 내놓은 좌석 가운데 비어 있는 것을 빼고 모두 예약되어 있다.
    SEAT_SIZES.flatMap((size, i) => Array<number>(seats[i] - open[i]).fill(size)).map(
      (seatSize, i): ReservationRecord => {
        const order = shopIndex * 5 + i
        const isNoShow = order % 11 === 7
        const isPaid = !isNoShow && (step === 4 || (step === 3 && i % 3 === 0))
        const isSeated = !isNoShow && (step >= 3 || (step === 2 && i % 3 === 0))
        const partySize = seatSize - (seatSize > 2 ? order % 2 : 0)
        return {
          id: `seed-${shopIndex}-${i}`,
          code: `S${100 + order}`,
          shopId: shop.id,
          nickname: NICKNAMES[(shopIndex * 3 + i) % NICKNAMES.length],
          partySize,
          seatSize,
          status: isPaid ? 'paid' : isSeated ? 'seated' : isNoShow && step === 4 ? 'no_show' : 'reserved',
          foodAmount: isPaid ? partySize * (17000 + (order % 6) * 1500) : null,
        }
      },
    ),
  ).map((record) => ({ ...record, ...state.changedSeeds[record.id] }))
}

/** 미리 넣어 둔 배정. 8회부터 보인다. */
function seedAssignments(): AssignmentRecord[] {
  const step = SCENES.indexOf(state.scene)
  if (step < 3) return []
  return SHOPS.filter(({ vacancy }) => vacancy > 0).flatMap(({ shop }, i) =>
    Array.from({ length: 1 + (i % 2) }, (_, j): AssignmentRecord => {
      const partySize = 2 + ((i + j) % 3)
      return {
        id: `seed-a-${i}-${j}`,
        code: `A${200 + i * 3 + j}`,
        shopId: shop.id,
        partySize,
        status: step === 4 ? 'paid' : 'seated',
        foodAmount: step === 4 ? partySize * 15500 : null,
      }
    }),
  )
}

function reservationsOf(shopId?: string) {
  const all = [...seedReservations(), ...state.reservations]
  return shopId ? all.filter((record) => record.shopId === shopId) : all
}

function assignmentsOf(shopId: string) {
  return [...seedAssignments(), ...state.assignments].filter((record) => record.shopId === shopId)
}

function usedSeats(shopId: string, size: number): number {
  return reservationsOf(shopId).filter(
    ({ seatSize, status }) => seatSize === size && !['canceled', 'no_show'].includes(status),
  ).length
}

function openSeats(shopId: string): SeatCount[] {
  const seats = offerOf(shopId)
  return SEAT_SIZES.map((size, i) => ({
    size,
    count: Math.max(0, seats[i] - usedSeats(shopId, size)),
  }))
}

function capacity(seats: number[]): number {
  return seats.reduce((sum, count, i) => sum + count * SEAT_SIZES[i], 0)
}

function smallestSeat(shopId: string, partySize: number): number | undefined {
  return openSeats(shopId).find(({ size, count }) => size >= partySize && count > 0)?.size
}

function shopBoard(gameId: string, partySize: number | null) {
  const game = gameData.games.find(({ id }) => id === gameId)
  if (!game) throw new Failure(404, '없는 경기입니다.')
  const isAccepting = gameId === replay.id && sceneTime() < start
  return {
    game: gameRef(game),
    is_accepting: isAccepting,
    is_reserved: gameId === replay.id && isReserved(),
    party_size: { min: 2, max: 6 },
    shops: SHOPS.map(({ shop }) => ({
      ...shop,
      open_seats: openSeats(shop.id),
      can_reserve:
        partySize && isAccepting ? smallestSeat(shop.id, partySize) !== undefined : null,
    })),
  }
}

function toReservation(record: ReservationRecord): Reservation {
  return {
    id: record.id,
    code: record.code,
    qr_value: `golmok:${record.code}`,
    status: record.status,
    game: gameRef(replay),
    shop: findShop(record.shopId).shop,
    nickname: record.nickname,
    party_size: record.partySize,
    seat_size: record.seatSize,
    can_cancel: record.status === 'reserved' && state.scene !== 'next_day',
  }
}

function toReservationGuest(record: ReservationRecord): ReservationGuest {
  const isWaiting = record.status === 'reserved'
  return {
    id: record.id,
    code: record.code,
    status: record.status,
    nickname: record.nickname,
    party_size: record.partySize,
    seat_size: record.seatSize,
    food_amount: record.foodAmount,
    can_check_in: isWaiting && sceneTime() >= start - 30 * MINUTE && sceneTime() <= end,
    can_pay: record.status === 'seated',
    can_cancel: isWaiting && isPlaying(),
  }
}

function toAssignmentGuest(record: AssignmentRecord): AssignmentGuest {
  const isWaiting = record.status === 'assigned'
  return {
    id: record.id,
    code: record.code,
    status: record.status,
    party_size: record.partySize,
    food_amount: record.foodAmount,
    can_check_in: isWaiting,
    can_pay: record.status === 'seated',
    can_cancel: isWaiting,
  }
}

function vacancyOf(shopId: string): number {
  return state.vacancy[shopId] ?? findShop(shopId).vacancy
}

function today(shopId: string) {
  const game = gameData.games.find(
    ({ start_at }) => seoulDate(Date.parse(start_at)) === seoulDate(sceneTime()),
  )
  const isReplay = game?.id === replay.id
  return {
    game: game ? gameRef(game) : null,
    reservations: isReplay
      ? reservationsOf(shopId)
          .filter(({ status }) => status !== 'canceled')
          .map(toReservationGuest)
      : [],
    assignments: isReplay ? assignmentsOf(shopId).map(toAssignmentGuest) : [],
    vacancy: isReplay ? vacancyOf(shopId) : null,
    can_set_vacancy: isReplay && sceneTime() <= end,
  }
}

function changeReservation(shopId: string, record: ReservationRecord, change: Partial<ReservationRecord>) {
  if (record.id.startsWith('seed')) {
    state.changedSeeds[record.id] = { ...state.changedSeeds[record.id], ...change }
  } else {
    state.reservations = state.reservations.map((item) =>
      item.id === record.id ? { ...item, ...change } : item,
    )
  }
  return toReservationGuest(reservationsOf(shopId).find(({ id }) => id === record.id)!)
}

function changeAssignment(record: AssignmentRecord, change: Partial<AssignmentRecord>) {
  state.assignments = state.assignments.map((item) =>
    item.id === record.id ? { ...item, ...change } : item,
  )
  return toAssignmentGuest({ ...record, ...change })
}

function findGuest<T extends { id: string; code: string }>(list: T[], key: { id?: string; code?: string }): T {
  const code = key.code?.trim().replace(/^golmok:/, '').toUpperCase()
  const found = list.find((record) => record.id === key.id || record.code === code)
  if (!found) throw new Failure(404, '이 가게의 코드가 아닙니다. 다시 확인해 주세요.')
  return found
}

// ---- 바로 앉을 자리 ----

function toAssignment(record: AssignmentRecord): Assignment {
  const holdUntil = Math.min(end + 30 * MINUTE, Date.parse(`${seoulDate(start)}T23:00:00+09:00`))
  return {
    id: record.id,
    code: record.code,
    status: record.status,
    game: gameRef(replay),
    shop: findShop(record.shopId).shop,
    party_size: record.partySize,
    hold_until: seoulIso(holdUntil),
  }
}

function walkIn() {
  return {
    game: gameRef(replay),
    status: sceneTime() < start ? 'before' : sceneTime() > end ? 'after' : 'open',
    party_size: { min: 1, max: 6 },
    assignments: state.assignments.map(toAssignment),
  }
}

function assign(partySize: number): Assignment {
  checkSuspension()
  if (!isPlaying()) throw new Failure(409, '지금은 자리를 받는 시간이 아닙니다.')
  const best = SHOPS.map(({ shop }) => ({ shop, vacancy: vacancyOf(shop.id) }))
    .filter(({ vacancy }) => vacancy >= partySize)
    .toSorted((a, b) => b.vacancy - a.vacancy)
    .at(0)
  if (!best) throw new Failure(409, '지금은 빈자리가 있는 가게가 없습니다.')
  state.vacancy[best.shop.id] = best.vacancy - partySize
  const record: AssignmentRecord = {
    id: `a-${++state.sequence}`,
    code: `A${500 + state.sequence}`,
    shopId: best.shop.id,
    partySize,
    status: 'assigned',
    foodAmount: null,
  }
  state.assignments.push(record)
  return toAssignment(record)
}

// ---- 리포트 ----

function numbersOf(shopId: string): ReportNumbers {
  const done = (status: string) => status === 'seated' || status === 'paid'
  const reservations = reservationsOf(shopId)
  const assignments = assignmentsOf(shopId)
  const people = (list: { partySize: number }[]) =>
    list.reduce((sum, { partySize }) => sum + partySize, 0)
  const paid = reservations.filter(({ foodAmount }) => foodAmount !== null)
  const walkInPaid = assignments.filter(({ foodAmount }) => foodAmount !== null)
  const amount = (list: { foodAmount: number | null }[]) =>
    list.reduce((sum, { foodAmount }) => sum + (foodAmount ?? 0), 0)
  const offered = capacity(offerOf(shopId))
  const seated = people(reservations.filter(({ status }) => done(status)))
  return {
    offered,
    reserved: people(reservations.filter(({ status }) => status !== 'canceled')),
    seated,
    occupancy: offered > 0 ? Math.round((seated / offered) * 100) : null,
    payment_count: paid.length,
    payment_amount: amount(paid),
    walk_in_assigned: people(assignments),
    walk_in_seated: people(assignments.filter(({ status }) => done(status))),
    walk_in_payment_count: walkInPaid.length,
    walk_in_payment_amount: amount(walkInPaid),
  }
}

function report() {
  const shops = SHOPS.map(({ shop }) => ({ shop, ...numbersOf(shop.id) }))
  const sum = (key: Exclude<keyof ReportNumbers, 'occupancy'>) =>
    shops.reduce((total, row) => total + row[key], 0)
  return {
    game: gameRef(replay),
    shops,
    total: {
      offered: sum('offered'),
      reserved: sum('reserved'),
      seated: sum('seated'),
      occupancy: Math.round((sum('seated') / sum('offered')) * 100),
      payment_count: sum('payment_count'),
      payment_amount: sum('payment_amount'),
      walk_in_assigned: sum('walk_in_assigned'),
      walk_in_seated: sum('walk_in_seated'),
      walk_in_payment_count: sum('walk_in_payment_count'),
      walk_in_payment_amount: sum('walk_in_payment_amount'),
    },
  }
}

const FLOW_MONTHS = ['2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09']

function flow(month: string): StreetFlow {
  const i = FLOW_MONTHS.indexOf(month)
  if (i < 0) throw new Failure(404, '없는 달입니다.')
  const pair = (value: number, base: number) => ({
    value,
    base_value: base,
    difference: Math.round((value / base - 1) * 1000) / 10 - 0.6,
  })
  return {
    month,
    measures: [
      {
        label: '골목 인구',
        unit: '명',
        comparisons: [
          { label: '경기 날', base_label: '경기 없는 날', ...pair(9240 + i * 130, 8610 + i * 90) },
          { label: '매진 날', base_label: '비매진 날', ...pair(9560 + i * 150, 9120 + i * 110) },
        ],
      },
      {
        label: '30~120분 머문 인구',
        unit: '명',
        comparisons: [
          { label: '경기 날', base_label: '경기 없는 날', ...pair(2480 + i * 40, 2210 + i * 30) },
          { label: '매진 날', base_label: '비매진 날', ...pair(2610 + i * 45, 2390 + i * 35) },
        ],
      },
    ],
  }
}

// ---- 주소마다 할 일 ----

type Handler = (params: string[], body: never, query: URLSearchParams) => unknown

const ROUTES: [method: string, pattern: RegExp, handler: Handler][] = [
  ['GET', /^\/health$/, () => ({ database: true, data_source: 'sample', game_count: gameData.games.length })],
  ['GET', /^\/demo$/, demo],
  [
    'PUT',
    /^\/demo\/scene$/,
    (_, body: { scene: Scene }) => {
      state.scene = body.scene
      if (body.scene === 'next_day') {
        for (const record of state.reservations) {
          if (record.status !== 'reserved') continue
          record.status = 'no_show'
          state.noShows.push(end)
        }
        for (const record of state.assignments) {
          if (record.status !== 'assigned') continue
          record.status = 'released'
          state.noShows.push(end + 30 * MINUTE)
        }
      }
      return demo()
    },
  ],
  [
    'POST',
    /^\/demo\/reset$/,
    () => {
      state = structuredClone(INITIAL)
      return demo()
    },
  ],
  ['GET', /^\/games$/, listGames],
  ['GET', /^\/shops$/, () => SHOPS.map(({ shop }) => shop)],
  [
    'GET',
    /^\/games\/([^/]+)\/shops$/,
    ([gameId], _, query) => shopBoard(gameId, Number(query.get('party_size')) || null),
  ],
  ['GET', /^\/reservations$/, () => ({ reservations: state.reservations.map(toReservation), penalty: penalty() })],
  [
    'POST',
    /^\/reservations$/,
    (_, body: ReservationInput) => {
      if (!shopBoard(body.game_id, body.party_size).is_accepting) {
        throw new Failure(409, '이 경기는 예약을 받지 않습니다.')
      }
      checkSuspension()
      if (isReserved()) throw new Failure(409, '이 경기는 이미 예약했습니다.')
      const seatSize = smallestSeat(body.shop_id, body.party_size)
      if (!seatSize) throw new Failure(409, '방금 자리가 찼습니다. 다른 가게를 골라 주세요.')
      const record: ReservationRecord = {
        id: `r-${++state.sequence}`,
        code: `R${300 + state.sequence * 7}`,
        shopId: body.shop_id,
        nickname: body.nickname,
        partySize: body.party_size,
        seatSize,
        status: 'reserved',
        foodAmount: null,
      }
      state.reservations.push(record)
      return toReservation(record)
    },
  ],
  [
    'POST',
    /^\/reservations\/([^/]+)\/cancel$/,
    ([id]) => {
      const record = state.reservations.find((item) => item.id === id)
      if (!record) throw new Failure(404, '없는 예약입니다.')
      record.status = 'canceled'
      return toReservation(record)
    },
  ],
  [
    'GET',
    /^\/congestion$/,
    () => ({
      game_day: [
        { place: '잠실새내역', level: isPlaying() ? '약간 붐빔' : '보통' },
        { place: '잠실종합운동장', level: isPlaying() ? '붐빔' : '보통' },
      ],
      live: [
        { place: '잠실새내역', level: '보통' },
        { place: '잠실종합운동장', level: '여유' },
      ],
    }),
  ],
  ['GET', /^\/walk-in$/, walkIn],
  ['POST', /^\/walk-in$/, (_, body: { party_size: number }) => assign(body.party_size)],
  [
    'GET',
    /^\/shops\/([^/]+)\/forecasts$/,
    ([shopId]) =>
      listGames().flatMap((game) =>
        game.forecast
          ? {
              ...game,
              forecast: {
                ...game.forecast,
                shop_recommended_seats: shopRecommended(shopId, game.forecast.recommended_seats),
              },
            }
          : [],
      ),
  ],
  ['GET', /^\/shops\/([^/]+)\/offers$/, ([shopId]) => (sceneTime() < start ? [offerView(shopId)] : [])],
  [
    'PUT',
    /^\/shops\/([^/]+)\/offers\/([^/]+)$/,
    ([shopId], body: OfferInput) => {
      state.offers[shopId] = SEAT_SIZES.map(
        (size) => body.seats.find((seat) => seat.size === size)?.count ?? 0,
      )
      return offerView(shopId)
    },
  ],
  ['GET', /^\/shops\/([^/]+)\/today$/, ([shopId]) => today(shopId)],
  [
    'PUT',
    /^\/shops\/([^/]+)\/vacancy$/,
    ([shopId], body: { count: number }) => {
      state.vacancy[shopId] = body.count
      return today(shopId)
    },
  ],
  [
    'POST',
    /^\/shops\/([^/]+)\/(reservations|assignments)\/check-in$/,
    ([shopId, kind], body: { id?: string; code?: string }) => {
      if (kind === 'assignments') {
        const record = findGuest(assignmentsOf(shopId), body)
        if (record.status !== 'assigned') throw new Failure(409, '이미 확인한 손님입니다.')
        return changeAssignment(record, { status: 'seated' })
      }
      const record = findGuest(reservationsOf(shopId), body)
      if (!toReservationGuest(record).can_check_in) {
        throw new Failure(409, '지금은 입장을 확인할 수 없는 예약입니다.')
      }
      return changeReservation(shopId, record, { status: 'seated' })
    },
  ],
  [
    'POST',
    /^\/shops\/([^/]+)\/(reservations|assignments)\/([^/]+)\/payment$/,
    ([shopId, kind, id], body: { food_amount: number }) => {
      const change = { status: 'paid', foodAmount: body.food_amount } as const
      return kind === 'assignments'
        ? changeAssignment(findGuest(assignmentsOf(shopId), { id }), change)
        : changeReservation(shopId, findGuest(reservationsOf(shopId), { id }), change)
    },
  ],
  [
    'POST',
    /^\/shops\/([^/]+)\/(reservations|assignments)\/([^/]+)\/no-show$/,
    ([shopId, kind, id]) => {
      if (kind === 'assignments') {
        const record = findGuest(assignmentsOf(shopId), { id })
        state.vacancy[shopId] = vacancyOf(shopId) + record.partySize
        if (!record.id.startsWith('seed')) state.noShows.push(sceneTime())
        return changeAssignment(record, { status: 'released' })
      }
      const record = findGuest(reservationsOf(shopId), { id })
      state.vacancy[shopId] = vacancyOf(shopId) + record.seatSize
      if (!record.id.startsWith('seed')) state.noShows.push(sceneTime())
      return changeReservation(shopId, record, { status: 'no_show' })
    },
  ],
  [
    'GET',
    /^\/shops\/([^/]+)\/reports$/,
    ([shopId]) =>
      state.scene === 'next_day' ? [{ game: gameRef(replay), numbers: numbersOf(shopId) }] : [],
  ],
  ['GET', /^\/reports$/, () => (state.scene === 'next_day' ? [gameRef(replay)] : [])],
  ['GET', /^\/reports\/([^/]+)$/, report],
  ['GET', /^\/street-flow$/, () => FLOW_MONTHS],
  ['GET', /^\/street-flow\/([^/]+)$/, ([month]) => flow(month)],
  ['PUT', /^\/mail$/, (_, body: { email: string }) => ({ email: body.email })],
]

function offerView(shopId: string) {
  const seats = offerOf(shopId)
  return {
    game: gameRef(replay),
    seats: SEAT_SIZES.map((size, i) => ({
      size,
      count: seats[i],
      reserved: usedSeats(shopId, size),
    })),
    capacity: capacity(seats),
    recommended_seats: shopRecommended(shopId, releasedForecast(replay)?.recommended_seats ?? 0),
  }
}

function handle(method: string, url: URL, body: unknown): Response {
  const path = decodeURIComponent(url.pathname.slice('/api'.length))
  for (const [routeMethod, pattern, handler] of ROUTES) {
    const match = routeMethod === method && pattern.exec(path)
    if (!match) continue
    try {
      const result = handler(match.slice(1), body as never, url.searchParams)
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state))
      return Response.json(result)
    } catch (error) {
      if (error instanceof Failure) {
        return Response.json({ detail: error.message }, { status: error.status })
      }
      throw error
    }
  }
  return Response.json({ detail: 'Not Found' }, { status: 404 })
}

interface Options {
  delay?: number
  /** 나란히 놓인 다른 창이 기록을 바꿨을 때 */
  onChange?: () => void
}

/** `/api`로 가는 요청만 가로챈다. 새로 고쳐도 이어지고, 안에 든 창끼리 같은 기록을 쓴다. */
export function installMockServer({ delay = 150, onChange }: Options = {}) {
  const channel = onChange && new BroadcastChannel(STORAGE_KEY)
  if (channel) channel.onmessage = onChange
  const realFetch = globalThis.fetch
  globalThis.fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input, location.origin)
    if (!url.pathname.startsWith('/api/')) return realFetch(input, init)
    if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay))
    const method = init?.method ?? 'GET'
    const body = typeof init?.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined
    const saved = sessionStorage.getItem(STORAGE_KEY)
    state = saved ? (JSON.parse(saved) as State) : structuredClone(INITIAL)
    const response = handle(method, url, body)
    if (method !== 'GET' && response.ok) channel?.postMessage(null)
    return response
  }
}
