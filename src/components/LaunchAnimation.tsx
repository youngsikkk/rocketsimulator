import { useRef, useEffect, useState, useCallback } from 'react';
import type { SimulationDataPoint, SimulationResults } from '../types/rocket';
import { FlightPhase } from '../types/rocket';
import { AnimationControls } from './AnimationControls';

interface LaunchAnimationProps {
  data: SimulationDataPoint[];
  results: SimulationResults | null;
}

/**
 * 로켓 발사 애니메이션 컴포넌트
 *
 * Canvas API와 requestAnimationFrame을 사용하여 부드러운 60fps 애니메이션을 구현합니다.
 * 시뮬레이션 데이터를 기반으로 로켓의 실제 비행을 시각화합니다.
 */
export function LaunchAnimation({ data, results }: LaunchAnimationProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number>(0);
  const lastTimeRef = useRef<number>(0);
  const dprRef = useRef<number>(1); // devicePixelRatio 저장
  const canvasReadyRef = useRef<boolean>(false); // Canvas 설정 완료 플래그

  // 애니메이션 상태
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  // 현재 데이터 포인트 상태 (향후 확장용)
  const [, setCurrentData] = useState<SimulationDataPoint | null>(null);

  // 파티클 시스템 (연기/불꽃/먼지)
  const particlesRef = useRef<Array<{
    x: number;
    y: number;
    vx: number;
    vy: number;
    life: number;
    maxLife: number;
    size: number;
    type: 'smoke' | 'flame' | 'dust';
    color?: string;
  }>>([]);

  // 패럴랙스 구름 레이어 (layer가 낮을수록 멀리 있음)
  const cloudsRef = useRef([
    // 먼 구름 (layer 1 - 0.2x 속도)
    { x: 100, y: 60, size: 40, layer: 1, baseX: 100 },
    { x: 400, y: 40, size: 35, layer: 1, baseX: 400 },
    { x: 700, y: 70, size: 45, layer: 1, baseX: 700 },
    // 중간 구름 (layer 2 - 0.5x 속도)
    { x: 150, y: 100, size: 30, layer: 2, baseX: 150 },
    { x: 350, y: 80, size: 35, layer: 2, baseX: 350 },
    { x: 550, y: 120, size: 28, layer: 2, baseX: 550 },
    { x: 800, y: 90, size: 32, layer: 2, baseX: 800 },
    // 가까운 구름 (layer 3 - 0.8x 속도)
    { x: 200, y: 150, size: 25, layer: 3, baseX: 200 },
    { x: 500, y: 140, size: 22, layer: 3, baseX: 500 },
    { x: 750, y: 160, size: 28, layer: 3, baseX: 750 },
  ]);

  // 새 위치
  const birdsRef = useRef([
    { x: 200, y: 80, frame: 0, speed: 0.8 },
    { x: 450, y: 120, frame: 5, speed: 0.6 },
    { x: 650, y: 60, frame: 10, speed: 0.7 },
  ]);

  // 지면 요소 (나무, 풀, 꽃)
  const groundElementsRef = useRef([
    { type: 'tree', x: 50 },
    { type: 'grass', x: 90 },
    { type: 'flower', x: 130, color: '#FF6B6B' },
    { type: 'grass', x: 160 },
    { type: 'tree', x: 220 },
    { type: 'flower', x: 280, color: '#FFD93D' },
    { type: 'grass', x: 320 },
    { type: 'tree', x: 380 },
    { type: 'flower', x: 440, color: '#FF69B4' },
    { type: 'grass', x: 480 },
    { type: 'tree', x: 540 },
    { type: 'grass', x: 600 },
    { type: 'flower', x: 660, color: '#FF6B6B' },
    { type: 'tree', x: 720 },
    { type: 'grass', x: 780 },
    { type: 'flower', x: 840, color: '#FFD93D' },
    { type: 'tree', x: 900 },
  ]);

  // 착지 감지용
  const hasLandedRef = useRef(false);

  /**
   * 하늘 그라데이션 그리기
   * 고도가 높아질수록 하늘이 어두워집니다 (대기권 효과)
   */
  const drawSky = useCallback((
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    altitude: number,
    maxAltitude: number
  ) => {
    // 고도에 따른 색상 변화 계산
    const altitudeRatio = Math.min(altitude / Math.max(maxAltitude, 100), 1);

    const gradient = ctx.createLinearGradient(0, 0, 0, height);

    // 높이 올라갈수록 우주에 가까운 색으로 변화
    if (altitudeRatio < 0.5) {
      // 낮은 고도: 밝은 하늘색
      gradient.addColorStop(0, `rgb(${135 - altitudeRatio * 80}, ${206 - altitudeRatio * 60}, ${235 - altitudeRatio * 40})`);
      gradient.addColorStop(1, `rgb(${176 - altitudeRatio * 50}, ${224 - altitudeRatio * 40}, ${230 - altitudeRatio * 30})`);
    } else {
      // 높은 고도: 어두운 보라색/남색
      const highRatio = (altitudeRatio - 0.5) * 2;
      gradient.addColorStop(0, `rgb(${95 - highRatio * 70}, ${176 - highRatio * 120}, ${215 - highRatio * 150})`);
      gradient.addColorStop(0.5, `rgb(${126 - highRatio * 80}, ${194 - highRatio * 100}, ${220 - highRatio * 120})`);
      gradient.addColorStop(1, `rgb(${151 - highRatio * 60}, ${204 - highRatio * 80}, ${220 - highRatio * 80})`);
    }

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    // 높은 고도에서 별 표시
    if (altitudeRatio > 0.6) {
      const starOpacity = (altitudeRatio - 0.6) * 2.5;
      ctx.fillStyle = `rgba(255, 255, 255, ${starOpacity * 0.8})`;

      // 고정된 별 위치들
      const stars = [
        [0.1, 0.1], [0.3, 0.05], [0.5, 0.12], [0.7, 0.08], [0.9, 0.15],
        [0.15, 0.25], [0.45, 0.2], [0.75, 0.22], [0.85, 0.3],
        [0.2, 0.35], [0.6, 0.32], [0.95, 0.1], [0.05, 0.4]
      ];

      stars.forEach(([sx, sy]) => {
        const twinkle = Math.sin(Date.now() / 500 + sx * 10) * 0.3 + 0.7;
        ctx.globalAlpha = starOpacity * twinkle;
        ctx.beginPath();
        ctx.arc(sx * width, sy * height, 1.5, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
    }
  }, []);

  /**
   * 해 그리기
   */
  const drawSun = useCallback((ctx: CanvasRenderingContext2D, x: number, y: number) => {
    // 해 본체
    ctx.fillStyle = '#FFD700';
    ctx.beginPath();
    ctx.arc(x, y, 35, 0, Math.PI * 2);
    ctx.fill();

    // 햇살
    ctx.strokeStyle = '#FFA500';
    ctx.lineWidth = 3;
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(angle) * 42, y + Math.sin(angle) * 42);
      ctx.lineTo(x + Math.cos(angle) * 55, y + Math.sin(angle) * 55);
      ctx.stroke();
    }
  }, []);

  /**
   * 패럴랙스 구름 그리기
   */
  const drawCloudParallax = useCallback((
    ctx: CanvasRenderingContext2D,
    cloud: { x: number; y: number; size: number; layer: number; baseX: number },
    cameraX: number
  ) => {
    // 레이어별 패럴랙스 속도
    const parallaxSpeed = cloud.layer === 1 ? 0.2 : cloud.layer === 2 ? 0.5 : 0.8;
    const screenX = cloud.baseX - cameraX * parallaxSpeed;

    // 레이어별 투명도 (먼 구름은 더 연하게)
    const alpha = cloud.layer === 1 ? 0.6 : cloud.layer === 2 ? 0.75 : 0.9;

    ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
    ctx.beginPath();

    const r = cloud.size;
    // 뭉게구름 형태
    ctx.arc(screenX, cloud.y, r, 0, Math.PI * 2);
    ctx.arc(screenX - r * 0.7, cloud.y + r * 0.2, r * 0.6, 0, Math.PI * 2);
    ctx.arc(screenX + r * 0.7, cloud.y + r * 0.2, r * 0.6, 0, Math.PI * 2);
    ctx.arc(screenX - r * 0.3, cloud.y - r * 0.3, r * 0.5, 0, Math.PI * 2);
    ctx.arc(screenX + r * 0.3, cloud.y - r * 0.3, r * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }, []);

  /**
   * 새 그리기
   */
  const drawBird = useCallback((ctx: CanvasRenderingContext2D, x: number, y: number, frame: number) => {
    ctx.strokeStyle = '#374151';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';

    // 날갯짓 애니메이션
    const wingOffset = Math.sin(frame * 0.3) * 5;

    ctx.beginPath();
    // 왼쪽 날개
    ctx.moveTo(x - 8, y + wingOffset);
    ctx.quadraticCurveTo(x - 4, y - 3, x, y);
    // 오른쪽 날개
    ctx.quadraticCurveTo(x + 4, y - 3, x + 8, y + wingOffset);
    ctx.stroke();
  }, []);

  /**
   * 나무 그리기
   */
  const drawTree = useCallback((ctx: CanvasRenderingContext2D, x: number, groundY: number) => {
    // 나무 줄기
    ctx.fillStyle = '#8B4513';
    ctx.fillRect(x - 4, groundY - 35, 8, 35);

    // 나무 잎 (동글동글)
    ctx.fillStyle = '#228B22';
    ctx.beginPath();
    ctx.arc(x, groundY - 45, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x - 12, groundY - 35, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x + 12, groundY - 35, 14, 0, Math.PI * 2);
    ctx.fill();
  }, []);

  /**
   * 풀 그리기
   */
  const drawGrass = useCallback((ctx: CanvasRenderingContext2D, x: number, groundY: number) => {
    ctx.fillStyle = '#32CD32';
    // 풀 여러 줄기
    for (let i = -4; i <= 4; i += 2) {
      ctx.beginPath();
      ctx.moveTo(x + i, groundY);
      ctx.lineTo(x + i - 1, groundY - 12);
      ctx.lineTo(x + i + 1, groundY - 10);
      ctx.closePath();
      ctx.fill();
    }
  }, []);

  /**
   * 꽃 그리기
   */
  const drawFlower = useCallback((ctx: CanvasRenderingContext2D, x: number, groundY: number, color: string) => {
    // 줄기
    ctx.strokeStyle = '#228B22';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, groundY);
    ctx.lineTo(x, groundY - 18);
    ctx.stroke();

    // 꽃잎
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, groundY - 22, 6, 0, Math.PI * 2);
    ctx.fill();

    // 꽃 중심
    ctx.fillStyle = '#FFD700';
    ctx.beginPath();
    ctx.arc(x, groundY - 22, 2, 0, Math.PI * 2);
    ctx.fill();
  }, []);

  /**
   * 착지 먼지 파티클 생성
   */
  const addLandingDust = useCallback((x: number, y: number) => {
    const colors = ['#8B7355', '#D2B48C', '#C4A574'];
    for (let i = 0; i < 12; i++) {
      particlesRef.current.push({
        x: x + (Math.random() - 0.5) * 20,
        y: y,
        vx: (Math.random() - 0.5) * 80,
        vy: -Math.random() * 40 - 20,
        life: 0.8 + Math.random() * 0.4,
        maxLife: 1.2,
        size: 4 + Math.random() * 6,
        type: 'dust',
        color: colors[Math.floor(Math.random() * colors.length)]
      });
    }
  }, []);

  /**
   * 로켓 그리기
   */
  const drawRocket = useCallback((
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    rotation: number,
    scale: number = 1
  ) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.scale(scale, scale);

    // 로켓 크기
    const bodyWidth = 16;
    const bodyHeight = 50;

    // 로켓 몸체 (빨간색)
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.ellipse(0, 10, bodyWidth / 2, bodyHeight / 2, 0, 0, Math.PI * 2);
    ctx.fill();

    // 로켓 노즈콘 (진한 빨간색)
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(0, -bodyHeight / 2 - 15);
    ctx.lineTo(-bodyWidth / 2, bodyHeight / 2 - 25);
    ctx.lineTo(bodyWidth / 2, bodyHeight / 2 - 25);
    ctx.closePath();
    ctx.fill();

    // 흰색 줄무늬
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-bodyWidth / 2 + 2, -5, bodyWidth - 4, 8);
    ctx.fillRect(-bodyWidth / 2 + 2, 10, bodyWidth - 4, 5);

    // 창문
    ctx.fillStyle = '#3b82f6';
    ctx.beginPath();
    ctx.arc(0, -15, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1e40af';
    ctx.lineWidth = 1;
    ctx.stroke();

    // 날개 (왼쪽)
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(-bodyWidth / 2, bodyHeight / 2 - 10);
    ctx.lineTo(-bodyWidth / 2 - 12, bodyHeight / 2 + 10);
    ctx.lineTo(-bodyWidth / 2 - 8, bodyHeight / 2 - 5);
    ctx.lineTo(-bodyWidth / 2, bodyHeight / 2 - 15);
    ctx.closePath();
    ctx.fill();

    // 날개 (오른쪽)
    ctx.beginPath();
    ctx.moveTo(bodyWidth / 2, bodyHeight / 2 - 10);
    ctx.lineTo(bodyWidth / 2 + 12, bodyHeight / 2 + 10);
    ctx.lineTo(bodyWidth / 2 + 8, bodyHeight / 2 - 5);
    ctx.lineTo(bodyWidth / 2, bodyHeight / 2 - 15);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }, []);

  /**
   * 불꽃 이펙트 그리기
   */
  const drawFlame = useCallback((
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    intensity: number,
    rotation: number
  ) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);

    const flameHeight = 30 + Math.random() * 15;
    const flameWidth = 12 + Math.random() * 4;

    // 외부 불꽃 (주황색)
    const outerGradient = ctx.createRadialGradient(0, flameHeight / 2, 0, 0, flameHeight / 2, flameHeight);
    outerGradient.addColorStop(0, `rgba(255, 200, 50, ${intensity})`);
    outerGradient.addColorStop(0.5, `rgba(255, 120, 20, ${intensity * 0.8})`);
    outerGradient.addColorStop(1, `rgba(255, 50, 0, 0)`);

    ctx.fillStyle = outerGradient;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-flameWidth, flameHeight * 0.5, -flameWidth * 0.3, flameHeight);
    ctx.quadraticCurveTo(0, flameHeight * 1.2, flameWidth * 0.3, flameHeight);
    ctx.quadraticCurveTo(flameWidth, flameHeight * 0.5, 0, 0);
    ctx.fill();

    // 내부 불꽃 (흰색/노란색)
    const innerGradient = ctx.createRadialGradient(0, flameHeight * 0.3, 0, 0, flameHeight * 0.3, flameHeight * 0.6);
    innerGradient.addColorStop(0, `rgba(255, 255, 255, ${intensity})`);
    innerGradient.addColorStop(0.5, `rgba(255, 255, 100, ${intensity * 0.7})`);
    innerGradient.addColorStop(1, `rgba(255, 200, 50, 0)`);

    ctx.fillStyle = innerGradient;
    ctx.beginPath();
    ctx.moveTo(0, 5);
    ctx.quadraticCurveTo(-flameWidth * 0.5, flameHeight * 0.4, -flameWidth * 0.15, flameHeight * 0.7);
    ctx.quadraticCurveTo(0, flameHeight * 0.85, flameWidth * 0.15, flameHeight * 0.7);
    ctx.quadraticCurveTo(flameWidth * 0.5, flameHeight * 0.4, 0, 5);
    ctx.fill();

    ctx.restore();
  }, []);

  /**
   * 낙하산 그리기
   */
  const drawParachute = useCallback((
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    scale: number = 1
  ) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // 낙하산 캐노피
    const canopyWidth = 60;
    const canopyHeight = 35;

    // 메인 캐노피 (빨간색과 흰색 줄무늬)
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#ef4444' : '#ffffff';
      ctx.beginPath();
      const startAngle = Math.PI + (i / 8) * Math.PI;
      const endAngle = Math.PI + ((i + 1) / 8) * Math.PI;
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, canopyWidth / 2, startAngle, endAngle);
      ctx.closePath();
      ctx.fill();
    }

    // 줄
    ctx.strokeStyle = '#374151';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 8; i++) {
      const angle = Math.PI + (i / 8) * Math.PI;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * canopyWidth / 2, Math.sin(angle) * canopyWidth / 2);
      ctx.lineTo(0, canopyHeight + 25);
      ctx.stroke();
    }

    ctx.restore();
  }, []);

  /**
   * 파티클 업데이트 및 그리기
   */
  const updateAndDrawParticles = useCallback((
    ctx: CanvasRenderingContext2D,
    deltaTime: number
  ) => {
    const particles = particlesRef.current;

    // 파티클 업데이트
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * deltaTime;
      p.y += p.vy * deltaTime;
      p.life -= deltaTime;

      // 연기는 위로 올라감
      if (p.type === 'smoke') {
        p.vy -= 20 * deltaTime;
        p.size += 15 * deltaTime;
      }

      // 먼지는 중력 적용
      if (p.type === 'dust') {
        p.vy += 120 * deltaTime; // 중력
        p.vx *= 0.98; // 마찰
        p.size *= 0.99;
      }

      // 수명 다한 파티클 제거
      if (p.life <= 0) {
        particles.splice(i, 1);
      }
    }

    // 파티클 그리기
    particles.forEach(p => {
      const alpha = p.life / p.maxLife;

      if (p.type === 'smoke') {
        ctx.fillStyle = `rgba(150, 150, 150, ${alpha * 0.5})`;
      } else if (p.type === 'dust') {
        ctx.fillStyle = p.color ? `${p.color}${Math.floor(alpha * 255).toString(16).padStart(2, '0')}` : `rgba(139, 115, 85, ${alpha})`;
      } else {
        ctx.fillStyle = `rgba(255, ${150 + Math.random() * 50}, 0, ${alpha})`;
      }

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    });
  }, []);

  /**
   * 연기 파티클 생성
   */
  const addSmokeParticle = useCallback((x: number, y: number) => {
    particlesRef.current.push({
      x: x + (Math.random() - 0.5) * 20,
      y: y,
      vx: (Math.random() - 0.5) * 30,
      vy: Math.random() * 20,
      life: 1.5 + Math.random(),
      maxLife: 2.5,
      size: 5 + Math.random() * 5,
      type: 'smoke'
    });
  }, []);

  /**
   * 실시간 정보 오버레이 그리기 (미니 버전)
   * 상단 중앙에 얇은 바 형태로 표시
   */
  const drawOverlay = useCallback((
    ctx: CanvasRenderingContext2D,
    dataPoint: SimulationDataPoint | null,
    width: number
  ) => {
    if (!dataPoint) return;

    // 상태 이모지 결정
    let statusEmoji = '';
    switch (dataPoint.phase) {
      case FlightPhase.THRUST:
        statusEmoji = '🔥';
        break;
      case FlightPhase.COAST:
        statusEmoji = '🌙';
        break;
      case FlightPhase.DESCENT:
        statusEmoji = '🪂';
        break;
      case FlightPhase.LANDED:
        statusEmoji = '✅';
        break;
    }

    // 미니 텍스트 구성 (소수점 제거)
    const timeText = `${dataPoint.time.toFixed(1)}s`;
    const altText = `↑${dataPoint.altitude.toFixed(0)}m`;
    const xText = `→${Math.abs(dataPoint.x).toFixed(0)}m`;
    const velText = `${Math.abs(dataPoint.velocity).toFixed(0)}m/s`;

    // 박스 크기 계산 (10px 폰트, 매우 컴팩트)
    ctx.font = '10px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    const padX = 4;
    const itemSpacing = 6;
    const items = [timeText, altText, xText, velText, statusEmoji];

    let totalWidth = padX * 2;
    items.forEach((item, i) => {
      totalWidth += ctx.measureText(item).width;
      if (i < items.length - 1) totalWidth += itemSpacing;
    });

    const boxHeight = 16;
    const boxX = (width - totalWidth) / 2; // 중앙 정렬
    const boxY = 4;

    // 배경 박스 (반투명, 얇게)
    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, totalWidth, boxHeight, 3);
    ctx.fill();

    // 텍스트 그리기
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    let xPos = boxX + padX;
    const yPos = boxY + boxHeight / 2;

    // 시간 (흰색)
    ctx.fillText(timeText, xPos, yPos);
    xPos += ctx.measureText(timeText).width + itemSpacing;

    // 고도 (하늘색)
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText(altText, xPos, yPos);
    xPos += ctx.measureText(altText).width + itemSpacing;

    // 수평 거리 (녹색)
    ctx.fillStyle = '#86efac';
    ctx.fillText(xText, xPos, yPos);
    xPos += ctx.measureText(xText).width + itemSpacing;

    // 속도 (주황/빨간색 - 상승/하강)
    ctx.fillStyle = dataPoint.vy >= 0 ? '#fbbf24' : '#fca5a5';
    ctx.fillText(velText, xPos, yPos);
    xPos += ctx.measureText(velText).width + itemSpacing;

    // 상태 이모지
    ctx.fillStyle = '#ffffff';
    ctx.fillText(statusEmoji, xPos, yPos);

    // 텍스트 베이스라인 리셋
    ctx.textBaseline = 'alphabetic';
  }, []);

  /**
   * 메인 렌더링 루프 (2D 궤적 지원)
   */
  const render = useCallback((timestamp: number) => {
    const canvas = canvasRef.current;
    if (!canvas || data.length === 0) return;

    // Canvas 설정이 완료되지 않았으면 다음 프레임에서 재시도
    if (!canvasReadyRef.current) {
      animationRef.current = requestAnimationFrame(render);
      return;
    }

    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    // dpr을 고려한 논리적 크기 사용
    const dpr = dprRef.current;
    const width = canvas.width / dpr;
    const height = canvas.height / dpr;
    const maxAltitude = results?.maxAltitude || 100;
    const maxRange = results?.maxRange || 50;

    // 매 프레임 스케일 리셋 및 재적용 (컨텍스트 상태 보존)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // 고품질 렌더링 설정
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // deltaTime 계산
    const deltaTime = lastTimeRef.current ? (timestamp - lastTimeRef.current) / 1000 : 0;
    lastTimeRef.current = timestamp;

    // 현재 데이터 포인트
    const dataPoint = data[currentIndex] || data[0];
    setCurrentData(dataPoint);

    // 패딩 설정 (컴팩트하게)
    const padding = { top: 35, bottom: 50, left: 50, right: 20 };
    const availableWidth = width - padding.left - padding.right;
    const availableHeight = height - padding.top - padding.bottom;

    // 궤적 범위 계산 (발사 지점 0부터 최대 거리까지)
    const trajectoryMaxX = Math.max(maxRange, ...data.map(p => Math.abs(p.x)), 10);
    const trajectoryMaxY = Math.max(maxAltitude, ...data.map(p => p.altitude), 10);

    // 스케일 계산 (X, Y 독립적으로 - 궤적이 화면을 최대한 활용하도록)
    const scaleX = availableWidth / trajectoryMaxX;
    const scaleY = availableHeight / trajectoryMaxY;

    // 카메라 X 위치 계산 (로켓이 화면 왼쪽 1/3 지점에 위치하도록)
    // 로켓이 멀리 가면 카메라도 따라감 → 발사대는 왼쪽으로 밀려남
    const rocketX = Math.abs(dataPoint.x);
    const cameraOffsetX = Math.max(0, rocketX - availableWidth * 0.3 / scaleX);

    // 좌표 변환 함수 (월드 좌표 → 스크린 좌표, 카메라 오프셋 적용)
    // X축: 카메라 기준으로 변환
    // Y축: 아래(지면)에서 위로 증가
    const toScreenX = (x: number) => padding.left + (Math.abs(x) - cameraOffsetX) * scaleX;
    const toScreenY = (y: number) => height - padding.bottom - y * scaleY;

    // 지면 Y 위치
    const groundY = toScreenY(0);

    // 로켓 화면 위치
    const rocketScreenX = toScreenX(dataPoint.x);
    const rocketScreenY = toScreenY(dataPoint.altitude);

    // 카메라 X 위치 (패럴랙스용 - 기존 로직 유지)
    const cameraX = dataPoint.x * 0.5;

    // 하늘 그리기
    drawSky(ctx, width, height, dataPoint.altitude, maxAltitude);

    // 해 그리기 (오른쪽 상단)
    drawSun(ctx, width - 70, 60);

    // 패럴랙스 구름 그리기 (레이어 순서대로)
    cloudsRef.current
      .sort((a, b) => a.layer - b.layer)
      .forEach(cloud => {
        drawCloudParallax(ctx, cloud, cameraX);
      });

    // 새 업데이트 및 그리기
    birdsRef.current.forEach(bird => {
      bird.x += bird.speed;
      bird.frame++;
      if (bird.x > width + 50) bird.x = -50;
      drawBird(ctx, bird.x, bird.y, bird.frame);
    });

    // 지면 그리기 (확장된 지면)
    if (groundY < height + 100) {
      const groundGradient = ctx.createLinearGradient(0, Math.max(groundY, 0), 0, height);
      groundGradient.addColorStop(0, '#4ade80');
      groundGradient.addColorStop(0.3, '#22c55e');
      groundGradient.addColorStop(1, '#166534');
      ctx.fillStyle = groundGradient;
      ctx.fillRect(0, Math.max(groundY, 0), width, height - Math.max(groundY, 0));

      // 지면 요소 그리기 (나무, 풀, 꽃)
      groundElementsRef.current.forEach(elem => {
        const elemScreenX = elem.x - cameraX * 0.3;
        if (elemScreenX > -50 && elemScreenX < width + 50) {
          if (elem.type === 'tree') {
            drawTree(ctx, elemScreenX, groundY);
          } else if (elem.type === 'grass') {
            drawGrass(ctx, elemScreenX, groundY);
          } else if (elem.type === 'flower') {
            drawFlower(ctx, elemScreenX, groundY, elem.color || '#FF6B6B');
          }
        }
      });

      // 발사대 그리기 (시뮬레이션 좌표 0,0에 위치)
      // 카메라가 로켓을 따라가므로 발사대는 로켓이 멀어지면 왼쪽으로 밀려남
      const launchPadScreenX = toScreenX(0);
      // 화면 안에 있을 때만 그리기
      if (launchPadScreenX > -50 && launchPadScreenX < width + 50) {
        ctx.fillStyle = '#64748b';
        ctx.fillRect(launchPadScreenX - 15, groundY - 12, 30, 12);
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(launchPadScreenX - 2, groundY - 50, 4, 38);
      }
    }

    // 궤적 그리기 (선명하게)
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.6)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 3]);
    ctx.beginPath();
    for (let i = 0; i <= currentIndex && i < data.length; i++) {
      const point = data[i];
      const sx = toScreenX(point.x);
      const sy = toScreenY(point.altitude);
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // 파티클 업데이트 및 그리기
    updateAndDrawParticles(ctx, deltaTime);

    // 발사 시 연기 파티클 추가
    if (dataPoint.phase === FlightPhase.THRUST && isPlaying && groundY < height + 50) {
      if (Math.random() < 0.3) {
        addSmokeParticle(rocketScreenX, Math.min(groundY - 20, height - 50));
      }
    }

    // 로켓 회전 (속도 방향 기준)
    let rotation = 0;
    if (dataPoint.vx !== undefined && dataPoint.vy !== undefined) {
      const speed = Math.sqrt(dataPoint.vx * dataPoint.vx + dataPoint.vy * dataPoint.vy);
      if (speed > 0.1) {
        // 속도 벡터 방향으로 로켓 회전 (위쪽이 0도)
        rotation = -Math.atan2(dataPoint.vy, dataPoint.vx) + Math.PI / 2;
      }
      // 하강 시 낙하산 모드
      if (dataPoint.phase === FlightPhase.DESCENT) {
        rotation = Math.PI;
      }
    }

    // 로켓 스케일 (50% 축소)
    const rocketScale = 0.5;

    // 낙하산 그리기 (하강 중)
    if (dataPoint.phase === FlightPhase.DESCENT) {
      drawParachute(ctx, rocketScreenX, rocketScreenY - 30 * rocketScale, rocketScale);
    }

    // 로켓 그리기
    drawRocket(ctx, rocketScreenX, rocketScreenY, rotation, rocketScale);

    // 불꽃 그리기 (추진 중)
    if (dataPoint.phase === FlightPhase.THRUST) {
      // 불꽃 위치도 회전에 맞게 조정 (스케일 적용)
      const flameOffsetX = Math.sin(rotation) * 15 * rocketScale;
      const flameOffsetY = Math.cos(rotation) * 15 * rocketScale;
      drawFlame(ctx, rocketScreenX + flameOffsetX, rocketScreenY + flameOffsetY, 0.6, rotation);
    }

    // 착지 시 먼지 효과
    if (dataPoint.phase === FlightPhase.LANDED && !hasLandedRef.current) {
      hasLandedRef.current = true;
      addLandingDust(rocketScreenX, groundY);
    }
    // 리셋 시 착지 상태 초기화
    if (dataPoint.phase === FlightPhase.THRUST) {
      hasLandedRef.current = false;
    }

    // 정점 도달 이펙트
    if (results && Math.abs(dataPoint.time - results.apogeeTime) < 0.1) {
      ctx.fillStyle = 'rgba(255, 255, 100, 0.5)';
      ctx.beginPath();
      ctx.arc(rocketScreenX, rocketScreenY, 50 + Math.sin(timestamp / 100) * 10, 0, Math.PI * 2);
      ctx.fill();

      // 별 이펙트
      ctx.fillStyle = '#fef08a';
      for (let i = 0; i < 8; i++) {
        const angle = (timestamp / 500 + i * Math.PI / 4);
        const dist = 40 + Math.sin(timestamp / 200 + i) * 10;
        ctx.beginPath();
        ctx.arc(
          rocketScreenX + Math.cos(angle) * dist,
          rocketScreenY + Math.sin(angle) * dist,
          3,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
    }

    // 오버레이 그리기 (x 좌표 추가)
    drawOverlay(ctx, dataPoint, width);

    // 재생 중이면 다음 프레임으로
    if (isPlaying) {
      // 재생 속도에 따른 인덱스 증가
      const increment = Math.max(1, Math.round(playbackSpeed));
      if (currentIndex < data.length - 1) {
        setCurrentIndex(prev => Math.min(prev + increment, data.length - 1));
      } else {
        setIsPlaying(false);
      }
    }

    animationRef.current = requestAnimationFrame(render);
  }, [
    data,
    results,
    currentIndex,
    isPlaying,
    playbackSpeed,
    drawSky,
    drawSun,
    drawCloudParallax,
    drawBird,
    drawTree,
    drawGrass,
    drawFlower,
    drawRocket,
    drawFlame,
    drawParachute,
    drawOverlay,
    updateAndDrawParticles,
    addSmokeParticle,
    addLandingDust
  ]);

  // 캔버스 크기 조정 (고해상도 디스플레이 대응)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // 약간의 지연 후 크기 설정 (DOM 렌더링 완료 대기)
    const timer = setTimeout(() => {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;

      // rect.width가 너무 작으면 부모 크기 사용 (Canvas 기본값 300 문제 해결)
      const parent = canvas.parentElement;
      const displayWidth = rect.width > 100 ? rect.width : (parent?.clientWidth || 774);
      const displayHeight = rect.height > 100 ? rect.height : (parent?.clientHeight || 450);

      canvas.width = Math.floor(displayWidth * dpr);
      canvas.height = Math.floor(displayHeight * dpr);
      dprRef.current = dpr;

      // Canvas 준비 완료 플래그 설정
      canvasReadyRef.current = true;
    }, 100); // 100ms 지연

    // 리사이즈 이벤트
    const handleResize = () => {
      const rect = canvas.getBoundingClientRect();
      const parent = canvas.parentElement;
      const displayWidth = rect.width > 100 ? rect.width : parent?.clientWidth || 774;
      const displayHeight = rect.height > 100 ? rect.height : parent?.clientHeight || 400;

      if (displayWidth <= 0 || displayHeight <= 0) return;

      const dpr = window.devicePixelRatio || 1;
      dprRef.current = dpr;
      canvas.width = Math.floor(displayWidth * dpr);
      canvas.height = Math.floor(displayHeight * dpr);
    };

    window.addEventListener('resize', handleResize);
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(canvas);

    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', handleResize);
      resizeObserver.disconnect();
    };
  }, []);

  // 애니메이션 시작/정지
  useEffect(() => {
    animationRef.current = requestAnimationFrame(render);

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [render]);

  // data가 변경되면 애니메이션 상태 초기화 (새 시뮬레이션 시작 시)
  useEffect(() => {
    if (data.length > 0) {
      // 새 데이터가 들어오면 처음부터 재생
      setCurrentIndex(0);
      setCurrentData(null);
      particlesRef.current = [];
      lastTimeRef.current = 0;
      hasLandedRef.current = false;
      setIsPlaying(true); // 자동 재생 시작
    }
  }, [data]);

  // 컨트롤 핸들러
  const handlePlay = () => {
    if (currentIndex >= data.length - 1) {
      setCurrentIndex(0);
      particlesRef.current = [];
    }
    setIsPlaying(true);
  };

  const handlePause = () => setIsPlaying(false);

  const handleReset = () => {
    setIsPlaying(false);
    setCurrentIndex(0);
    setCurrentData(null);
    particlesRef.current = [];
    lastTimeRef.current = 0;
    hasLandedRef.current = false;
  };

  return (
    <div className="bg-white rounded-lg shadow-md p-4">
      <h2 className="text-sm font-semibold text-gray-600 mb-2">
        🎬 발사 시뮬레이션
      </h2>

      {/* 캔버스 - 항상 렌더링 */}
      <div className="relative rounded-lg overflow-hidden border border-gray-200 h-[450px]">
        <canvas
          ref={canvasRef}
          className="w-full h-full"
        />
        {/* 데이터 없을 때 오버레이 */}
        {data.length === 0 && (
          <div className="absolute inset-0 bg-gradient-to-b from-blue-200 to-blue-100 flex items-center justify-center">
            <div className="text-center text-gray-400">
              <div className="text-5xl mb-3">🚀</div>
              <p className="text-sm">시뮬레이션을 먼저 실행하세요</p>
            </div>
          </div>
        )}
      </div>

      {/* 컨트롤 - 데이터 있을 때만 */}
      {data.length > 0 && (
        <div className="mt-3">
          <AnimationControls
            isPlaying={isPlaying}
            playbackSpeed={playbackSpeed}
            progress={currentIndex / Math.max(data.length - 1, 1)}
            onPlay={handlePlay}
            onPause={handlePause}
            onReset={handleReset}
            onSpeedChange={setPlaybackSpeed}
            onSeek={(progress) => {
              setCurrentIndex(Math.floor(progress * (data.length - 1)));
            }}
          />
        </div>
      )}
    </div>
  );
}
