const TONES = {
  primary: 'bg-grass text-white hover:bg-grass-dark',
  accent: 'bg-line text-ink hover:bg-[#ffdd6e]',
  outline: 'border border-rule bg-white text-ink hover:border-ink/40',
  onFence: 'border border-white/35 text-white hover:border-white',
  danger: 'border border-stitch/40 bg-white text-stitch hover:border-stitch',
}

export type ButtonTone = keyof typeof TONES

/** 버튼 모양. 링크를 버튼처럼 보일 때도 쓴다. */
export function buttonClass(tone: ButtonTone = 'primary', className = ''): string {
  return `inline-flex min-h-12 items-center justify-center gap-2 rounded-lg px-5 text-center font-semibold transition-colors disabled:opacity-45 ${TONES[tone]} ${className}`
}
