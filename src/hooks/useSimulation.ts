import { useState, useCallback } from 'react';
import type { RocketParams, SimulationDataPoint, SimulationResults } from '../types/rocket';
import { FlightPhase, PHYSICS_CONSTANTS } from '../types/rocket';

/**
 * 로켓 비행 시뮬레이션 훅
 *
 * 물리 엔진 개요:
 * 이 시뮬레이션은 오일러 방법(Euler method)을 사용한 수치 적분으로 로켓의 운동을 계산합니다.
 *
 * 적용되는 힘들:
 * 1. 추력 (Thrust) - 엔진 연소 중에만 적용
 * 2. 중력 (Gravity) - 항상 아래 방향으로 적용
 * 3. 항력 (Drag) - 속도의 제곱에 비례, 운동 반대 방향으로 적용
 *
 * 참고 문헌:
 * - NASA 로켓 비행 원리: https://www.grc.nasa.gov/www/k-12/rocket/guided.htm
 * - 항력 공식: https://www.grc.nasa.gov/www/k-12/airplane/drageq.html
 */

const { GRAVITY, AIR_DENSITY, TIME_STEP } = PHYSICS_CONSTANTS;

// 시뮬레이션 결과 타입
interface SimulationState {
  data: SimulationDataPoint[];
  results: SimulationResults | null;
  isRunning: boolean;
}

/**
 * 단면적 계산 함수
 * A = π * r² = π * (d/2)²
 *
 * @param diameterMm - 로켓 직경 (mm)
 * @returns 단면적 (m²)
 */
function calculateCrossSectionArea(diameterMm: number): number {
  const radiusM = (diameterMm / 1000) / 2; // mm를 m로 변환 후 반지름 계산
  return Math.PI * radiusM * radiusM;
}

/**
 * 2D 항력 계산 함수
 *
 * 항력 공식 (Drag equation):
 * F_drag = 0.5 * ρ * v² * Cd * A
 *
 * 바람이 있을 경우, 상대 속도를 기준으로 항력을 계산합니다.
 * 바람은 로켓과 공기 사이의 상대 속도에 영향을 줍니다.
 *
 * @param vx - 수평 속도 (m/s)
 * @param vy - 수직 속도 (m/s)
 * @param windVx - 바람의 x 성분 (m/s) - 양수: 오른쪽으로 부는 바람
 * @param windVy - 바람의 y 성분 (m/s)
 * @param dragCoefficient - 항력 계수 (Cd)
 * @param crossSectionArea - 단면적 (m²)
 * @param mass - 질량 (kg)
 * @returns { dragAx, dragAy } - 항력에 의한 가속도 (m/s²)
 */
function calculateDrag2D(
  vx: number,
  vy: number,
  windVx: number,
  windVy: number,
  dragCoefficient: number,
  crossSectionArea: number,
  mass: number
): { dragAx: number; dragAy: number } {
  // 바람에 대한 상대 속도 계산
  // 바람이 오른쪽으로 불면 (windVx > 0), 로켓이 정지해 있어도 왼쪽으로 밀리는 효과
  const relVx = vx - windVx;
  const relVy = vy - windVy;

  const relSpeed = Math.sqrt(relVx * relVx + relVy * relVy);

  if (relSpeed < 0.001) {
    return { dragAx: 0, dragAy: 0 };
  }

  // 항력 = 0.5 * 공기밀도 * 상대속도² * 항력계수 * 단면적
  const dragForce = 0.5 * AIR_DENSITY * relSpeed * relSpeed * dragCoefficient * crossSectionArea;

  // 항력 방향은 상대 속도의 반대 방향
  const dragAx = -(dragForce * relVx / relSpeed) / mass;
  const dragAy = -(dragForce * relVy / relSpeed) / mass;

  return { dragAx, dragAy };
}

/**
 * 2D 시뮬레이션 실행 함수
 *
 * 오일러 방법 (Euler Method):
 * 미분 방정식을 이산화하여 수치적으로 푸는 가장 기본적인 방법
 *
 * 2D 확장:
 * - 발사 각도에 따라 초기 속도를 vx, vy로 분해
 * - 중력은 y축에만 적용
 * - 항력은 속도 방향 반대로 적용 (바람 고려)
 * - 바람은 공기와 로켓 사이의 상대 속도에 영향
 */
