import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { request } from './client'
import type {
  Assignment,
  AssignmentGuest,
  Congestion,
  Demo,
  Game,
  GameRef,
  GameReport,
  Health,
  MyReservations,
  Offer,
  OfferInput,
  OwnerForecast,
  Reservation,
  ReservationGuest,
  ReservationInput,
  Scene,
  Shop,
  ShopBoard,
  ShopReport,
  StreetFlow,
  Today,
  WalkIn,
} from './types'

export function useDemo() {
  return useQuery({ queryKey: ['demo'], queryFn: () => request<Demo>('GET', '/demo') })
}

export function useGames() {
  return useQuery({ queryKey: ['games'], queryFn: () => request<Game[]>('GET', '/games') })
}

export function useHealth() {
  return useQuery({ queryKey: ['health'], queryFn: () => request<Health>('GET', '/health') })
}

/** 시계가 바뀌면 모든 화면이 새 시각을 따라야 하므로, 받아 둔 것을 전부 다시 받는다. */
function useDemoMutation<T>(mutationFn: (input: T) => Promise<Demo>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: (demo) => {
      queryClient.setQueryData(['demo'], demo)
      return queryClient.invalidateQueries()
    },
  })
}

export function useMoveScene() {
  return useDemoMutation((scene: Scene) => request<Demo>('PUT', '/demo/scene', { scene }))
}

export function useResetDemo() {
  const queryClient = useQueryClient()
  return useDemoMutation(async () => {
    const demo = await request<Demo>('POST', '/demo/reset')
    queryClient.removeQueries({ queryKey: ['mail'] })
    return demo
  })
}

/** 기록이 바뀌면 예약, 빈 좌석, 오늘 손님, 리포트가 함께 바뀐다. 시계와 경기는 그대로다. */
function useRecordMutation<I, O>(mutationFn: (input: I) => Promise<O>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: () =>
      queryClient.invalidateQueries({
        predicate: ({ queryKey }) => queryKey[0] !== 'demo' && queryKey[0] !== 'games',
      }),
  })
}

// ---- 팬 ----

export function useShops() {
  return useQuery({ queryKey: ['shops'], queryFn: () => request<Shop[]>('GET', '/shops') })
}

export function useShopBoard(gameId: string, partySize: number | null) {
  const query = partySize === null ? '' : `?party_size=${partySize}`
  return useQuery({
    queryKey: ['shop-board', gameId, partySize],
    queryFn: () => request<ShopBoard>('GET', `/games/${gameId}/shops${query}`),
    // 일행 수를 바꾸는 동안 목록이 사라졌다 나타나지 않게 한다.
    placeholderData: keepPreviousData,
  })
}

const fetchReservations = () => request<MyReservations>('GET', '/reservations')

export function useReservations() {
  return useQuery({ queryKey: ['reservations'], queryFn: fetchReservations })
}

/** 화면을 옮기기 직전에 예약을 한 번 받아 온다. 따라 해 보기가 가게를 찾을 때 쓴다. */
export function useFetchReservations() {
  const queryClient = useQueryClient()
  return () =>
    queryClient.fetchQuery({
      queryKey: ['reservations'],
      queryFn: fetchReservations,
      retry: false,
      staleTime: 0,
    })
}

export function useReserve() {
  return useRecordMutation((input: ReservationInput) =>
    request<Reservation>('POST', '/reservations', input),
  )
}

export function useCancelReservation() {
  return useRecordMutation((id: string) =>
    request<Reservation>('POST', `/reservations/${id}/cancel`),
  )
}

export function useCongestion() {
  return useQuery({
    queryKey: ['congestion'],
    queryFn: () => request<Congestion>('GET', '/congestion'),
    retry: false,
  })
}

export function useWalkIn() {
  return useQuery({ queryKey: ['walk-in'], queryFn: () => request<WalkIn>('GET', '/walk-in') })
}

