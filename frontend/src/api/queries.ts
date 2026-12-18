import { keepPreviousData, useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { request } from './client'
import type {
  Cheers,
  Congestion,
  Demo,
  Game,
  GameRef,
  GameReport,
  MyReservations,
  Offer,
  OfferInput,
  OwnerForecast,
  Post,
  PostSummary,
  Reservation,
  ReservationGuest,
  ReservationInput,
  Scene,
  Shop,
  ShopBoard,
  ShopReport,
  Side,
  StreetFlow,
  Talk,
  TalkInput,
  TalkRoom,
  Today,
} from './types'

export function useDemo() {
  return useQuery({ queryKey: ['demo'], queryFn: () => request<Demo>('GET', '/demo') })
}

/** A-04 앞으로 2주의 경기 */
export function useGames() {
  return useQuery({ queryKey: ['games'], queryFn: () => request<Game[]>('GET', '/games') })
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

/** 경기의 가게와 자리. 홈과 관리 화면도 함께 쓴다. */
export function useShopBoard(gameId: string) {
  return useQuery({
    queryKey: ['shop-board', gameId],
    queryFn: () => request<ShopBoard>('GET', `/games/${gameId}/shops`),
    enabled: gameId !== '',
  })
}

/** 입장은 다른 기기에서 확인한다. 티켓을 펴 둔 동안에는 이만큼마다 다시 물어 바로 바뀌게 한다. */
const TICKET_REFRESH = 3_000

export function useReservations({ isWatching = false } = {}) {
  return useQuery({
    queryKey: ['reservations'],
    queryFn: () => request<MyReservations>('GET', '/reservations'),
    refetchInterval: isWatching && TICKET_REFRESH,
  })
}

/** 아직 쓸 일이 남은 예약. 없으면 홈과 예약 탭에서 자리를 차지하지 않는다. */
export function useMyTicket() {
  const { data } = useReservations()
  return data?.reservations.findLast(({ status }) => status === 'reserved' || status === 'seated')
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

/** 서버가 5분마다 새 값을 받는다. 화면을 열어 둔 동안 1분마다 물어 바로 따라간다. */
const LIVE_REFRESH = 60_000

export function useCongestion() {
  return useQuery({
    queryKey: ['congestion'],
    queryFn: () => request<Congestion>('GET', '/congestion'),
    retry: false,
    refetchInterval: LIVE_REFRESH,
  })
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

/** 코드를 넣거나 QR을 읽었으면 `code`, 목록에서 눌렀으면 `id`를 보낸다. */
/** 다른 폰의 QR을 읽으면 그 폰의 시연으로 이어져 시계와 경기까지 바뀐다. 그래서 전부 다시 받는다. */
export function useCheckIn(shopId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { code: string } | { id: string }) =>
      request<ReservationGuest>('POST', `/shops/${shopId}/reservations/check-in`, input),
    onSuccess: () => queryClient.invalidateQueries(),
  })
}

export function usePay(shopId: string) {
  return useRecordMutation(({ id, foodAmount }: { id: string; foodAmount: number }) =>
    request<ReservationGuest>('POST', `/shops/${shopId}/reservations/${id}/payment`, {
      food_amount: foodAmount,
    }),
  )
}

export function useCancelGuest(shopId: string) {
  return useRecordMutation((id: string) =>
    request<ReservationGuest>('POST', `/shops/${shopId}/reservations/${id}/no-show`),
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

/** 여러 달을 한 그림에 놓을 때. 받지 못한 달은 빠진다. */
export function useFlows(months: string[]) {
  return useQueries({
    queries: months.map((month) => ({
      queryKey: ['flow', month],
      queryFn: () => request<StreetFlow>('GET', `/street-flow/${month}`),
    })),
    combine: (results) => results.flatMap(({ data }) => data ?? []),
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

// ---- 커뮤니티 ----

export function usePosts() {
  return useQuery({ queryKey: ['posts'], queryFn: () => request<PostSummary[]>('GET', '/posts') })
}

export function usePost(postId: string) {
  return useQuery({
    queryKey: ['posts', postId],
    queryFn: () => request<Post>('GET', `/posts/${postId}`),
  })
}

/** 바뀐 글을 바로 그리고 목록은 다시 받는다. */
function usePostMutation<I>(mutationFn: (input: I) => Promise<Post>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: (post) => {
      queryClient.setQueryData(['posts', post.id], post)
      return queryClient.invalidateQueries({ queryKey: ['posts'], exact: true })
    },
  })
}

export function useWritePost() {
  return usePostMutation((input: { title: string; body: string }) =>
    request<Post>('POST', '/posts', input),
  )
}

export function useLikePost(postId: string) {
  return usePostMutation((isLiked: boolean) =>
    request<Post>('PUT', `/posts/${postId}/like`, { is_liked: isLiked }),
  )
}

export function useComment(postId: string) {
  return usePostMutation((input: { body: string; parent_id: string | null }) =>
    request<Post>('POST', `/posts/${postId}/comments`, input),
  )
}

export function useTalks() {
  return useQuery({ queryKey: ['talks'], queryFn: () => request<TalkRoom[]>('GET', '/talks') })
}

const TALK_REFRESH = 3000

/** 방에 있는 동안 새 말을 계속 받아 온다. */
export function useTalk(roomId: string) {
  return useQuery({
    queryKey: ['talks', roomId],
    queryFn: () => request<Talk>('GET', `/talks/${roomId}`),
    refetchInterval: TALK_REFRESH,
  })
}

export function useSendMessage(roomId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: TalkInput) => request<Talk>('POST', `/talks/${roomId}/messages`, input),
    onSuccess: (talk) => {
      queryClient.setQueryData(['talks', roomId], talk)
    },
  })
}

export function useCheers(gameId: string) {
  return useQuery({
    queryKey: ['cheers', gameId],
    queryFn: () => request<Cheers>('GET', `/cheers/${gameId}`),
    enabled: gameId !== '',
  })
}

/** 다른 팀을 누르면 표가 옮겨 간다. 늘어나지 않는다. */
export function useCheer(gameId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (side: Side) => request<Cheers>('PUT', `/cheers/${gameId}`, { side }),
    onSuccess: (cheers) => queryClient.setQueryData(['cheers', gameId], cheers),
  })
}
