/**
 * 서버가 주는 것의 모양. 기준은 서버의 `/api/docs`다. 서버가 바뀌면 여기도 함께 고친다.
 *
 * 서버에 있는 것은 시연, 경기 목록, 점검뿐이다. 나머지는 기능명세서 7장을 보고 화면이 먼저 쓴
 * 초안이고, backend가 API를 만들면 그 형식에 맞춘다. 설명 앞의 `A-05` 같은 것이 7장의 ID다.
 */

export type Scene = 'week_before' | 'day_before' | 'entry' | 'eighth_inning' | 'next_day'

export interface Demo {
  scene: Scene
  now: string
  replay_game: { id: string; home: string; away: string }
}

export interface Forecast {
  attendance: number
  is_overflow: boolean
  overflow: number
  recommended_seats: number
  sentence: string | null
}

export interface GameRef {
  id: string
  start_at: string
  home: string
  away: string
}

export interface Game extends GameRef {
  is_replay: boolean
  forecast: Forecast | null
}

export interface Health {
  database: boolean
  data_source: 'sample' | 'real'
  game_count: number
}

// ---- 여기부터 초안 ----

/** 한 가게는 한 구역이다. 화면에는 그 경기의 홈팀, 원정팀 이름으로 보인다. */
export type Side = 'home' | 'away'

export interface Range {
  min: number
  max: number
}

/** A-05 가게 목록 */
export interface Shop {
  id: string
  name: string
  address: string
  side: Side
}

export interface SeatCount {
  /** 몇 인석인지 */
  size: number
  count: number
}

export interface ReservableShop extends Shop {
  open_seats: SeatCount[]
  min_order: number
  /** 일행이 들어갈 좌석이 있는지. 일행 수를 보내지 않았으면 null */
  can_reserve: boolean | null
}

/** A-05 경기를 주었을 때 */
export interface ShopBoard {
  game: GameRef
  is_accepting: boolean
  /** 이 기기가 이 경기를 이미 예약했는지. 취소한 예약은 세지 않는다. */
  is_reserved: boolean
  party_size: Range
  shops: ReservableShop[]
}

export interface ReservationInput {
  game_id: string
  shop_id: string
  party_size: number
  nickname: string
}

export type ReservationStatus = 'reserved' | 'canceled' | 'seated' | 'paid' | 'no_show'

/** A-08 예약 */
export interface Reservation {
  id: string
  code: string
  qr_value: string
  status: ReservationStatus
  game: GameRef
  shop: Shop
  nickname: string
  party_size: number
  seat_size: number
  can_cancel: boolean
}

/** 이 기기의 노쇼 벌칙(R-RSV-13). 예약의 노쇼와 배정의 풀림을 함께 센다. */
export interface Penalty {
  no_show_count: number
  is_warned: boolean
  /** 정지가 끝나는 때. 정지되지 않았으면 null */
  suspended_until: string | null
  /** 몇 번이면 며칠 정지되는지. 경고에 쓴다. */
  suspension_count: number
  suspension_days: number
}

/** A-09 내 예약 */
export interface MyReservations {
  reservations: Reservation[]
  penalty: Penalty
}

/** A-06 사장님이 보는 예보 */
export interface OwnerForecast extends GameRef {
  is_replay: boolean
  forecast: Forecast & { shop_recommended_seats: number }
}

/** A-07 자리 내놓기 */
export interface Offer {
  game: GameRef
  seats: (SeatCount & { reserved: number })[]
  /** 내놓은 자리를 명으로 센 값 */
  capacity: number
  min_order: number
  /** 최소 주문 금액을 한 번에 올리고 내리는 단위 */
  min_order_step: number
  recommended_seats: number
}

export interface OfferInput {
  seats: SeatCount[]
  min_order: number
}

interface Guest {
  id: string
  code: string
  party_size: number
  /** 사장님이 넣은 음식값. 그대로 결제액이 된다 */
  food_amount: number | null
  can_check_in: boolean
  can_pay: boolean
  /** 오지 않은 손님으로 취소할 수 있는지 */
  can_cancel: boolean
}

export interface ReservationGuest extends Guest {
  status: ReservationStatus
  nickname: string
  seat_size: number
}

export type AssignmentStatus = 'assigned' | 'seated' | 'paid' | 'released'

export interface AssignmentGuest extends Guest {
  status: AssignmentStatus
}

/** A-10 오늘 손님 */
export interface Today {
  game: GameRef | null
  reservations: ReservationGuest[]
  assignments: AssignmentGuest[]
  /** 남은 빈자리(명). 아직 넣지 않았으면 null */
  vacancy: number | null
  can_set_vacancy: boolean
}

/** A-14 배정 */
export interface Assignment {
  id: string
  code: string
  status: AssignmentStatus
  game: GameRef
  shop: Shop
  party_size: number
  hold_until: string
}

export interface WalkIn {
  game: GameRef | null
  /** open 받는 중, before 시작 전, after 끝남, paused 혼잡으로 멈춤 */
  status: 'open' | 'before' | 'after' | 'paused'
  party_size: Range
  assignments: Assignment[]
}

export interface PlaceCongestion {
  place: string
  level: string
}

/** A-16 혼잡. `game_day`는 배정 화면에, `live`는 시연 띠에만 보인다. */
export interface Congestion {
  game_day: PlaceCongestion[]
  live: PlaceCongestion[]
}

export interface ReportNumbers {
  /** 내놓은 자리(명) */
  offered: number
  reserved: number
  seated: number
  /** 착석률(%). 내놓은 자리가 없으면 null */
  occupancy: number | null
  payment_count: number
  payment_amount: number
  walk_in_assigned: number
  walk_in_seated: number
  walk_in_payment_count: number
  walk_in_payment_amount: number
}

/** A-17 경기별 리포트 */
export interface GameReport {
  game: GameRef
  shops: (ReportNumbers & { shop: Shop })[]
  total: ReportNumbers
}

/** A-18 내 가게 리포트 */
export interface ShopReport {
  game: GameRef
  numbers: ReportNumbers
}

/** A-19 달별 골목 흐름. 어떤 값을 낼지는 정해지지 않았다(U-04). 항목의 이름도 서버가 준다. */
export interface StreetFlow {
  month: string
  measures: {
    label: string
    unit: string
    comparisons: {
      label: string
      value: number
      base_label: string
      base_value: number
      /** 비교 상권의 변화를 뺀 차이(%) */
      difference: number
    }[]
  }[]
}
