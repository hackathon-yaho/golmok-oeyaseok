/**
 * 서버가 주는 것의 모양. 기준은 서버의 `/api/docs`다. 서버가 바뀌면 여기도 함께 고친다.
 *
 * `?`가 붙은 칸은 서버에 아직 없어 화면이 없을 때도 동작한다. 커뮤니티의 오픈톡 방 목록과 응원은 아직 없다.
 * 설명 앞의 `A-05` 같은 것은 기능명세서 7장의 ID다.
 */

export type Scene = 'week_before' | 'day_before' | 'entry' | 'in_game' | 'next_day'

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
  /** 업종. 인허가 정보의 업태 그대로다 */
  category: string
  address: string
  lat: number
  lng: number
  side: Side
}

export interface SeatCount {
  /** 몇 인석인지 */
  size: number
  count: number
}

export interface ReservableShop extends Shop {
  open_seats: SeatCount[]
  /** 일행이 들어갈 좌석이 있는지. 일행 수를 보내지 않았으면 null */
  can_reserve: boolean | null
  /** 사장님이 내놓은 좌석 */
  offered_seats: SeatCount[]
  /** 지금 앉아 있는 손님(명). 경기 중에 어느 팀 팬이 얼마나 있는지 보인다 */
  seated: number
}

/** A-05 경기를 주었을 때 */
export interface ShopBoard {
  game: GameRef
  is_accepting: boolean
  /** 이 기기에 아직 입장하지 않은 예약이 있는지 */
  is_reserved: boolean
  party_size: Range
  shops: ReservableShop[]
  /** 지금 예약하면 언제까지 입장해야 하는지. 예약을 받지 않으면 null */
  arrive_by: string | null
}

export interface ReservationInput {
  game_id: string
  shop_id: string
  party_size: number
  /** 팬이 고른 좌석 종류(R-RSV-04) */
  seat_size: number
  /** 응원하는 팀 */
  cheering: Side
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
  party_size: number
  seat_size: number
  can_cancel: boolean
  /** 번호표. 가게마다, 경기마다 1번부터다(R-RSV-03) */
  number: number
  /** 입장해야 하는 때. 지나면 사장님이 노쇼로 처리할 수 있다(R-RSV-09) */
  arrive_by: string
  /** 예약할 때 고른 응원팀 */
  cheering: Side | null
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
  recommended_seats: number
}

export interface OfferInput {
  seats: SeatCount[]
}

interface Guest {
  id: string
  code: string
  party_size: number
  /** 사장님이 넣은 음식값. 그대로 결제액이 된다 */
  food_amount: number | null
  can_check_in: boolean
  can_pay: boolean
  /** 입장해야 하는 때가 지나 노쇼로 처리할 수 있는지 */
  can_cancel: boolean
}

export interface ReservationGuest extends Guest {
  status: ReservationStatus
  seat_size: number
  /** 번호표. 사장님은 이 번호로 손님을 부른다 */
  number: number
  arrive_by: string
}

/** A-10 오늘 손님 */
export interface Today {
  game: GameRef | null
  reservations: ReservationGuest[]
}

export interface PlaceCongestion {
  place: string
  level: string
}

/** A-16 혼잡. `game_day`는 경기가 시작한 뒤의 예약 탭에, `live`는 시연 시계에만 보인다. */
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

// ---- 커뮤니티. 문서에 아직 없는 기능이라 화면이 먼저 쓴 초안이다 ----

export interface PostSummary {
  id: string
  title: string
  body: string
  created_at: string
  like_count: number
  is_liked: boolean
  comment_count: number
}

interface CommentBase {
  id: string
  /** 글쓴이, 익명1처럼 글마다 붙는 이름 */
  author: string
  body: string
  created_at: string
}

export interface Comment extends CommentBase {
  /** 답글은 한 단계까지다 */
  replies: CommentBase[]
}

export interface Post extends PostSummary {
  comments: Comment[]
}

/** 한 회의 점수. 이긴 홈팀이 치르지 않은 마지막 말은 null */
export interface Inning {
  number: number
  away: number
  home: number | null
}

export interface TalkRoom {
  game: GameRef
  /** 구장이 있는 곳 */
  place: string
  status: 'before' | 'playing' | 'after'
  /** A-22 이닝별 점수. 재생 경기에만 있고, 화면이 한 회씩 펼친다(R-LIVE-01) */
  innings: Inning[] | null
  /** 이닝별 점수가 없는 경기의 지금 회와 점수 */
  inning: string | null
  score: { home: number; away: number } | null
  online_count: number
}

export interface TalkMember {
  /** 번호표, '팬', 또는 이 브라우저에만 둔 별명(R-LIVE-02) */
  name: string
  team: string | null
  is_me: boolean
}

export interface TalkMessage {
  id: string
  name: string
  team: string | null
  text: string
  is_mine: boolean
  /** 글이 올라온 회. 펼친 회까지의 글만 보인다. 회와 상관없는 글이면 null */
  number: number | null
  half: 'top' | 'bottom' | null
  /** 글이 올라온 때. 회가 있으면 null */
  sent_at: string | null
}

/** A-23 채팅 */
export interface Talk {
  room: TalkRoom
  members: TalkMember[]
  messages: TalkMessage[]
}

export type TalkInput = Pick<TalkMessage, 'text' | 'number' | 'half'>

/** 경기 하나의 응원. 한 사람이 한 경기에 한 번만 센다 */
export interface Cheers {
  game: GameRef
  home: number
  away: number
  /** 내가 응원한 팀. 아직이면 null */
  mine: Side | null
  /** 구단마다 모인 응원. 많은 구단이 앞이다 */
  ranking: { team: string; count: number }[]
}
