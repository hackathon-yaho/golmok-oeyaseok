/** 서버가 주는 것의 모양. 기준은 서버의 `/api/docs`다. 서버가 바뀌면 여기도 함께 고친다. */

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

export interface Game {
  id: string
  start_at: string
  home: string
  away: string
  is_replay: boolean
  forecast: Forecast | null
}

export interface Health {
  database: boolean
  data_source: 'sample' | 'real'
  game_count: number
}
