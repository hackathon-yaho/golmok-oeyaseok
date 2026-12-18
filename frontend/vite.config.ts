import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'

const MAP_KEY = 'NAVER_MAP_CLIENT_ID'

/**
 * 지도 키는 빌드할 때 화면에 박힌다. 빌드한 뒤에 .env를 넣으면 지도가 나오지 않는다.
 * 저장소 루트나 backend의 .env에 넣었어도 찾아 쓴다. 이 이름 하나만 읽으므로 다른 비밀값은 실리지 않는다.
 */
function findMapKey(mode: string) {
  const places = ['.', '..', '../backend'].map((path) => `${import.meta.dirname}/${path}`)
  const key = places.map((place) => loadEnv(mode, place, MAP_KEY)[MAP_KEY]).find(Boolean)
  if (key) process.env[MAP_KEY] = key
  return key ?? loadEnv(mode, import.meta.dirname, 'VITE_').VITE_NAVER_MAP_KEY_ID
}

export default defineConfig(({ command, mode }) => {
  if (!findMapKey(mode) && command === 'build') {
    console.warn(`\n[지도] ${MAP_KEY}가 없어 지도 없이 빌드한다. frontend/.env에 넣고 다시 빌드해야 나온다.\n`)
  }
  return config
})

const config = defineConfig({
  plugins: [react(), tailwindcss()],
  // 화면에 실을 환경 변수. 이름이 이것으로 시작하는 것만 나가므로 NAVER_MAP_SECRET은 실리지 않는다.
  envPrefix: ['VITE_', 'NAVER_MAP_CLIENT_ID'],
  server: {
    // 화면과 서버가 같은 주소인 것처럼 쓴다. 배포에서는 서버가 화면까지 함께 내보낸다.
    proxy: { '/api': 'http://127.0.0.1:8000' },
    // 가짜 서버(src/mocks)가 data/games.json을 읽는다.
    fs: { allow: ['.', '../data'] },
  },
  build: {
    // 글꼴은 잘게 나뉜 파일이다. CSS에 박지 않고 화면에 나온 글자의 조각만 받게 한다.
    assetsInlineLimit: (file) => (/\.woff2?$/.test(file) ? false : undefined),
  },
  test: {
    environment: 'jsdom',
  },
})
