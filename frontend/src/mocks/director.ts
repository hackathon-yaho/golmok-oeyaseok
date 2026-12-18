/** 데모 화면에서 손가락을 대신해 안에 든 창을 눌러 주는 것. 실제 버튼을 그대로 누른다. */

export type Screen = 'phone' | 'pc'

export interface Finger {
  x: number
  y: number
  isPressed: boolean
}

export interface Stage {
  frame: (screen: Screen) => HTMLIFrameElement | null
  setActive: (screen: Screen) => void
  setCaption: (caption: string) => void
  setFinger: (finger: Finger | null) => void
  isPaused: () => boolean
  isStopped: () => boolean
}

interface Where {
  /** 이 글자가 든 줄 안에서만 찾는다 */
  within?: string
  selector?: string
}

/** 재생을 멈추거나 처음부터 다시 했을 때 하던 것을 그만둔다. */
export class Stopped extends Error {}

const PRESSABLE = 'main button, main a, main label'

export class Director {
  private readonly stage: Stage

  constructor(stage: Stage) {
    this.stage = stage
  }

  /** 멈춘 동안은 시간이 가지 않는다. */
  async nap(ms: number) {
    let left = ms
    while (left > 0 || this.stage.isPaused()) {
      if (this.stage.isStopped()) throw new Stopped()
      await new Promise((resolve) => setTimeout(resolve, 50))
      if (!this.stage.isPaused()) left -= 50
    }
    if (this.stage.isStopped()) throw new Stopped()
  }

  async say(screen: Screen, caption: string) {
    this.stage.setFinger(null)
    this.stage.setActive(screen)
    this.stage.setCaption(caption)
    // 글이 길수록 읽을 시간을 더 준다.
    await this.nap(900 + caption.length * 45)
  }

  async open(screen: Screen, path: string) {
    const frame = await this.until(() => {
      const found = this.stage.frame(screen)
      return found?.contentWindow?.golmokGo ? found : undefined
    }, '화면을 여는 중')
    const target = frame.contentWindow!
    if (target.location.pathname !== path) await target.golmokGo!(path)
    target.scrollTo(0, 0)
  }

  /** 누르지 않고 가리키기만 한다. */
  async point(screen: Screen, text: string, where?: Where) {
    const element = await this.find(screen, text, where)
    await this.bring(element)
    this.aim(screen, element, false)
    await this.nap(1300)
  }

  async tap(screen: Screen, text: string, where?: Where) {
    const element = await this.find(screen, text, where)
    await this.bring(element)
    this.aim(screen, element, false)
    await this.nap(700)
    this.aim(screen, element, true)
    await this.nap(180)
    element.click()
    this.aim(screen, element, false)
    await this.nap(550)
  }

  async type(screen: Screen, label: string, text: string) {
    const input = await this.until(() => {
      const root = this.root(screen)
      const named = root?.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)
      const labeled = [...(root?.querySelectorAll('label') ?? [])].find((item) =>
        item.textContent.includes(label),
      )?.control
      return named ?? (labeled as HTMLInputElement | null | undefined) ?? undefined
    }, label)
    this.aim(screen, input, false)
    await this.nap(500)
    const view = this.window(screen)
    const setValue = Object.getOwnPropertyDescriptor(view.HTMLInputElement.prototype, 'value')!.set!
    for (let i = 1; i <= text.length; i++) {
      setValue.call(input, text.slice(0, i))
      input.dispatchEvent(new view.Event('input', { bubbles: true }))
      await this.nap(110)
    }
    await this.nap(350)
  }

  /** 글자가 화면에 나올 때까지 기다린다. */
  async see(screen: Screen, text: string) {
    await this.until(() => this.root(screen)?.textContent.includes(text) || undefined, text)
  }

  /** 부드럽게 내려가는 것이 다 멈춘 다음에 가리킨다. */
  private async bring(element: Element) {
    element.scrollIntoView({ block: 'center', behavior: 'smooth' })
    let last = NaN
    for (let still = 0; still < 3; ) {
      await this.nap(60)
      const { top } = element.getBoundingClientRect()
      still = top === last ? still + 1 : 0
      last = top
    }
  }

  private window(screen: Screen) {
    return this.stage.frame(screen)!.contentWindow as Window & typeof globalThis
  }

  /** 대화창이 열려 있으면 그 안만 본다. */
  private root(screen: Screen): Element | undefined {
    const page = this.stage.frame(screen)?.contentDocument
    return page?.querySelector('dialog[open]') ?? page?.body
  }

  private find(screen: Screen, text: string, { within, selector = PRESSABLE }: Where = {}) {
    return this.until(() => {
      const root = this.root(screen)
      if (!root) return undefined
      const isDialog = root.tagName === 'DIALOG'
      const scope =
        within === undefined
          ? root
          : [...root.querySelectorAll('li')].find((item) => item.textContent.includes(within))
      return [...(scope?.querySelectorAll<HTMLElement>(isDialog ? 'button, a, label' : selector) ?? [])].find(
        (item) =>
          (item.getAttribute('aria-label') ?? item.textContent).includes(text) &&
          item.getClientRects().length > 0 &&
          !(item as HTMLButtonElement).disabled,
      )
    }, text)
  }

  private async until<T>(read: () => T | undefined, what: string): Promise<T> {
    for (let waited = 0; waited < 8000; waited += 100) {
      const found = read()
      if (found !== undefined) return found
      await this.nap(100)
    }
    throw new Error(`'${what}'을(를) 화면에서 찾지 못했습니다.`)
  }

  /** 안에 든 창은 줄여서 보이므로, 그 비율만큼 옮겨 바깥 화면의 자리로 바꾼다. */
  private aim(screen: Screen, element: Element, isPressed: boolean) {
    const frame = this.stage.frame(screen)!
    const outer = frame.getBoundingClientRect()
    const scale = outer.width / frame.offsetWidth
    const inner = element.getBoundingClientRect()
    this.stage.setFinger({
      x: outer.left + (inner.left + Math.min(inner.width / 2, 220)) * scale,
      y: outer.top + (inner.top + inner.height / 2) * scale,
      isPressed,
    })
  }
}
