const LOGOS: Record<string, string> = {
  LG: 'lg',
  두산: 'doosan',
  KT: 'kt',
  KIA: 'kia',
  한화: 'hanwha',
  삼성: 'samsung',
  롯데: 'lotte',
  NC: 'nc',
  SSG: 'ssg',
  키움: 'kiwoom',
}

/** 구단 로고 그림의 주소. 모르는 팀이면 없다. */
export function logoOf(team: string): string | undefined {
  return LOGOS[team] && `/logo/${LOGOS[team]}.png`
}

/** 임시: 경기 자료가 아직 샘플이라 팀 이름이 자리표시다. 실제 자료가 오면 바꿀 것이 없어 저절로 쉰다. */
const SAMPLE_NAMES: Record<string, string> = {
  홈A: '두산',
  홈B: 'LG',
  원정1: '롯데',
  원정2: '한화',
  원정3: '삼성',
  원정4: 'KIA',
}

/** 서버가 준 JSON을 읽으면서 자리표시 이름을 구단 이름으로 바꾼다. */
export function parseNamed(text: string): unknown {
  return JSON.parse(text, (_, value: unknown) =>
    typeof value === 'string' ? (SAMPLE_NAMES[value] ?? value) : value,
  )
}
