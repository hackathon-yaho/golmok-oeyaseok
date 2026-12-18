import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { request } from '../api/client'
import type { Demo } from '../api/types'
import { Button } from '../components/ui'
import { Director, Stopped, type Finger, type Screen } from './director'
import { demoSteps, type DemoStep } from './script'

const PHONE = { width: 375, height: 740 }
const PC_WIDTH = 1180
const GAP = 24
const IDLE = '재생을 누르면 예약부터 리포트까지 보여 줍니다. 두 화면을 직접 눌러도 서로 바로 바뀝니다.'

/**
 * 팬의 폰과 사장님 PC를 나란히 놓고 흐름을 보는 화면. `npm run dev:mock`에서만 열린다.
 * 안에 든 두 창은 실제 화면 그대로이고 같은 임시 자료를 쓴다.
 */
export function DemoPage() {
  const [demo, setDemo] = useState<Demo>()
  useEffect(() => {
    void request<Demo>('GET', '/demo').then(setDemo)
  }, [])
  return demo ? <Theater steps={demoSteps(demo.replay_game.id)} /> : null
}

type Playing = 'idle' | 'playing' | 'paused'

function Theater({ steps }: { steps: DemoStep[] }) {
  const phone = useRef<HTMLIFrameElement>(null)
  const pc = useRef<HTMLIFrameElement>(null)
  const run = useRef(0)
  const isPaused = useRef(false)
  const [index, setIndex] = useState(0)
  const [pcLabel, setPcLabel] = useState(steps[0].pcLabel)
  const [active, setActive] = useState<Screen>('pc')
  const [caption, setCaption] = useState(IDLE)
  const [finger, setFinger] = useState<Finger | null>(null)
  const [playing, setPlaying] = useState<Playing>('idle')

  /** 새로 시작할 때마다 번호를 올려, 앞에 하던 재생이 스스로 그만두게 한다. */
  function newDirector() {
    const mine = ++run.current
    isPaused.current = false
    return new Director({
      frame: (screen) => (screen === 'phone' ? phone : pc).current,
      setActive,
      setCaption,
      setFinger,
      isPaused: () => isPaused.current,
      isStopped: () => run.current !== mine,
    })
  }

  async function enter(director: Director, next: number) {
    const step = steps[next]
    setIndex(next)
    setPcLabel(step.pcLabel)
    setFinger(null)
    await request('PUT', '/demo/scene', { scene: step.scene })
    await Promise.all([director.open('phone', step.phone), director.open('pc', step.pc)])
  }

  async function guard(work: () => Promise<void>) {
    try {
      await work()
    } catch (error) {
      if (error instanceof Stopped) return
      setPlaying('idle')
      setCaption(error instanceof Error ? error.message : IDLE)
    }
    setFinger(null)
  }

  const play = () =>
    guard(async () => {
      const director = newDirector()
      setPlaying('playing')
      await request('POST', '/demo/reset')
      for (let i = 0; i < steps.length; i++) {
        await enter(director, i)
        await director.nap(500)
        await steps[i].play(director, setPcLabel)
        await director.nap(700)
      }
      setPlaying('idle')
    })

  const jump = (next: number) =>
    guard(async () => {
      const director = newDirector()
      setPlaying('idle')
      setCaption(IDLE)
      await enter(director, next)
    })

  function togglePause() {
    isPaused.current = !isPaused.current
    setPlaying(isPaused.current ? 'paused' : 'playing')
  }

  useEffect(
    () => () => {
      run.current++
    },
    [],
  )

  return (
    <div className="on-fence flex h-dvh flex-col bg-fence-deep text-white">
      <header className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b-4 border-line px-4 py-2.5 lg:px-6">
        <p className="font-sign text-xl lg:text-2xl">골목 외야석</p>
        <ol className="order-last grid w-full auto-cols-fr grid-flow-col gap-1 lg:order-none lg:w-auto lg:flex-1">
          {steps.map(({ when, title }, i) => (
            <li key={title}>
              <button
                type="button"
                aria-current={i === index ? 'step' : undefined}
                onClick={() => void jump(i)}
                className="min-h-11 w-full rounded-md bg-white/8 px-2 py-1 text-left leading-tight transition-colors hover:bg-white/15 aria-[current=step]:bg-line aria-[current=step]:text-ink"
              >
                <span className="block text-xs opacity-75 max-lg:hidden">{when}</span>
                <span className="text-[0.8125rem] font-semibold lg:text-[0.9375rem]">{title}</span>
              </button>
            </li>
          ))}
        </ol>
        <div className="ml-auto flex gap-2">
          {playing !== 'idle' && (
            <Button tone="onFence" onClick={togglePause} className="min-h-11 px-4">
              {playing === 'paused' ? '이어서' : '잠깐 멈춤'}
            </Button>
          )}
          <Button tone="accent" onClick={() => void play()} className="min-h-11 px-4">
            {playing === 'idle' ? '재생' : '처음부터'}
          </Button>
        </div>
      </header>

      <p
        aria-live="polite"
        className="flex min-h-14 items-center justify-center px-4 text-center text-[1.0625rem] leading-snug font-semibold lg:min-h-16 lg:text-2xl"
      >
        {caption}
      </p>

      <Screens phone={phone} pc={pc} active={active} isPlaying={playing !== 'idle'} pcLabel={pcLabel} steps={steps} />
      {finger && <FingerMark {...finger} />}
    </div>
  )
}

