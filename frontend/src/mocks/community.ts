/**
 * 커뮤니티의 가짜 서버. 서버에 커뮤니티 API가 없을 때 이것만 따로 켤 수 있다.
 * 다른 방문자의 글과 대화는 모두 지어낸 것이다. 방문자가 쓴 것은 이 탭에만 두고 초기화하면 지운다.
 */
import type {
  Cheers,
  Comment,
  Demo,
  Inning,
  Post,
  PostSummary,
  Side,
  Talk,
  TalkInput,
  TalkMember,
  TalkMessage,
  TalkRoom,
} from '../api/types'
import type { Extra } from '../api/ready'
import rawGames from '../../../data/games.json'
import { nameAt, readFan } from '../lib/fan'
import { parseNamed } from '../lib/teams'
import { Failure } from './failure'
import { CHEERS, INNINGS, LINES, OTHER_GAMES, POSTS, REACTIONS, SCORES } from './community-samples'

const gameData = parseNamed(JSON.stringify(rawGames)) as typeof rawGames

const STORAGE_KEY = 'golmok-community-3'
const MINUTE = 60_000
const TWO_WEEKS = 14 * 24 * 60 * MINUTE
/** 들어갔을 때 이미 오간 말의 수와, 그 뒤로 새 말이 올라오는 간격 */
const SHOWN_FIRST = 14
const TALK_INTERVAL = 3200

interface WrittenComment {
  id: string
  postId: string
  parentId: string | null
  body: string
  at: number
}

interface TalkState {
  openedAt: number
  messages: (TalkInput & { id: string; sentAt: number; at: number })[]
}

/** 글과 대화를 만들 때 따르는 것. 서버를 쓰면 서버의 것이다. */
interface World {
  demo: Demo
  /** 재생 경기의 이닝별 점수. 받지 못했으면 null */
  innings: Inning[] | null
}

interface State {
  sequence: number
  posts: { id: string; title: string; body: string; at: number }[]
  comments: WrittenComment[]
  liked: string[]
  talks: Record<string, TalkState>
  /** 경기마다 내가 응원한 팀 */
  cheers: Record<string, Side>
}

const INITIAL: State = { sequence: 0, posts: [], comments: [], liked: [], talks: {}, cheers: {} }

function load(): State {
  const saved = sessionStorage.getItem(STORAGE_KEY)
  return saved ? (JSON.parse(saved) as State) : structuredClone(INITIAL)
}

export function resetCommunity() {
  sessionStorage.removeItem(STORAGE_KEY)
}

function seoulIso(time: number): string {
  return `${new Date(time + 9 * 60 * MINUTE).toISOString().slice(0, 19)}+09:00`
}

function phaseOf({ scene }: Demo): TalkRoom['status'] {
  return scene === 'in_game' ? 'playing' : scene === 'next_day' ? 'after' : 'before'
}

// ---- 게시글 ----

/** 미리 넣어 둔 글은 지금 장면에서 몇 분 전인지로 적어, 어느 장면에서나 방금 오간 글처럼 보인다. */
function allPosts(state: State, demo: Demo) {
  const now = Date.parse(demo.now)
  const phase = phaseOf(demo) === 'before' ? 'before' : 'game'
  const seeds = POSTS.filter((post) => post.phase === phase).map((post) => ({
    id: post.id,
    title: post.title,
    body: post.body,
    at: now - post.minutesAgo * MINUTE,
    likes: post.likes,
    isMine: false,
    comments: post.comments.flatMap(({ who, text, minutesAgo, replies = [] }, i) => {
      const id = `${post.id}-${i}`
      return [
        { id, parentId: null as string | null, who, body: text, at: now - minutesAgo * MINUTE },
        ...replies.map((reply, j) => ({
          id: `${id}-${j}`,
          parentId: id as string | null,
          who: reply.who,
          body: reply.text,
          at: now - reply.minutesAgo * MINUTE,
        })),
      ]
    }),
  }))
  const mine = state.posts.map((post) => ({ ...post, likes: 0, isMine: true, comments: [] as (typeof seeds)[number]['comments'] }))
  return [...mine, ...seeds]
    .map((post) => ({
      ...post,
      comments: [
        ...post.comments,
        ...state.comments
          .filter(({ postId }) => postId === post.id)
          .map(({ id, parentId, body, at }) => ({ id, parentId, who: post.isMine ? 'op' : 'me', body, at })),
      ],
    }))
    .toSorted((a, b) => b.at - a.at)
}

function summary(post: ReturnType<typeof allPosts>[number], state: State): PostSummary {
  const isLiked = state.liked.includes(post.id)
  return {
    id: post.id,
    title: post.title,
    body: post.body,
    created_at: seoulIso(post.at),
    like_count: post.likes + (isLiked ? 1 : 0),
    is_liked: isLiked,
    comment_count: post.comments.length,
  }
}

