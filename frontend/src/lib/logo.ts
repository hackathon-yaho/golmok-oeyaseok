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
