import { FlightPhase, PHYSICS_CONSTANTS } from './types/rocket.ts'
import { ENGINE_PRESETS, sampleMotor } from './motors.ts'
import type { RocketParams, SimulationDataPoint, SimulationResults } from './types/rocket.ts'

const { GRAVITY, AIR_DENSITY, TIME_STEP } = PHYSICS_CONSTANTS
type State = Pick<SimulationDataPoint, 'x' | 'altitude' | 'vx' | 'vy' | 'pitch' | 'pitchRate'>
type Derivative = (time: number, state: State) => State

function advance(s: State, d: State, dt: number): State {
  return {
    x: s.x + dt * d.x, altitude: s.altitude + dt * d.altitude,
    pitch: s.pitch + dt * d.pitch, pitchRate: s.pitchRate + dt * d.pitchRate,
    vx: s.vx + dt * d.vx, vy: s.vy + dt * d.vy,
  }
}

function rk4(s: State, t: number, dt: number, f: Derivative): State {
  const a = f(t, s)
  const b = f(t + dt / 2, advance(s, a, dt / 2))
  const c = f(t + dt / 2, advance(s, b, dt / 2))
  const d = f(t + dt, advance(s, c, dt))
  function increment(key: keyof State) {
    return dt * (a[key] + 2 * b[key] + 2 * c[key] + d[key]) / 6
  }
  return {
    x: s.x + increment('x'), altitude: s.altitude + increment('altitude'),
    pitch: s.pitch + increment('pitch'), pitchRate: s.pitchRate + increment('pitchRate'),
    vx: s.vx + increment('vx'), vy: s.vy + increment('vy'),
  }
}

// 정점(vy=0)과 착지(y=0)를 통과하는 구간을 다시 적분해 사건 시각을 찾는다.
function crossing(s: State, t: number, dt: number, f: Derivative, key: 'vy' | 'altitude', railHeight = 0) {
  let low = 0
  let high = dt
  for (let i = 0; i < 32; i++) {
    const mid = (low + high) / 2
    const value = rk4(s, t, mid, f)[key]
    if (railHeight ? value < railHeight : value > 0) low = mid
    else high = mid
  }
  const state = rk4(s, t, high, f)
  state[key] = railHeight
  return { state, time: t + high }
}

// 풍속 입력은 지상 10 m 기준이다. 지면 부근 1 m 이하는 같은 바람으로 둔다.
export function windAt(p: RocketParams, altitude: number) {
  const sign = p.windDirection === 0 ? 1 : -1
  return sign * p.windSpeed * (Math.max(1, altitude) / 10) ** p.windExponent
}

