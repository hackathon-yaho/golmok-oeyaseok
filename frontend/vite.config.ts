import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react(), tailwindcss()],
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
