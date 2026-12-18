/** 커뮤니티 화면을 보려고 지어낸 글, 대화, 점수. 실제 경기나 사람의 것이 아니다. */
import type { Inning } from '../api/types'

interface SampleReply {
  /** 같은 글 안에서 사람을 가르는 이름. `op`은 글쓴이다. 화면에는 익명1처럼 보인다. */
  who: string
  text: string
  minutesAgo: number
}

interface SamplePost {
  id: string
  /** 경기 전에 보일 글인지, 경기가 시작한 뒤에 보일 글인지 */
  phase: 'before' | 'game'
  title: string
  body: string
  minutesAgo: number
  likes: number
  comments: (SampleReply & { replies?: SampleReply[] })[]
}

export const POSTS: SamplePost[] = [
  {
    id: 'p1',
    phase: 'before',
    title: '혼자 가도 괜찮을까요',
    body: '같이 가기로 한 친구가 못 온대서요. 혼자 보러 가는 분 계세요?',
    minutesAgo: 6,
    likes: 14,
    comments: [
      {
        who: 'a',
        text: '저 지난번에 혼자 갔는데 옆 테이블이랑 같이 봤어요',
        minutesAgo: 5,
        replies: [
          { who: 'op', text: '오 다행이다 용기 낼게요', minutesAgo: 4 },
          { who: 'a', text: '유니폼 입고 가면 바로 친해져요', minutesAgo: 3 },
        ],
      },
      { who: 'b', text: '저도 혼자 가요 반가워요', minutesAgo: 2 },
    ],
  },
  {
    id: 'p2',
    phase: 'before',
    title: 'TV 잘 보이는 자리 아는 분',
    body: '구석에 앉으면 화면이 안 보일까 봐요.',
    minutesAgo: 23,
    likes: 9,
    comments: [
      {
        who: 'a',
        text: '일찍 가서 벽 쪽 말고 가운데 달라고 하세요',
        minutesAgo: 20,
        replies: [{ who: 'op', text: '감사합니다', minutesAgo: 18 }],
      },
    ],
  },
  {
    id: 'p3',
    phase: 'before',
    title: '예매 오픈 3분 만에 매진 실화인가요',
    body: '대기 순번 보고 바로 포기했습니다. 골목에서 봅시다.',
    minutesAgo: 52,
    likes: 41,
    comments: [
      { who: 'a', text: '저는 들어가지도 못했어요', minutesAgo: 50 },
      { who: 'b', text: '골목이 더 재밌어요 진짜로', minutesAgo: 44, replies: [{ who: 'c', text: '인정', minutesAgo: 40 }] },
    ],
  },
  {
    id: 'p4',
    phase: 'before',
    title: '아이랑 같이 가도 되나요',
    body: '초등학생이에요. 너무 늦지 않게 나오려고요.',
    minutesAgo: 95,
    likes: 7,
    comments: [{ who: 'a', text: '분식집 쪽이 아이랑 가기 편했어요', minutesAgo: 88 }],
  },
  {
    id: 'p5',
    phase: 'before',
    title: '끝나고 지하철 많이 붐비나요',
    body: '',
    minutesAgo: 160,
    likes: 5,
    comments: [{ who: 'a', text: '30분만 더 앉아 있다 나오면 한산해요', minutesAgo: 150 }],
  },
  {
    id: 'p6',
    phase: 'before',
    title: '유니폼 입고 가도 안 이상하죠?',
    body: '처음 가 보는데 다들 입고 오시는지 궁금해요. 원정팀 유니폼이라 조금 걱정되기도 하고요. 구역이 나뉘어 있다고는 들었는데 옆 가게랑 가까우면 분위기가 어떤지 아시는 분 계신가요?',
    minutesAgo: 210,
    likes: 22,
    comments: [{ who: 'a', text: '당연하죠 반쯤은 입고 와요', minutesAgo: 200 }],
  },
  {
    id: 'p7',
    phase: 'before',
    title: '4명인데 2인석 두 개로 나눠 앉아 보신 분',
    body: '4인석이 매진이라서요.',
    minutesAgo: 260,
    likes: 6,
    comments: [{ who: 'a', text: '저흰 그냥 다른 가게 4인석으로 갔어요', minutesAgo: 250 }],
  },
  {
    id: 'p8',
    phase: 'before',
    title: '비 오면 어떻게 되나요',
    body: '우천 취소되면 예약도 같이 없어지는 건지 궁금합니다.',
    minutesAgo: 320,
    likes: 11,
    comments: [{ who: 'a', text: '취소되면 저도 안 갈 것 같아요', minutesAgo: 300 }],
  },
  {
    id: 'g1',
    phase: 'game',
    title: '방금 그거 세이프 아니에요?',
    body: '우리 테이블 지금 난리 났어요',
    minutesAgo: 2,
    likes: 33,
    comments: [
      {
        who: 'a',
        text: '발이 먼저 닿았어요 무조건',
        minutesAgo: 2,
        replies: [
          { who: 'op', text: '그쵸 저만 그렇게 본 거 아니죠', minutesAgo: 1 },
          { who: 'b', text: '느린 화면 보면 아웃 같기도 해요', minutesAgo: 1 },
        ],
      },
      { who: 'c', text: '심장 떨려서 못 보겠다', minutesAgo: 1 },
    ],
  },
  {
    id: 'g2',
    phase: 'game',
    title: '옆 가게에서 함성이 먼저 들려요',
    body: '화면이 몇 초 느린가 봐요. 홈런을 귀로 먼저 알았습니다.',
    minutesAgo: 11,
    likes: 58,
    comments: [
      { who: 'a', text: '스포일러 골목이네요', minutesAgo: 10, replies: [{ who: 'op', text: '이제 함성 나면 기대하면서 봐요', minutesAgo: 9 }] },
      { who: 'b', text: '저희 가게도 그래요', minutesAgo: 7 },
    ],
  },
  {
    id: 'g3',
    phase: 'game',
    title: '끝나고 한 잔 더 하실 분',
    body: '두 명이에요. 이기든 지든 갑니다.',
    minutesAgo: 26,
    likes: 12,
    comments: [{ who: 'a', text: '저희도 두 명이에요!', minutesAgo: 21 }],
  },
  {
    id: 'g4',
    phase: 'game',
    title: '사장님이 응원가를 다 아세요',
    body: '서빙하시다가 같이 부르심',
    minutesAgo: 48,
    likes: 76,
    comments: [
      { who: 'a', text: '어디예요 저도 갈래요', minutesAgo: 45 },
      { who: 'b', text: '그 가게 저도 알 것 같아요', minutesAgo: 39 },
    ],
  },
  {
    id: 'g5',
    phase: 'game',
    title: '치킨 나오자마자 홈런',
    body: '닭다리 들고 만세 했습니다. 옆 테이블 분들 죄송해요. 양념이 조금 튀었는데 다들 웃어 주셔서 감사했습니다. 다음에 또 봬요.',
    minutesAgo: 63,
    likes: 91,
    comments: [{ who: 'a', text: '그 옆 테이블이 저희예요 ㅋㅋㅋ', minutesAgo: 60 }],
  },
  {
    id: 'g6',
    phase: 'game',
    title: '화장실 다녀온 사이에 점수 났어요',
    body: '왜 꼭 그럴 때만',
    minutesAgo: 80,
    likes: 47,
    comments: [{ who: 'a', text: '저는 주문하러 간 사이에요', minutesAgo: 77 }],
  },
]

