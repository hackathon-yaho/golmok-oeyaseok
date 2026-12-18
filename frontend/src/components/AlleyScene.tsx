interface Building {
  x: number
  width: number
  height: number
  wall: string
  sign: string
  signColor: string
  signInk: string
  /** 1층 창 세 칸 가운데 경기를 튼 TV가 걸린 칸 */
  tv: number
}

const GROUND = 220
const YELLOW = { signColor: '#ffd23f', signInk: '#14201b' }
const WHITE = { signColor: '#f4f7f5', signInk: '#14201b' }
const RED = { signColor: '#d9452f', signInk: '#ffffff' }
type Plan = Omit<Building, 'x'>

const BLOCK: Plan[] = [
  { width: 108, height: 136, wall: '#15313a', sign: '호프', ...YELLOW, tv: 1 },
  { width: 92, height: 166, wall: '#1b3d45', sign: '식당', ...WHITE, tv: 0 },
  { width: 120, height: 130, wall: '#12292f', sign: '치킨', ...RED, tv: 2 },
  { width: 88, height: 150, wall: '#1b3d45', sign: '포차', ...YELLOW, tv: 0 },
  { width: 112, height: 132, wall: '#15313a', sign: '고기', ...WHITE, tv: 1 },
  { width: 100, height: 158, wall: '#12292f', sign: '호프', ...RED, tv: 0 },
  { width: 118, height: 128, wall: '#1b3d45', sign: '분식', ...YELLOW, tv: 2 },
  { width: 90, height: 144, wall: '#15313a', sign: '식당', ...WHITE, tv: 0 },
]

// 같은 골목이 되풀이돼 보이지 않게 뒤쪽은 세 칸 밀어 잇는다.
const BUILDINGS: Building[] = []
for (const plan of [...BLOCK, ...BLOCK.slice(3), ...BLOCK.slice(0, 3)]) {
  const last = BUILDINGS.at(-1)
  BUILDINGS.push({ x: last ? last.x + last.width : -10, ...plan })
}

/** 외야 펜스 너머로 보이는 골목의 밤. 1층 창마다 경기를 튼 TV가 켜져 있다. */
export function AlleyScene({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 1600 220"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id="alley-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#072a20" />
          <stop offset="1" stopColor="#1f5a55" />
        </linearGradient>
        <linearGradient id="alley-window" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe9a3" />
          <stop offset="1" stopColor="#f3b64c" />
        </linearGradient>
      </defs>
      <rect width="1600" height="220" fill="url(#alley-sky)" />
      {[250, 660, 985, 1390].map((x) => (
        <FloodLight key={x} x={x} />
      ))}
      {BUILDINGS.map((building) => (
        <Storefront key={building.x} {...building} />
      ))}
    </svg>
  )
}

function FloodLight({ x }: { x: number }) {
  return (
    <g>
      <path d={`M${x} 220L${x + 5} 34h8l5 186z`} fill="#2d6862" />
      <rect x={x - 22} y="10" width="62" height="28" rx="3" fill="#2d6862" />
      {Array.from({ length: 10 }, (_, i) => (
        <circle
          key={i}
          cx={x - 15 + (i % 5) * 12}
          cy={18 + Math.floor(i / 5) * 12}
          r="4"
          fill="#fdf8e1"
        />
      ))}
    </g>
  )
}

function Storefront({ x, width, height, wall, sign, signColor, signInk, tv }: Building) {
  const top = GROUND - height
  const windowTop = GROUND - 62
  const guests = Math.floor((width - 34) / 17)

  return (
    <g>
      <rect x={x} y={top} width={width} height={height} fill={wall} />
      <rect x={x} y={top} width={width} height="5" fill="#ffffff" opacity="0.12" />
      <rect x={x + width - 7} y={top} width="7" height={height} fill="#000000" opacity="0.18" />

      {/* 위층 창 */}
      {Array.from({ length: 3 }, (_, i) => {
        const isLit = (i + tv) % 3 === 0
        return (
          <rect
            key={i}
            x={x + 36 + i * ((width - 48) / 3)}
            y={top + 18}
            width="11"
            height="16"
            fill={isLit ? '#f3b64c' : '#0b1d22'}
            opacity={isLit ? 0.8 : 0.55}
          />
        )
      })}

      {/* 세로 간판 */}
      <rect x={x + 8} y={top + 10} width="21" height="42" rx="2" fill={signColor} />
      {[...sign].map((letter, i) => (
        <text
          key={i}
          x={x + 18.5}
          y={top + 28 + i * 18}
          textAnchor="middle"
          fontSize="17"
          fill={signInk}
          className="font-sign"
        >
          {letter}
        </text>
      ))}

      {/* 1층 창, 차양, TV */}
      <rect x={x + 10} y={windowTop} width={width - 24} height="62" fill="url(#alley-window)" />
      <path d={`M${x + 8} ${windowTop - 8}h${width - 20}l4 11H${x + 4}z`} fill={signColor} />
      <g transform={`translate(${x + 14 + tv * ((width - 34) / 3)} ${windowTop + 9})`}>
        <rect width="26" height="17" rx="1.5" fill="#14201b" />
        <rect x="2" y="2" width="22" height="13" fill="#2c9a5f" />
        <path d="M13 5l4.5 3.5L13 12 8.5 8.5z" fill="#e9c08a" />
      </g>

      {/* 앉은 손님 */}
      {Array.from({ length: guests }, (_, i) => (
        <g key={i} transform={`translate(${x + 22 + i * 17} ${-(i % 2) * 4})`} fill="#4a3421">
          <circle cy={windowTop + 43} r="5.5" />
          <path d={`M-8 ${GROUND + 4}v-11a8 8 0 0 1 16 0v11z`} />
        </g>
      ))}
    </g>
  )
}