function detail(id: string, state: State, demo: Demo): Post {
  const post = allPosts(state, demo).find((item) => item.id === id)
  if (!post) throw new Failure(404, '없는 글이에요.')

  // 글쓴이가 아닌 사람은 처음 나온 순서대로 번호를 붙인다.
  const names = new Map([['op', '글쓴이']])
  for (const { who } of post.comments) {
    if (!names.has(who)) names.set(who, `익명${names.size}`)
  }
  const view = ({ id: commentId, who, body, at }: (typeof post.comments)[number]) => ({
    id: commentId,
    author: names.get(who)!,
    body,
    created_at: seoulIso(at),
  })
  const comments: Comment[] = post.comments
    .filter(({ parentId }) => parentId === null)
    .map((comment) => ({
      ...view(comment),
      replies: post.comments.filter(({ parentId }) => parentId === comment.id).map(view),
    }))
  return { ...summary(post, state), comments }
}

// ---- 오픈톡 ----

/** 재생 경기가 맨 앞이고, 같은 날 다른 구장의 경기와 앞으로의 잠실 경기가 시간 순서로 온다. */
function rooms({ demo, innings }: Pick<World, 'demo' | 'innings'>): TalkRoom[] {
  const { id, home, away } = demo.replay_game
  const start_at = gameData.games.find((game) => game.id === id)?.start_at ?? demo.now
  const status = phaseOf(demo)
  const room = (index: number, game: TalkRoom['game'], place: string) => ({
    game,
    place,
    online_count: peopleIn(index, game.home, game.away).length + (readFan() ? 1 : 0),
  })
  const elsewhere = OTHER_GAMES.filter(({ home: a, away: b }) =>
    [a, b].every((team) => team !== home && team !== away),
  ).map(({ place, ...game }, i) => ({
    ...room(i + 1, { id: `${id}-${i + 1}`, start_at, ...game }, place),
    status,
    innings: null,
    inning: status === 'playing' ? SCORES[i].inning : null,
    score: status === 'before' ? null : SCORES[i].score,
  }))
  const now = Date.parse(demo.now)
  const coming = gameData.games
    .filter((game) => game.id !== id)
    // 장면의 시각이 그날 경기의 시작과 같을 수 있다. 경기 고르기에 나오므로 방도 있어야 한다.
    .filter((game) => Date.parse(game.start_at) >= now && Date.parse(game.start_at) <= now + TWO_WEEKS)
    .map((game, i) => ({
      ...room(i + 5, { id: game.id, start_at: game.start_at, home: game.home, away: game.away }, '잠실'),
      status: 'before' as const,
      innings: null,
      inning: null,
      score: null,
    }))
  return [
    { ...room(0, { id, start_at, home, away }, '잠실'), status, innings, inning: null, score: null },
    ...[...elsewhere, ...coming].toSorted((x, y) => Date.parse(x.game.start_at) - Date.parse(y.game.start_at)),
  ]
}

/** 방마다 다른 사람이 들어와 있다. 모두 뽑은 별명을 쓰고, 두 팀을 섞어 응원한다. */
function peopleIn(roomIndex: number, home: string, away: string): TalkMember[] {
  const count = roomIndex === 0 ? 26 : Math.max(4, 19 - roomIndex * 2)
  return Array.from({ length: count }, (_, i) => ({
    name: nameAt(roomIndex * 29 + i),
    team: i % 3 === 1 ? away : home,
    is_me: false,
  }))
}

function talk(roomId: string, state: State, world: World): Talk {
  const { demo } = world
  const fan = readFan()
  const list = rooms(world)
  const index = list.findIndex(({ game }) => game.id === roomId)
  if (index < 0) throw new Failure(404, '없는 방이에요.')

  const room = list[index]
  const { home, away } = room.game
  const { openedAt, messages } = (state.talks[roomId] ??= { openedAt: Date.now(), messages: [] })
  const people = peopleIn(index, home, away)
  const now = Date.parse(demo.now)
  const say = (person: number, text: string) => {
    const { name, team } = people[person % people.length]
    return {
      name,
      team,
      text: text.replaceAll('{홈}', home).replaceAll('{원정}', away),
      is_mine: false,
    }
  }
  const mine = messages.map(({ at, sentAt, ...message }) => ({
    ...message,
    name: fan?.name ?? '팬',
    team: fan?.team ?? null,
    is_mine: true,
    sent_at: message.number === null ? seoulIso(sentAt) : null,
    at,
  }))

  return {
    room,
    members: fan ? [{ ...fan, is_me: true }, ...people] : people,
    messages:
      room.innings && room.status === 'playing'
        ? byHalf(say, mine)
        : [...lines(room.status, openedAt, now, say), ...mine].toSorted((a, b) => a.at - b.at),
  }
}