/** 같은 시각에 다른 구장에서 하는 경기 */
export const OTHER_GAMES = [
  { home: '삼성', away: '두산', place: '대구' },
  { home: 'NC', away: '롯데', place: '창원' },
  { home: 'SSG', away: '한화', place: '인천' },
  { home: '키움', away: 'KT', place: '고척' },
]

export const SCORES = [
  { inning: '6회말', score: { home: 2, away: 5 } },
  { inning: '7회말', score: { home: 1, away: 1 } },
  { inning: '6회초', score: { home: 7, away: 2 } },
  { inning: '7회초', score: { home: 0, away: 3 } },
]

/** 재생 경기의 이닝별 점수. 백에 A-22가 생기면 실제 점수로 바뀐다. */
export const INNINGS: Inning[] = [
  { number: 1, away: 0, home: 1 },
  { number: 2, away: 1, home: 0 },
  { number: 3, away: 0, home: 0 },
  { number: 4, away: 0, home: 0 },
  { number: 5, away: 2, home: 0 },
  { number: 6, away: 0, home: 2 },
  { number: 7, away: 0, home: 0 },
  { number: 8, away: 1, home: 0 },
  { number: 9, away: 0, home: 2 },
]

type Line = [person: number, text: string]

/** 재생 경기의 회마다 올라올 반응. 점수가 난 회에 많다. 셋에 하나(1, 4, 7…)는 원정팀 팬이다. */
export const REACTIONS: [number: number, half: 'top' | 'bottom', lines: Line[]][] = [
  [1, 'top', [[0, '시작했다'], [1, '오늘 다들 어디서 보세요']]],
  [1, 'bottom', [[3, '와 {홈} 선취점'], [5, '시작부터 좋다'], [7, '아직 1회예요 {원정} 괜찮아']]],
  [2, 'top', [[7, '{원정} 바로 따라간다'], [2, '벌써 동점'], [9, '오늘 점수 많이 나겠는데요']]],
  [2, 'bottom', [[4, '숨 좀 돌리자']]],
  [3, 'top', [[6, '치킨 나왔어요'], [8, '부럽다']]],
  [3, 'bottom', [[10, '조용하네']]],
  [4, 'top', [[12, '투수들 오늘 좋다']]],
  [4, 'bottom', [[13, '한 점 싸움인가요']]],
  [5, 'top', [[7, '와 {원정} 두 점'], [16, '역전이다'], [2, '아...'], [9, '아직 몰라요']]],
  [5, 'bottom', [[0, '{홈} 힘내자'], [17, '안주 하나 더 시켰어요']]],
  [6, 'top', [[12, '잘 막았다']]],
  [6, 'bottom', [[0, '따라간다'], [3, '동점이다!!'], [5, '여기 가게 다 일어났어요'], [6, '저희도요']]],
  [7, 'top', [[10, '심장 떨린다']]],
  [7, 'bottom', [[14, '{홈} 하나만']]],
  [8, 'top', [[7, '{원정} 다시 앞선다'], [2, '아 안 돼'], [16, '좋아 좋아']]],
  [8, 'bottom', [[4, '한 점 차네'], [13, '아직 한 번 남았어요']]],
  [9, 'top', [[8, '제발 막아 줘'], [15, '막았다']]],
  [9, 'bottom', [[0, '가자'], [9, '동점!!'], [3, '끝났다!!!!'], [5, '역전 미쳤다'], [11, '{홈} 이겼다'], [7, '{원정}도 잘했어요 진짜']]],
]