function runSimulation(params: RocketParams): {
  data: SimulationDataPoint[];
  results: SimulationResults;
} {
  const data: SimulationDataPoint[] = [];

  // 질량 계산 (g -> kg 변환)
  const totalMassKg = (params.dryMass + params.engineMass) / 1000;

  // 단면적 계산
  const crossSectionArea = calculateCrossSectionArea(params.diameter);

  // 발사 각도 (라디안 변환)
  const launchAngleRad = params.launchAngle * (Math.PI / 180);

  // 바람 속도 성분 계산
  // windDirection: 0° = 오른쪽에서 불어옴 (바람이 왼쪽으로 이동)
  // windDirection: 180° = 왼쪽에서 불어옴 (바람이 오른쪽으로 이동)
  const windDirRad = params.windDirection * (Math.PI / 180);
  // 바람이 "오른쪽에서" 불면 로켓은 왼쪽으로 밀림 = 바람 벡터는 -x 방향
  const windVx = -params.windSpeed * Math.cos(windDirRad);
  const windVy = -params.windSpeed * Math.sin(windDirRad);

  // 초기 상태 (2D)
  let time = 0;
  let x = 0;       // 수평 위치 (m)
  let y = 0;       // 수직 위치/고도 (m)
  let vx = 0;      // 수평 속도 (m/s)
  let vy = 0;      // 수직 속도 (m/s)
  let phase: FlightPhase = FlightPhase.THRUST;

  // 결과 추적 변수
  let maxAltitude = 0;
  let maxVelocity = 0;
  let maxRange = 0;
  let apogeeTime = 0;
  let burnoutAltitude = 0;
  let burnoutVelocity = 0;
  let burnoutRecorded = false;

  // 시뮬레이션 루프
  const MAX_TIME = 120; // 최대 120초 시뮬레이션

  while ((y >= 0 || time < 0.1) && time < MAX_TIME) {
    // === 힘 계산 ===

    // 1. 추력 (엔진 연소 중에만, 발사 각도 방향으로)
    const thrustMag = time < params.burnTime ? params.thrust : 0;
    const thrustAx = (thrustMag / totalMassKg) * Math.cos(launchAngleRad);
    const thrustAy = (thrustMag / totalMassKg) * Math.sin(launchAngleRad);

    // 2. 중력 (y축 아래 방향으로만)
    const gravityAy = -GRAVITY;

    // 3. 2D 항력 (바람 고려)
    const { dragAx, dragAy } = calculateDrag2D(
      vx, vy, windVx, windVy,
      params.dragCoefficient, crossSectionArea, totalMassKg
    );

    // === 가속도 계산 ===
    const ax = thrustAx + dragAx;
    const ay = thrustAy + gravityAy + dragAy;
    const acceleration = Math.sqrt(ax * ax + ay * ay);

    // 전체 속력 계산
    const speed = Math.sqrt(vx * vx + vy * vy);

    // 비행 단계 결정
    if (time < params.burnTime) {
      phase = FlightPhase.THRUST;
    } else if (vy > 0) {
      phase = FlightPhase.COAST;
      // 연소 종료 시점 기록 (한 번만)
      if (!burnoutRecorded) {
        burnoutAltitude = y;
        burnoutVelocity = speed;
        burnoutRecorded = true;
      }
    } else if (y > 0) {
      phase = FlightPhase.DESCENT;
    } else {
      phase = FlightPhase.LANDED;
    }

    // 데이터 포인트 저장
    data.push({
      time: Math.round(time * 100) / 100,
      x,
      altitude: Math.max(0, y),
      vx,
      vy,
      velocity: speed,
      acceleration,
      phase,
    });

    // 최대값 추적
    if (y > maxAltitude) {
      maxAltitude = y;
      apogeeTime = time;
    }
    if (speed > maxVelocity) {
      maxVelocity = speed;
    }
    if (Math.abs(x) > maxRange) {
      maxRange = Math.abs(x);
    }

    // === 오일러 적분 ===
    vx = vx + ax * TIME_STEP;
    vy = vy + ay * TIME_STEP;
    x = x + vx * TIME_STEP;
    y = y + vy * TIME_STEP;

    // 시간 진행
    time += TIME_STEP;
  }

  // 착륙 지점 계산
  const landingX = x;
  const range = Math.abs(x);
  const totalFlightTime = time;

  return {
    data,
    results: {
      maxAltitude,
      maxVelocity,
      totalFlightTime,
      apogeeTime,
      burnoutAltitude,
      burnoutVelocity,
      range,
      maxRange,
      landingX,
    },
  };
}

/**
 * 로켓 시뮬레이션 커스텀 훅
 *
 * 사용법:
 * const { data, results, isRunning, simulate } = useSimulation();
 * simulate(rocketParams); // 시뮬레이션 실행
 */
export function useSimulation() {
  const [state, setState] = useState<SimulationState>({
    data: [],
    results: null,
    isRunning: false,
  });

  const simulate = useCallback((params: RocketParams) => {
    setState(prev => ({ ...prev, isRunning: true }));

    // 비동기로 실행하여 UI 블로킹 방지
    setTimeout(() => {
      const { data, results } = runSimulation(params);
      setState({
        data,
        results,
        isRunning: false,
      });
    }, 0);
  }, []);

  const reset = useCallback(() => {
    setState({
      data: [],
      results: null,
      isRunning: false,
    });
  }, []);

  return {
    data: state.data,
    results: state.results,
    isRunning: state.isRunning,
    simulate,
    reset,
  };
}