interface ScreensProps {
  phone: RefObject<HTMLIFrameElement | null>
  pc: RefObject<HTMLIFrameElement | null>
  active: Screen
  isPlaying: boolean
  pcLabel: string
  steps: DemoStep[]
}

/** 두 화면을 남는 자리에 맞춰 줄인다. 좁은 화면에서는 지금 쓰는 쪽 하나만 보인다. */
function Screens({ phone, pc, active, isPlaying, pcLabel, steps }: ScreensProps) {
  const box = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })

  useLayoutEffect(() => {
    const element = box.current!
    const observer = new ResizeObserver(() =>
      setSize({ width: element.clientWidth, height: element.clientHeight }),
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const isNarrow = size.width < 900
  const height = Math.max(size.height - 32, 0)
  const phoneScale = isNarrow ? 1 : Math.min(1, height / PHONE.height)
  const phoneWidth = isNarrow ? size.width : PHONE.width
  const pcSpace = isNarrow ? size.width : size.width - phoneWidth * phoneScale - GAP
  const pcWidth = isNarrow ? size.width : PC_WIDTH
  const pcScale = Math.min(1, pcSpace / pcWidth)

  return (
    <div className="min-h-0 flex-1 px-4 pb-4 lg:px-6">
      <div ref={box} className="flex h-full justify-center" style={{ gap: isNarrow ? 0 : GAP }}>
        {size.width > 0 && (
          <>
            <Device
              ref={phone}
              name="golmok-phone"
              src={steps[0].phone}
              label="팬의 폰"
              {...{ width: phoneWidth, height, scale: phoneScale }}
              isHidden={isNarrow && active !== 'phone'}
              isDimmed={isPlaying && active !== 'phone'}
              className="rounded-[1.75rem]"
            />
            <Device
              ref={pc}
              name="golmok-pc"
              src={steps[0].pc}
              label={pcLabel}
              {...{ width: pcWidth, height, scale: pcScale }}
              isHidden={isNarrow && active !== 'pc'}
              isDimmed={isPlaying && active !== 'pc'}
              className="rounded-xl"
            />
          </>
        )}
      </div>
    </div>
  )
}

interface DeviceProps {
  ref: RefObject<HTMLIFrameElement | null>
  name: string
  src: string
  label: string
  width: number
  height: number
  scale: number
  isHidden: boolean
  isDimmed: boolean
  className: string
}

function Device({ ref, name, src, label, width, height, scale, isHidden, isDimmed, className }: DeviceProps) {
  return (
    <section
      aria-label={label}
      className={`transition-opacity duration-300 ${isHidden ? 'hidden' : ''} ${isDimmed ? 'opacity-55' : ''}`}
    >
      <h2 className="h-8 truncate text-center font-semibold text-white/90">{label}</h2>
      {/* hidden이면 안쪽 화면을 내릴 때 이 틀까지 함께 밀려 아래가 빈다. */}
      <div
        className={`overflow-clip bg-chalk ring-4 transition-shadow ${isDimmed ? 'ring-white/15' : 'ring-line'} ${className}`}
        style={{ width: width * scale, height }}
      >
        <iframe
          ref={ref}
          name={name}
          src={src}
          title={label}
          className="origin-top-left border-0"
          style={{ width, height: height / scale, transform: `scale(${scale})` }}
        />
      </div>
    </section>
  )
}

function FingerMark({ x, y, isPressed }: Finger) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed top-0 left-0 z-50 transition-transform duration-500 ease-out"
      style={{ transform: `translate(${x}px, ${y}px)` }}
    >
      <div
        className={`-mt-5 -ml-5 size-10 rounded-full border-4 border-stitch bg-stitch/25 transition-transform duration-150 ${isPressed ? 'scale-60 bg-stitch/60' : ''}`}
      />
    </div>
  )
}
