import { ENGINE_PRESETS } from '../motors.ts'
import type { EnginePreset, MotorId } from '../motors.ts'
export { ENGINE_PRESETS }
export type { EnginePreset }

export interface RocketParams {
  motorId: MotorId | null
  useCurve: boolean
  dynamicPitch: boolean
  length: number          // 기체 길이 (mm)
  stability: number       // 무게중심에서 압력중심까지의 거리 (직경 배수)
  normalSlope: number     // 수직력 계수 기울기 (1/rad)
  damping: number         // 피치 감쇠비
  railLength: number      // 발사 가이드 길이 (m)
  windExponent: number    // 10 m 기준 멱법칙 지수. 0이면 균일풍
  dryMass: number         // 엔진을 제외한 기체 질량 (g)
  engineMass: number      // 추진제 포함 엔진 질량 (g)
  propellantMass: number  // 연소 중 소모되는 질량 (g)
  thrust: number          // 평균 추력 (N)
  burnTime: number        // 연소 시간 (s)
  diameter: number        // 기체 지름 (mm)
  dragCoefficient: number
  launchAngle: number     // 수평선 기준 (°)
  windSpeed: number       // 수평 풍속 (m/s)
  windDirection: 0 | 180  // 바람이 향하는 방향. 오른쪽이 +x
  parachute: boolean
  delay: number           // 연소 종료부터 전개까지 (s)
  descentRate: number     // 무풍에서 전개 후 목표 종단 하강 속력 (m/s)
}

export const FlightPhase = {
  IGNITION: 'ignition',
  THRUST: 'thrust',
  COAST: 'coast',
  DESCENT: 'descent',
  RECOVERY: 'recovery',
  LANDED: 'landed',
} as const

export type FlightPhase = typeof FlightPhase[keyof typeof FlightPhase]

export interface SimulationDataPoint {
  pitch: number           // 수평선 기준 피치각 (rad)
  pitchRate: number       // 각속도 (rad/s)
  wind: number            // 현재 고도의 수평풍 (m/s)
  thrust: number          // 현재 추력 (N)
  mass: number            // 현재 질량 (g)
  time: number
  x: number
  altitude: number
  vx: number
  vy: number
  velocity: number
  acceleration: number
  phase: FlightPhase
}

export interface SimulationResults {
  liftOffTime: number
  railExitTime: number | null
  peakThrust: number
  impulse: number
  windAtApogee: number
  burnoutPitch: number
  maxAltitude: number
  maxVelocity: number
  totalFlightTime: number
  apogeeTime: number
  burnoutAltitude: number
  burnoutVelocity: number
  range: number
  maxRange: number
  landingX: number
  landingVelocity: number
  landingDescentRate: number
  deployment: SimulationDataPoint | null
  params: RocketParams
}

export const PHYSICS_CONSTANTS = {
  GRAVITY: 9.81,
  AIR_DENSITY: 1.225,
  TIME_STEP: 0.01,
} as const

export function engineParams(preset: EnginePreset) {
  return {
    motorId: preset.id,
    engineMass: preset.mass,
    propellantMass: preset.propellantMass,
    thrust: preset.thrust,
    burnTime: preset.burnTime,
    delay: preset.delay,
  }
}

export const DEFAULT_ROCKET_PARAMS: RocketParams = {
  ...engineParams(ENGINE_PRESETS[0]),
  useCurve: true,
  dynamicPitch: true,
  length: 400,
  stability: 1.5,
  normalSlope: 8,
  damping: 0.25,
  railLength: 0.8,
  windExponent: 0.14,
  dryMass: 50,
  diameter: 25,
  dragCoefficient: 0.5,
  launchAngle: 85,
  windSpeed: 0,
  windDirection: 0,
  parachute: true,
  descentRate: 5,
}