export function useAssign() {
  return useRecordMutation((input: { game_id: string; party_size: number }) =>
    request<Assignment>('POST', '/walk-in', input),
  )
}

// ---- 사장님 ----

export function useOwnerForecasts(shopId: string) {
  return useQuery({
    queryKey: ['owner-forecasts', shopId],
    queryFn: () => request<OwnerForecast[]>('GET', `/shops/${shopId}/forecasts`),
  })
}

export function useOffers(shopId: string) {
  return useQuery({
    queryKey: ['offers', shopId],
    queryFn: () => request<Offer[]>('GET', `/shops/${shopId}/offers`),
  })
}

export function useSaveOffer(shopId: string, gameId: string) {
  return useRecordMutation((input: OfferInput) =>
    request<Offer>('PUT', `/shops/${shopId}/offers/${gameId}`, input),
  )
}

export function useToday(shopId: string) {
  return useQuery({
    queryKey: ['today', shopId],
    queryFn: () => request<Today>('GET', `/shops/${shopId}/today`),
  })
}

export function useSetVacancy(shopId: string, gameId: string) {
  return useRecordMutation((count: number) =>
    request<Today>('PUT', `/shops/${shopId}/vacancy`, { game_id: gameId, count }),
  )
}

export type GuestKind = 'reservations' | 'assignments'
type AnyGuest = ReservationGuest | AssignmentGuest

/** 코드를 넣거나 QR을 읽었으면 `code`, 목록에서 눌렀으면 `id`를 보낸다. */
export function useCheckIn(shopId: string, kind: GuestKind) {
  return useRecordMutation((input: { code: string } | { id: string }) =>
    request<AnyGuest>('POST', `/shops/${shopId}/${kind}/check-in`, input),
  )
}

export function usePay(shopId: string, kind: GuestKind) {
  return useRecordMutation(({ id, foodAmount }: { id: string; foodAmount: number }) =>
    request<AnyGuest>('POST', `/shops/${shopId}/${kind}/${id}/payment`, {
      food_amount: foodAmount,
    }),
  )
}

export function useCancelGuest(shopId: string, kind: GuestKind) {
  return useRecordMutation((id: string) =>
    request<AnyGuest>('POST', `/shops/${shopId}/${kind}/${id}/no-show`),
  )
}

export function useShopReports(shopId: string) {
  return useQuery({
    queryKey: ['shop-reports', shopId],
    queryFn: () => request<ShopReport[]>('GET', `/shops/${shopId}/reports`),
  })
}

// ---- 서울시 ----

export function useReportGames() {
  return useQuery({ queryKey: ['reports'], queryFn: () => request<GameRef[]>('GET', '/reports') })
}

export function useReport(gameId: string | undefined) {
  return useQuery({
    queryKey: ['reports', gameId],
    queryFn: () => request<GameReport>('GET', `/reports/${gameId}`),
    enabled: gameId !== undefined,
  })
}

export function useFlowMonths() {
  return useQuery({ queryKey: ['flow'], queryFn: () => request<string[]>('GET', '/street-flow') })
}

export function useFlow(month: string | undefined) {
  return useQuery({
    queryKey: ['flow', month],
    queryFn: () => request<StreetFlow>('GET', `/street-flow/${month}`),
    enabled: month !== undefined,
    placeholderData: keepPreviousData,
  })
}

// ---- 메일 ----

/** 넣은 주소는 이 시연 동안만 기억한다. 가게를 주지 않으면 서울시 화면의 칸이다. */
export function useMailAddress(shopId: string | null) {
  const { data } = useQuery<string>({
    queryKey: ['mail', shopId],
    queryFn: () => Promise.reject(new Error('부르지 않는다')),
    enabled: false,
    gcTime: Infinity,
  })
  return data
}

export function useSaveMail(shopId: string | null) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (email: string) =>
      request<{ email: string }>('PUT', '/mail', { email, shop_id: shopId }),
    onSuccess: ({ email }) => queryClient.setQueryData(['mail', shopId], email),
  })
}
