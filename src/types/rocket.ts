/**
 * 로켓 시뮬레이션 타입 정의
 * 모델 로켓의 물리 시뮬레이션에 필요한 모든 타입들을 정의합니다.
 */

// 로켓 파라미터 인터페이스
export interface RocketParams {
  dryMass: number;        // 건조 중량 (g) - 엔진 제외한 기체 무게
  engineMass: number;     // 엔진 중량 (g) - 연료 포함
  thrust: number;         // 추력 (N) - 엔진의 평균 추력
  burnTime: number;       // 연소 시간 (초)
  diameter: number;       // 로켓 직경 (mm) - 공기저항 계산용
  dragCoefficient: number; // 항력 계수 (Cd) - 일반적으로 0.3~0.75
  launchAngle: number;    // 발사 각도 (°) - 90° = 수직, 45° = 최대 비거리
  windSpeed: number;      // 풍속 (m/s)
  windDirection: number;  // 풍향 (°) - 0° = 오른쪽에서, 180° = 왼쪽에서
}

// 시뮬레이션 데이터 포인트 (각 시간 단계별 상태)
export interface SimulationDataPoint {
  time: number;           // 시간 (초)
  x: number;              // 수평 거리 (m)
  altitude: number;       // 고도 (m) - y축
  vx: number;             // 수평 속도 (m/s)
  vy: number;             // 수직 속도 (m/s) - 양수: 상승, 음수: 하강
  velocity: number;       // 전체 속력 (m/s) - sqrt(vx² + vy²)
  acceleration: number;   // 가속도 (m/s²)
  phase: FlightPhase;     // 비행 단계
}

// 비행 단계 상수 객체 (enum 대신 사용 - TypeScript erasableSyntaxOnly 호환)
export const FlightPhase = {
  THRUST: 'thrust',      // 추력 단계 (엔진 연소 중)
  COAST: 'coast',        // 관성 비행 단계 (엔진 연소 후, 상승 중)
  DESCENT: 'descent',    // 하강 단계 (정점 도달 후)
  LANDED: 'landed',      // 착륙 (지면 도달)
} as const;

// FlightPhase 타입 정의
export type FlightPhase = typeof FlightPhase[keyof typeof FlightPhase];

// 시뮬레이션 결과 요약
export interface SimulationResults {
  maxAltitude: number;      // 최대 고도 (m)
  maxVelocity: number;      // 최대 속도 (m/s)
  totalFlightTime: number;  // 총 비행 시간 (초)
  apogeeTime: number;       // 정점 도달 시간 (초)
  burnoutAltitude: number;  // 연소 종료 시점 고도 (m)
  burnoutVelocity: number;  // 연소 종료 시점 속도 (m/s)
  range: number;            // 비거리 (m) - 착륙 시점 수평 거리
  maxRange: number;         // 최대 수평 거리 (m)
  landingX: number;         // 착륙 지점 x 좌표 (m)
}

// 엔진 프리셋 타입
export interface EnginePreset {
  name: string;           // 엔진 이름
  thrust: number;         // 평균 추력 (N)
  burnTime: number;       // 연소 시간 (초)
  mass: number;           // 엔진 질량 (g)
}

// 물리 상수
export const PHYSICS_CONSTANTS = {
  GRAVITY: 9.81,          // 중력 가속도 (m/s²)
  AIR_DENSITY: 1.225,     // 해수면 공기 밀도 (kg/m³)
  TIME_STEP: 0.01,        // 시뮬레이션 시간 간격 (초)
} as const;

// 엔진 프리셋 데이터 (Estes 엔진 기준)
// 출처: Estes 공식 스펙 시트
export const ENGINE_PRESETS: EnginePreset[] = [
  { name: 'Estes A8-3', thrust: 4.2, burnTime: 0.5, mass: 16.2 },
  { name: 'Estes B6-4', thrust: 5.2, burnTime: 0.85, mass: 18.4 },
  { name: 'Estes C6-5', thrust: 5.9, burnTime: 1.6, mass: 24.1 },
  { name: 'Estes D12-5', thrust: 16.8, burnTime: 1.6, mass: 44.0 },
];

// 기본 로켓 파라미터
export const DEFAULT_ROCKET_PARAMS: RocketParams = {
  dryMass: 50,            // 50g 기본 기체 중량
  engineMass: 16.2,       // A8 엔진 기준
  thrust: 4.2,            // A8 엔진 기준
  burnTime: 0.5,          // A8 엔진 기준
  diameter: 25,           // 25mm 직경
  dragCoefficient: 0.5,   // 일반적인 모델 로켓 항력 계수
  launchAngle: 85,        // 85° 기본 발사 각도
  windSpeed: 0,           // 바람 없음
  windDirection: 0,       // 풍향 (오른쪽에서)
};