/** 이닝별 점수가 없는 방의 대화. 앞의 14개는 들어갔을 때 이미 올라와 있고, 나머지는 하나씩 올라온다. */
export const LINES: Record<'before' | 'playing' | 'after', Line[]> = {
  before: [
    [0, '다들 어디서 보세요?'],
    [3, '저는 새내 골목이요'],
    [5, '표 구하신 분 있어요?'],
    [1, '없죠 당연히'],
    [1, 'ㅋㅋㅋㅋ'],
    [7, '선발 누구예요 이번에'],
    [2, '아직 안 나왔어요'],
    [9, '{홈} 요즘 분위기 좋던데'],
    [4, '{원정}도 만만치 않아요'],
    [11, '이번 주 내내 이것만 기다림'],
    [6, '치킨 먹으면서 볼 사람'],
    [8, '저요'],
    [8, '저요저요'],
    [10, '유니폼 입고 가시나요'],
    [12, '당연하죠'],
    [13, '비 안 왔으면 좋겠다'],
    [0, '예보는 맑음이래요'],
    [14, '오 좋다'],
    [2, '몇 시쯤 가면 돼요?'],
    [3, '30분 전부터 들어갈 수 있어요'],
    [2, '감사합니다!'],
    [15, '설렌다'],
  ],
  playing: [
    [0, '와 방금 봤어요?'],
    [3, '미쳤다'],
    [1, 'ㅋㅋㅋㅋㅋㅋ'],
    [5, '이걸 잡네'],
    [7, '{원정} 수비 좋네요'],
    [2, '아 제발 한 점만 더'],
    [9, '{홈} 오늘 된다'],
    [4, '아직 몰라요 7회예요'],
    [11, '여기 가게 다 일어났어요'],
    [6, '저희도요'],
    [6, '사장님도 일어나심'],
    [8, 'ㅋㅋㅋㅋ'],
    [10, '투수 바꿀 때 안 됐나'],
    [12, '지금 몸 풀고 있어요'],
    [13, '주자 나갔다'],
    [0, '가자'],
    [14, '가자가자'],
    [2, '떨려서 맥주만 마시는 중'],
    [3, '볼넷!'],
    [15, '만루다'],
    [1, '헐'],
    [5, '제발제발제발'],
    [16, '심장 아파'],
    [7, '{원정} 막아줘'],
    [9, '{홈} 하나만'],
    [4, '쳤다'],
    [11, '어어어'],
    [6, '아 잡혔다'],
    [12, '아깝다 진짜'],
    [8, '그래도 재밌다'],
    [10, '다음 이닝 갑시다'],
    [17, '안주 하나 더 시켰어요'],
    [13, '현명하시네요'],
  ],
  after: [
    [0, '어제 진짜 재밌었다'],
    [3, '목 다 쉬었어요'],
    [1, '저도요 ㅋㅋㅋ'],
    [5, '옆 테이블 분들 잘 들어가셨나요'],
    [7, '네 덕분에 재밌었어요'],
    [2, '다음 경기도 골목에서?'],
    [9, '{홈} 팬은 당연히 갑니다'],
    [4, '{원정} 팬도 갑니다'],
    [11, '그 가게 또 가고 싶다'],
    [6, '저는 이번에 다른 데 가 보려고요'],
    [8, '추천 좀'],
    [10, '곱창집 좋았어요'],
    [12, '메모'],
    [13, '다음에 또 봐요'],
    [14, '또 봐요!'],
    [0, '오늘은 푹 쉽시다'],
  ],
}

/** 구단마다 미리 모인 응원. 한 표로 1위가 갈리도록 재생 경기의 두 팀은 같은 수에서 시작한다. */
export const CHEERS: Record<string, number> = {
  LG: 4182,
  두산: 4182,
  롯데: 4095,
  한화: 4031,
  KIA: 3987,
  삼성: 3820,
  SSG: 2914,
  NC: 2306,
  KT: 2248,
  키움: 2075,
}
