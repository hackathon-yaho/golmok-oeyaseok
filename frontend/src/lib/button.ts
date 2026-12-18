const TONES = {
  /** 화면에서 할 일 하나 */
  primary:
    'min-h-14 rounded-xl bg-accent px-5 text-[1.0625rem] text-white enabled:hover:bg-accent-deep [a&]:hover:bg-accent-deep disabled:bg-chalk-deep disabled:text-muted',
  /** 그 옆의 다른 길 */
  sub: 'min-h-12 rounded-xl bg-chalk px-5 enabled:hover:bg-chalk-deep [a&]:hover:bg-chalk-deep disabled:text-muted',
  /** 목록 줄 안의 작은 단추 */
  small:
    'min-h-11 rounded-lg border border-black/16 bg-white px-3.5 text-[0.9375rem] whitespace-nowrap enabled:hover:bg-chalk disabled:text-muted',
}

export type ButtonTone = keyof typeof TONES

/** 버튼 모양. 링크를 버튼처럼 보일 때도 쓴다. */
export function buttonClass(tone: ButtonTone = 'primary', className = ''): string {
  return `inline-flex items-center justify-center gap-2 text-center font-semibold transition-[background-color,transform] active:scale-[0.98] ${TONES[tone]} ${className}`
}