type Say = (person: number, text: string) => Pick<TalkMessage, 'name' | 'team' | 'text' | 'is_mine'>

/** 재생 경기의 반응을 모두 준다. 어느 회까지 보일지는 화면이 고른다. 내 글은 쓴 회의 끝에 넣는다. */
function byHalf(say: Say, mine: TalkMessage[]): TalkMessage[] {
  return REACTIONS.flatMap(([number, half, texts]) => [
    ...texts.map(([person, text], i) => ({
      id: `${number}-${half}-${i}`,
      ...say(person, text),
      number,
      half,
      sent_at: null,
    })),
    ...mine.filter((message) => message.number === number && message.half === half),
  ])
}

function lines(status: TalkRoom['status'], openedAt: number, now: number, say: Say) {
  const all = LINES[status]
  const shown = Math.min(all.length, SHOWN_FIRST + Math.floor((Date.now() - openedAt) / TALK_INTERVAL))
  return all.slice(0, shown).map(([person, text], i) => ({
    id: `line-${i}`,
    ...say(person, text),
    number: null,
    half: null,
    sent_at: seoulIso(now - Math.max(0, SHOWN_FIRST - i) * 25_000),
    at: openedAt + (i - SHOWN_FIRST + 1) * TALK_INTERVAL,
  }))
}

// ---- 응원 ----

/** 경기가 가까워질수록 응원이 모인다. */
const CHEER_PACE: Record<Demo['scene'], number> = {
  week_before: 1,
  day_before: 1.6,
  entry: 2.3,
  in_game: 3.1,
  next_day: 3.4,
}

/** 홈팀이 앞서거나 뒤지는 수. 장면마다 1위가 바뀐다. */
const HOME_LEAD: Record<Demo['scene'], number> = {
  week_before: 0,
  day_before: -4,
  entry: 3,
  in_game: -2,
  next_day: 6,
}

/** 다른 사람의 응원에 내 것 하나를 더한다. */
function cheers(gameId: string, state: State, { demo }: World): Cheers {
  const game = gameData.games.find(({ id }) => id === gameId)
  if (!game) throw new Failure(404, '없는 경기예요.')
  const mine = state.cheers[gameId] ?? null
  // 재생 경기가 아니면 아직 먼 경기라 적게 모였다.
  const share = (gameId === demo.replay_game.id ? 0.1 : 0.03) * CHEER_PACE[demo.scene]
  const count = (side: Side) =>
    Math.round((CHEERS[game[side]] ?? 900) * share) +
    (side === 'home' ? HOME_LEAD[demo.scene] : 0) +
    Number(mine === side)
  const added = (team: string) =>
    Object.entries(state.cheers).filter(
      ([id, side]) => gameData.games.find((item) => item.id === id)?.[side] === team,
    ).length
  const { id, start_at, home, away } = game
  return {
    game: { id, start_at, home, away },
    home: count('home'),
    away: count('away'),
    mine,
    ranking: Object.entries(CHEERS)
      .map(([team, base]) => ({ team, count: base + added(team) }))
      .toSorted((a, b) => b.count - a.count),
  }
}

// ---- 주소마다 할 일 ----

type Handler = (params: string[], state: State, world: World, body: never) => unknown

const ROUTES: [method: string, pattern: RegExp, handler: Handler][] = [
  ['GET', /^\/posts$/, (_, state, { demo }) => allPosts(state, demo).map((post) => summary(post, state))],
  [
    'POST',
    /^\/posts$/,
    (_, state, { demo }, body: { title: string; body: string }) => {
      const id = `mine-${++state.sequence}`
      state.posts.push({ id, title: body.title, body: body.body, at: Date.parse(demo.now) })
      return detail(id, state, demo)
    },
  ],
  ['GET', /^\/posts\/([^/]+)$/, ([id], state, { demo }) => detail(id, state, demo)],
  [
    'PUT',
    /^\/posts\/([^/]+)\/like$/,
    ([id], state, { demo }, body: { is_liked: boolean }) => {
      state.liked = state.liked.filter((item) => item !== id)
      if (body.is_liked) state.liked.push(id)
      return detail(id, state, demo)
    },
  ],
  [
    'POST',
    /^\/posts\/([^/]+)\/comments$/,
    ([postId], state, { demo }, body: { body: string; parent_id: string | null }) => {
      const comment = { id: `c-${++state.sequence}`, postId, parentId: body.parent_id, body: body.body }
      state.comments.push({ ...comment, at: Date.parse(demo.now) })
      return detail(postId, state, demo)
    },
  ],
  ['GET', /^\/talks$/, (_, __, world) => rooms(world)],
  ['GET', /^\/talks\/([^/]+)$/, ([id], state, world) => talk(id, state, world)],
  [
    'POST',
    /^\/talks\/([^/]+)\/messages$/,
    ([id], state, world, { text, number, half }: TalkInput) => {
      talk(id, state, world)
      const sentAt = Date.parse(world.demo.now)
      state.talks[id].messages.push({ id: `m-${++state.sequence}`, sentAt, at: Date.now(), text, number, half })
      return talk(id, state, world)
    },
  ],
  ['GET', /^\/cheers\/([^/]+)$/, ([id], state, world) => cheers(id, state, world)],
  [
    'PUT',
    /^\/cheers\/([^/]+)$/,
    ([id], state, world, { side }: { side: Side }) => {
      state.cheers[id] = side
      return cheers(id, state, world)
    },
  ],
]