export function runSimulation(params: RocketParams): {
  data: SimulationDataPoint[]
  results: SimulationResults
} {
  const motor = ENGINE_PRESETS.find(item => item.id === params.motorId)
  const curve = params.useCurve ? motor : undefined
  if (params.useCurve && !curve) throw new Error('시험 곡선에 사용할 엔진을 선택해 주세요.')
  const p = curve ? { ...params, burnTime: curve.burnTime, thrust: curve.thrust } : params
  const impulse = curve?.impulse ?? p.thrust * p.burnTime
  const peakThrust = curve ? Math.max(...curve.points.map(point => point.thrust)) : p.thrust
  const angle = p.launchAngle * Math.PI / 180
  const startMass = (p.dryMass + p.engineMass) / 1000
  const massLoss = p.propellantMass / 1000
  if (p.propellantMass > p.engineMass) throw new Error('추진제 질량은 엔진 전체 질량 이하여야 합니다.')
  if (impulse <= 0) throw new Error('추력이 부족해 이륙할 수 없습니다.')

  const diameter = p.diameter / 1000
  const area = Math.PI * (diameter / 2) ** 2
  const bodyDrag = 0.5 * AIR_DENSITY * area * p.dragCoefficient
  const normalFactor = 0.5 * AIR_DENSITY * area * p.normalSlope
  const lever = p.stability * diameter
  const inertiaPerMass = (p.length / 1000) ** 2 / 12 + diameter ** 2 / 16
  const railHeight = p.dynamicPitch ? p.railLength * Math.sin(angle) : 0
  const deployAt = p.parachute ? p.burnTime + p.delay : Infinity
  const recoveryDrag = GRAVITY / p.descentRate ** 2

  function propulsion(t: number) {
    if (curve) {
      const sample = sampleMotor(curve, t)
      return { thrust: sample.thrust, mass: startMass - massLoss * sample.impulse / impulse }
    }
    return { thrust: p.thrust, mass: startMass - massLoss * Math.min(t / p.burnTime, 1) }
  }

  // 점화 직후 추력이 0에서 증가한다. 이륙 전에는 발사대가 하중을 지지한다.
  const padWind = windAt(p, 0)
  const windAlongGuide = bodyDrag * Math.abs(padWind) * padWind * Math.cos(angle)
  function canLift(t: number) {
    const { mass, thrust } = propulsion(t)
    return railHeight > 0
      ? thrust + Math.min(0, windAlongGuide) > mass * GRAVITY * Math.sin(angle)
      : thrust * Math.sin(angle) > mass * GRAVITY
  }
  let liftOffTime = 0
  if (!canLift(0)) {
    const first = curve?.points.find(point => canLift(point.time))
    if (!first) throw new Error('추력이 부족해 이륙할 수 없습니다.')
    let low = 0
    let high = first.time
    for (let i = 0; i < 32; i++) {
      const mid = (low + high) / 2
      if (canLift(mid)) high = mid
      else low = mid
    }
    liftOffTime = high
  }

  const data: SimulationDataPoint[] = []
  let state: State = { x: 0, altitude: 0, vx: 0, vy: 0, pitch: angle, pitchRate: 0 }
  let time = 0
  let deployment: SimulationDataPoint | null = null
  let railExitTime: number | null = null
  let burnout: SimulationDataPoint | undefined
  let maxVelocity = 0
  let maxRange = 0
  let maxAltitude = 0
  let apogeeTime = 0

  function dynamics(burning: boolean, deployed: boolean, guided: boolean): Derivative {
    return (t, s) => {
      const { mass, thrust } = propulsion(t)
      const relativeX = s.vx - windAt(p, s.altitude)
      const speed = Math.hypot(relativeX, s.vy)
      const cos = s.pitch === Math.PI / 2 ? 0 : Math.cos(s.pitch)
      const sin = Math.sin(s.pitch)
      const drag = Math.max(bodyDrag / mass, deployed ? recoveryDrag : 0)
      const drive = burning ? thrust / mass : 0
      let ax = drive * cos - drag * speed * relativeX
      let ay = drive * sin - GRAVITY - drag * speed * s.vy
      let angularAcceleration = 0
      if (guided) {
        // 가이드에 있는 동안 기체 축 방향으로만 움직인다.
        const along = ax * cos + ay * sin
        ax = along * cos
        ay = along * sin
      } else if (p.dynamicPitch && !deployed) {
        // 압력중심에 작용하는 수직력과 그 모멘트를 같은 단계에서 계산한다.
        const crossFlow = -relativeX * sin + s.vy * cos
        const normal = -normalFactor * speed * crossFlow
        ax -= normal * sin / mass
        ay += normal * cos / mass
        const inertia = mass * inertiaPerMass
        const frequency = speed * Math.sqrt(normalFactor * lever / inertia)
        angularAcceleration = -lever * normal / inertia - 2 * p.damping * frequency * s.pitchRate
      }
      return { x: s.vx, altitude: s.vy, vx: ax, vy: ay, pitch: s.pitchRate, pitchRate: angularAcceleration }
    }
  }

  function record(phase: FlightPhase, f: Derivative) {
    const rate = f(time, state)
    const { mass, thrust } = propulsion(time)
    const point = {
      ...state, time, phase, mass: mass * 1000, wind: windAt(p, state.altitude),
      thrust: time < p.burnTime ? thrust : 0,
      velocity: Math.hypot(state.vx, state.vy),
      acceleration: Math.hypot(rate.vx, rate.vy),
    }
    data.push(point)
    maxVelocity = Math.max(maxVelocity, point.velocity)
    maxRange = Math.max(maxRange, Math.abs(state.x))
    if (state.altitude > maxAltitude) {
      maxAltitude = state.altitude
      apogeeTime = time
    }
    return point
  }

  const held: Derivative = () => ({ x: 0, altitude: 0, vx: 0, vy: 0, pitch: 0, pitchRate: 0 })
  const powered = dynamics(true, false, false)
  const guidedBurn = dynamics(true, false, true)
  const guidedCoast = dynamics(false, false, true)
  const ballistic = dynamics(false, false, false)
  const recovery = dynamics(false, true, false)
  const finalMass = startMass - massLoss
  const maxDrag = bodyDrag / finalMass
  const pitchFactor = Math.sqrt(normalFactor * lever / (finalMass * inertiaPerMass))
  while (time < 1200 && data.length < 150000) {
    const burning = time < p.burnTime
    const open = time >= deployAt
    const guided = railHeight > 0 && railExitTime === null
    const nextKnot = curve && burning ? curve.points.find(point => point.time > time)?.time : undefined
    if (time < liftOffTime) {
      record(FlightPhase.IGNITION, held)
      time = Math.min(time + TIME_STEP, nextKnot ?? Infinity, liftOffTime)
      continue
    }
    if (open && !deployment) {
      if (guided) throw new Error('가이드를 벗어나기 전에 낙하산이 전개됩니다. 설정을 확인해 주세요.')
      // 회수 장치가 펼쳐지면 기체는 캐노피 아래 매달린다고 가정한다.
      state.pitch = -Math.PI / 2
      state.pitchRate = 0
    }
    let f = burning ? powered : ballistic
    if (guided) f = burning ? guidedBurn : guidedCoast
    if (open) f = recovery
    let phase: FlightPhase = state.vy > 0 ? FlightPhase.COAST : FlightPhase.DESCENT
    if (burning) phase = FlightPhase.THRUST
    if (open) phase = FlightPhase.RECOVERY
    const point = record(phase, f)
    if (time === p.burnTime) burnout = point
    if (open && !deployment) deployment = point

    const rotating = p.dynamicPitch && !open && !guided
    const drag = open ? Math.max(maxDrag, recoveryDrag) : maxDrag + (rotating ? normalFactor / finalMass : 0)
    const relativeSpeed = Math.hypot(state.vx - point.wind, state.vy)
    const maxAcceleration = (burning ? peakThrust / finalMass : 0) + GRAVITY
    const angularScale = rotating ? Math.max(Math.abs(state.pitchRate), relativeSpeed * pitchFactor) : 0
    const safeStep = 0.2 / Math.max(drag * relativeSpeed, Math.sqrt(drag * maxAcceleration), angularScale)
    const boundary = burning ? nextKnot ?? p.burnTime : open ? Infinity : deployAt
    const nextTime = Math.min(time + Math.min(TIME_STEP, safeStep), boundary)
    const dt = nextTime - time
    const next = rk4(state, time, dt, f)
    if (!Number.isFinite(next.altitude) || dt <= 0) break

    if (guided && next.altitude >= railHeight) {
      const exit = crossing(state, time, dt, f, 'altitude', railHeight)
      state = exit.state
      time = exit.time
      railExitTime = time
      continue
    }
    if (guided && next.vy <= 0) throw new Error('발사 가이드를 벗어나지 못했습니다. 추력과 기체 질량을 확인해 주세요.')
    if (state.vy > 0 && next.vy < 0) {
      const peak = crossing(state, time, dt, f, 'vy')
      if (peak.time < nextTime) {
        state = peak.state
        time = peak.time
        continue
      }
    }
    if (next.altitude <= 0 && next.vy < 0) {
      const contact = crossing(state, time, dt, f, 'altitude')
      state = contact.state
      time = contact.time
      const landing = record(FlightPhase.LANDED, f)
      if (!burnout) throw new Error('연소 중 지면에 도달했습니다. 입력 조건을 확인해 주세요.')
      return {
        data,
        results: {
          params: { ...p }, liftOffTime, railExitTime, peakThrust, impulse,
          windAtApogee: windAt(p, maxAltitude), burnoutPitch: burnout.pitch,
          maxAltitude, maxVelocity, maxRange, apogeeTime,
          totalFlightTime: time, range: Math.abs(state.x), landingX: state.x,
          landingVelocity: landing.velocity, landingDescentRate: -state.vy,
          burnoutAltitude: burnout.altitude, burnoutVelocity: burnout.velocity, deployment,
        },
      }
    }
    state = next
    time = nextTime
  }
  throw new Error('계산 범위를 초과했습니다. 기체와 엔진 설정을 확인해 주세요.')
}
