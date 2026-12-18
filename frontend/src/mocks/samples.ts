/**
 * 화면을 보려고 지어낸 임시 자료. 가게 이름, 주소, 좌석, 대진은 모두 실제가 아니다.
 * 서비스는 ai가 고른 실제 가게와 backend의 값을 쓴다.
 */

/** 샘플 경기 자료의 자리표시 이름을 팀 이름으로 바꾼다. 실제 자료가 오면 그 이름을 그대로 쓴다. */
export const TEAMS: Record<string, string> = {
  홈A: '두산',
  홈B: 'LG',
  원정1: '롯데',
  원정2: '한화',
  원정3: '삼성',
  원정4: 'KIA',
}

export const NICKNAMES = [
  '직관러',
  '응원단장',
  '홈런볼',
  '야구가좋아',
  '외야지킴이',
  '퇴근하고한잔',
  '치맥각',
  '삼자범퇴',
  '끝내기안타',
  '잠실토박이',
  '불금엔야구',
]

interface SampleShop {
  name: string
  category: string
  address: string
  /** 내놓은 2, 4, 6인석의 수 */
  seats: [number, number, number]
  /** 그 가운데 아직 비어 있는 수 */
  open: [number, number, number]
  maxSeats: number
  /** 바로 앉을 자리로 내놓은 인원 */
  vacancy: number
}

/** 짝수 번째(0부터)는 홈팀 구역, 홀수 번째는 원정팀 구역이다. */
export const SAMPLE_SHOPS: SampleShop[] = [
  { name: '연장전호프', category: '호프/통닭', address: '백제고분로7길 8', seats: [3, 4, 1], open: [1, 1, 0], maxSeats: 32, vacancy: 6 },
  { name: '외야치킨', category: '호프/통닭', address: '백제고분로7길 15', seats: [3, 3, 1], open: [1, 1, 0], maxSeats: 28, vacancy: 4 },
  { name: '만루식당', category: '한식', address: '백제고분로7길 21', seats: [2, 3, 1], open: [0, 1, 1], maxSeats: 24, vacancy: 0 },
  { name: '불펜통닭', category: '호프/통닭', address: '백제고분로7길 4', seats: [4, 2, 0], open: [2, 0, 0], maxSeats: 20, vacancy: 3 },
  { name: '9회말포차', category: '정종/대포집/소주방', address: '백제고분로9길 12', seats: [2, 4, 1], open: [0, 1, 0], maxSeats: 30, vacancy: 9 },
  { name: '도루족발', category: '한식', address: '백제고분로7길 33', seats: [1, 3, 2], open: [0, 1, 1], maxSeats: 30, vacancy: 0 },
  { name: '홈런꼬치', category: '일식', address: '백제고분로9길 5', seats: [4, 2, 0], open: [1, 1, 0], maxSeats: 18, vacancy: 4 },
  { name: '역전곱창', category: '식육(숯불구이)', address: '백제고분로7길 27', seats: [1, 4, 1], open: [1, 1, 0], maxSeats: 26, vacancy: 5 },
  { name: '안타분식', category: '분식', address: '올림픽로8길 11', seats: [5, 1, 0], open: [2, 0, 0], maxSeats: 16, vacancy: 2 },
  { name: '커브맥주', category: '호프/통닭', address: '백제고분로9길 19', seats: [3, 3, 0], open: [0, 1, 0], maxSeats: 22, vacancy: 7 },
  { name: '직구순대', category: '한식', address: '올림픽로8길 18', seats: [2, 3, 0], open: [1, 0, 0], maxSeats: 18, vacancy: 0 },
  { name: '더블헤더', category: '경양식', address: '백제고분로7길 40', seats: [2, 3, 2], open: [0, 1, 1], maxSeats: 32, vacancy: 6 },
  { name: '삼진닭갈비', category: '한식', address: '백제고분로9길 24', seats: [1, 4, 0], open: [0, 1, 0], maxSeats: 22, vacancy: 3 },
  { name: '끝내기맥주', category: '호프/통닭', address: '올림픽로8길 7', seats: [4, 3, 0], open: [1, 1, 0], maxSeats: 24, vacancy: 5 },
  { name: '견제구이', category: '식육(숯불구이)', address: '백제고분로7길 46', seats: [2, 3, 1], open: [1, 0, 0], maxSeats: 24, vacancy: 0 },
  { name: '슬라이더바', category: '경양식', address: '백제고분로9길 31', seats: [4, 1, 0], open: [1, 0, 0], maxSeats: 14, vacancy: 4 },
  { name: '번트국수', category: '분식', address: '올림픽로8길 25', seats: [3, 2, 0], open: [1, 1, 0], maxSeats: 16, vacancy: 0 },
  { name: '파울라인', category: '호프/통닭', address: '백제고분로7길 52', seats: [2, 4, 1], open: [0, 1, 0], maxSeats: 30, vacancy: 8 },
  { name: '희생플라이', category: '경양식', address: '백제고분로9길 38', seats: [3, 3, 0], open: [1, 1, 0], maxSeats: 22, vacancy: 3 },
  { name: '대타전골', category: '한식', address: '올림픽로8길 32', seats: [1, 3, 1], open: [0, 0, 1], maxSeats: 24, vacancy: 0 },
]