export function isCommunityPath(path: string, names: Extra[] = ['posts', 'talks', 'cheers']): boolean {
  return names.some((name) => path === `/${name}` || path.startsWith(`/${name}/`))
}

export function handleCommunity(
  method: string,
  path: string,
  { innings = INNINGS, ...world }: Omit<World, 'innings'> & { innings?: Inning[] | null },
  body: unknown,
): Response {
  const state = load()
  for (const [routeMethod, pattern, handler] of ROUTES) {
    const match = routeMethod === method && pattern.exec(path)
    if (!match) continue
    try {
      const result = handler(match.slice(1), state, { ...world, innings }, body as never)
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state))
      return Response.json(result)
    } catch (error) {
      if (!(error instanceof Failure)) throw error
      return Response.json({ detail: error.message }, { status: error.status })
    }
  }
  return Response.json({ detail: 'Not Found' }, { status: 404 })
}

/** A-23이 주는 글. 응원팀과 시각은 없다. */
type ChatMessage = Pick<TalkMessage, 'id' | 'name' | 'text' | 'is_mine' | 'number' | 'half'>

/**
 * 나머지는 서버를 쓰고, 서버에 없는 것만 여기에서 답한다. 시각과 경기는 서버의 것을 따른다.
 * `hasLive`면 재생 경기의 이닝 점수와 채팅도 서버의 것을 쓴다.
 */
export function installCommunity({ missing, hasLive }: { missing: Extra[]; hasLive: boolean }) {
  const realFetch = globalThis.fetch
  // 오픈톡은 몇 초마다 다시 부른다. 그때마다 서버에 묻지 않도록, 기록이 바뀔 때까지 받아 둔 것을 쓴다.
  let known: (Omit<World, 'innings'> & { innings?: Inning[] | null }) | undefined

  async function ask(): Promise<Response | NonNullable<typeof known>> {
    const demo = await realFetch('/api/demo')
    if (!demo.ok) return demo
    const world = { demo: parseNamed(await demo.text()) as Demo }
    if (!hasLive) return world
    const response = await realFetch(`/api/games/${world.demo.replay_game.id}/innings`)
    const innings = response.ok ? ((await response.json()) as { innings: Inning[] }).innings : null
    return { ...world, innings }
  }

  globalThis.fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input, location.origin)
    const path = decodeURIComponent(url.pathname.replace(/^\/api/, ''))
    const method = init?.method ?? 'GET'
    if (!url.pathname.startsWith('/api/') || !isCommunityPath(path, missing)) {
      if (method === 'POST' && path === '/demo/reset') resetCommunity()
      const response = await realFetch(input, init)
      if (method !== 'GET') known = undefined
      return response
    }
    if (!known) {
      const answer = await ask()
      if (answer instanceof Response) return answer
      known = answer
    }
    const { id } = known.demo.replay_game
    if (hasLive && known.demo.scene === 'in_game' && (path === `/talks/${id}` || path.startsWith(`/talks/${id}/`))) {
      const chat = `/api/games/${id}/chat`
      if (method === 'POST') {
        // 서버는 회를 꼭 받는다. 이닝별 점수가 없어 지금 회를 모르면 1회초로 보낸다.
        const { text, number, half } = JSON.parse(init?.body as string) as TalkInput
        const body = JSON.stringify({ text, number: number ?? 1, half: half ?? 'top' })
        const sent = await realFetch(chat, { ...init, body })
        if (!sent.ok) return sent
      }
      const response = await realFetch(chat)
      if (!response.ok) return response
      const { messages } = (await response.json()) as { messages: ChatMessage[] }
      const fan = readFan()
      const room = (await handleCommunity('GET', `/talks/${id}`, known, undefined).json()) as Talk
      return Response.json({
        ...room,
        // 내 글에는 이 브라우저의 별명과 응원팀을 붙인다. 서버에는 번호표로 남는다.
        messages: messages.map((message) => ({
          ...message,
          name: message.is_mine ? (fan?.name ?? message.name) : message.name,
          team: message.is_mine ? (fan?.team ?? null) : null,
          sent_at: null,
        })),
      })
    }
    const body = typeof init?.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined
    return handleCommunity(method, path, known, body)
  }
}
