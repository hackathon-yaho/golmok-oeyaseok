export const APP_ID = 'app'

/** 폰에서는 창이, PC에서는 폰 모양 틀이 스크롤된다. 둘 다 맨 위로 올린다. */
export function scrollToTop() {
  window.scrollTo(0, 0)
  const app = document.getElementById(APP_ID)
  if (app) app.scrollTop = 0
}
