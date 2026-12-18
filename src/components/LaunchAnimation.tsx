import { useRef, useEffect, useState, useCallback } from 'react';
import type { SimulationDataPoint, SimulationResults } from '../types/rocket';
import { FlightPhase } from '../types/rocket';
import { motors } from '../motors';
import { AnimationControls } from './AnimationControls';

const phaseLabel = {
  ignition: '점화', thrust: '추진 중', coast: '관성 상승', descent: '자유 하강',
  recovery: '낙하산 전개', landed: '착지',
};

// 전개·정점·착지 표본은 간격이 일정하지 않으므로 시간으로 탐색한다.
function indexAtTime(data: SimulationDataPoint[], time: number) {
  let left = 0;
  let right = data.length - 1;
  while (left < right) {
    const middle = Math.ceil((left + right) / 2);
    if (data[middle].time <= time) left = middle;
    else right = middle - 1;
  }
  return left;
}

// 고도 눈금과 궤적은 같은 물리 좌표를 사용한다. 기체 크기는 가독성을 위해 확대한다.
function drawLandscape(ctx: CanvasRenderingContext2D, width: number, height: number,
  ground: number, scale: number, top: number, pad: number, angle: number) {
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#78b3dd');
  sky.addColorStop(0.63, '#d4eaf3');
  sky.addColorStop(1, '#faead3');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  const sunX = width * 0.82;
  const sunY = height * 0.26;
  const glow = ctx.createRadialGradient(sunX, sunY, 16, sunX, sunY, 86);
  glow.addColorStop(0, '#fff8d1bb');
  glow.addColorStop(1, '#fff8d100');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 86, sunY - 86, 172, 172);
  ctx.beginPath();
  ctx.arc(sunX, sunY, 17, 0, 2 * Math.PI);
  ctx.fillStyle = '#fff9e3';
  ctx.fill();

  // 화면 크기에 맞춰 겹쳐 그린 산등성이
  const colors = ['#9abac6', '#7097a5', '#497982', '#305d67'];
  colors.forEach((color, layer) => {
    ctx.beginPath();
    ctx.moveTo(0, ground);
    for (let x = 0; x <= width + 3; x += 3) {
      const u = x / width;
      const summit = Math.abs(u - 0.5) * 0.14 + 0.07;
      const ridge = Math.sin(14 * u + layer * 1.6) * 0.034 + Math.cos(35 * u - layer) * 0.015
        + Math.sin(91 * u + layer) * 0.006 + Math.cos(x * 0.74) * 0.002;
      ctx.lineTo(x, ground - height * (summit + ridge) * (1.14 - layer * 0.28));
    }
    ctx.lineTo(width, ground);
    ctx.fillStyle = color;
    ctx.fill();
  });
  ctx.fillStyle = '#284854';
  ctx.fillRect(0, ground, width, height - ground);
  ctx.fillStyle = '#52747b';
  ctx.fillRect(0, ground, width, 3);
  ctx.strokeStyle = '#27435e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(pad, ground);
  ctx.lineTo(pad + 52 * Math.cos(angle * Math.PI / 180), ground - 52 * Math.sin(angle * Math.PI / 180));
  ctx.stroke();
  ctx.fillStyle = '#22354a';
  ctx.fillRect(pad - 18, ground - 6, 36, 8);
  ctx.font = '11px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e5f4f6';
  ctx.fillText('발사점', pad, ground + 36);
  ctx.textAlign = 'left';
  const target = Math.max(top / 4, 0.01);
  const unit = 10 ** Math.floor(Math.log10(target));
  const interval = Math.ceil(target / unit) * unit;
  ctx.setLineDash([2, 5]);
  ctx.lineWidth = 1;
  for (let h = interval; h <= top && interval * scale > 19; h += interval) {
    const y = ground - 20 - h * scale;
    ctx.strokeStyle = '#ffffff75';
    ctx.beginPath();
    ctx.moveTo(48, y);
    ctx.lineTo(width - 10, y);
    ctx.stroke();
    ctx.fillStyle = '#23455e';
    ctx.fillText(Number(h.toPrecision(3)) + ' m', 9, y + 3);
  }
  ctx.setLineDash([]);
}

interface LaunchAnimationProps {
  data: SimulationDataPoint[];
  results: SimulationResults;
  autoPlay: boolean;
}

/**
 * 로켓 발사 애니메이션 컴포넌트
 *
 * Canvas API와 requestAnimationFrame을 사용하여 부드러운 60fps 애니메이션을 구현합니다.
 * 시뮬레이션 데이터를 기반으로 로켓의 실제 비행을 시각화합니다.
 */
export function LaunchAnimation({ data, results, autoPlay }: LaunchAnimationProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isPlaying, setIsPlaying] = useState(autoPlay);
  const [currentTime, setCurrentTime] = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [size, setSize] = useState({ width: 0, height: 0, dpr: 1 });
  const playhead = useRef(0);
  const lastFrame = useRef(0);
  const duration = results.totalFlightTime;
  const currentIndex = indexAtTime(data, currentTime);
  const dataPoint = data[currentIndex];
  const { params } = results;
  const motor = params.motorId ? motors[params.motorId] : null;
  const events = [
    { label: '연소 종료', time: params.burnTime },
    { label: '정점', time: results.apogeeTime },
    { label: '착지', time: duration },
  ];
  if (results.railExitTime !== null) events.push({ label: '가이드 이탈', time: results.railExitTime });
  if (results.deployment) events.push({ label: '전개', time: results.deployment.time });
  events.sort((a, b) => a.time - b.time);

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

  const hasLandedRef = useRef(false);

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

    // 로켓 몸체
    ctx.fillStyle = '#f7fbff';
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

    // 동체 띠
    ctx.fillStyle = '#193654';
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

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (autoPlay && window.matchMedia('(max-width: 810px)').matches) {
      canvas.closest('section')?.scrollIntoView({ block: 'start' });
    }
    const observer = new ResizeObserver(() => {
      const { width, height } = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      setSize({ width, height, dpr });
    });
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [autoPlay]);

  useEffect(() => {
    if (!isPlaying) return;
    let previous = performance.now();
    let frame: number;
    function tick(now: number) {
      const elapsed = Math.max(0, now - previous) / 1000;
      previous = now;
      playhead.current = Math.min(duration, playhead.current + elapsed * playbackSpeed);
      setCurrentTime(playhead.current);
      if (playhead.current >= duration) setIsPlaying(false);
      else frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [duration, isPlaying, playbackSpeed]);

  useEffect(() => {
    const ctx = canvasRef.current?.getContext('2d', { alpha: false });
    const { width, height, dpr } = size;
    if (!ctx || width === 0 || height === 0) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const deltaTime = Math.max(0, currentTime - lastFrame.current);
    lastFrame.current = currentTime;
    const maxAltitude = results.maxAltitude;
    const scale = Math.min((height - 146) / Math.max(maxAltitude, 1),
      (width - 104) / Math.max(2 * results.maxRange, 1));
    const toScreenX = (x: number) => width / 2 + x * scale;
    const toScreenY = (y: number) => height - 68 - y * scale;

    // 지면 Y 위치
    const groundY = height - 48;

    // 로켓 화면 위치
    const rocketScreenX = toScreenX(dataPoint.x);
    const rocketScreenY = toScreenY(dataPoint.altitude);

    drawLandscape(ctx, width, height, groundY, scale, maxAltitude, toScreenX(0), results.params.launchAngle);

    // 아직 비행하지 않은 구간은 점선으로 표시한다.
    const stride = Math.max(1, Math.ceil(data.length / 800));
    ctx.strokeStyle = 'rgba(20, 64, 107, 0.82)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 5]);
    ctx.beginPath();
    for (let i = currentIndex; i < data.length; i += stride) {
      const point = data[i];
      ctx.lineTo(toScreenX(point.x), toScreenY(point.altitude));
    }
    ctx.lineTo(toScreenX(results.landingX), toScreenY(0));
    ctx.stroke();
    // 실제로 통과한 구간
    ctx.strokeStyle = '#d64a29';
    ctx.lineWidth = 2;
    ctx.setLineDash([]);
    ctx.beginPath();
    for (let i = 0; i <= currentIndex; i += stride) {
      const point = data[i];
      const sx = toScreenX(point.x);
      const sy = toScreenY(point.altitude);
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.lineTo(rocketScreenX, rocketScreenY);
    ctx.stroke();

    // 파티클 업데이트 및 그리기
    updateAndDrawParticles(ctx, deltaTime);

    // 발사 시 연기 파티클 추가
    if (dataPoint.phase === FlightPhase.THRUST && isPlaying && groundY < height + 50) {
      if (Math.random() < 0.3) {
        addSmokeParticle(rocketScreenX, Math.min(groundY - 20, height - 50));
      }
    }

    // 화면은 위쪽을 0으로 하고 시계 방향으로 회전한다.
    const rotation = Math.PI / 2 - dataPoint.pitch;
    const rocketScale = 0.64;

    // 전개 시각 이후에만 캐노피를 표시한다.
    if (dataPoint.phase === FlightPhase.RECOVERY) {
      drawParachute(ctx, rocketScreenX, rocketScreenY - 72 * rocketScale, rocketScale);
    }

    // 로켓 그리기
    drawRocket(ctx, rocketScreenX, rocketScreenY, rotation, rocketScale);

    // 불꽃 그리기 (추진 중)
    if (dataPoint.thrust > 0 && currentTime > 0) {
      // 불꽃 위치도 회전에 맞게 조정 (스케일 적용)
      const flameOffsetX = Math.sin(rotation) * 15 * rocketScale;
      const flameOffsetY = Math.cos(rotation) * 15 * rocketScale;
      drawFlame(ctx, rocketScreenX - flameOffsetX, rocketScreenY + flameOffsetY, 0.25 + 0.75 * dataPoint.thrust / results.peakThrust, rotation);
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

  }, [
    data, results, currentIndex, currentTime, dataPoint, isPlaying, size,
    drawRocket, drawFlame, drawParachute, updateAndDrawParticles, addSmokeParticle, addLandingDust,
  ]);

  function seekTo(time: number) {
    playhead.current = time;
    lastFrame.current = playhead.current;
    particlesRef.current = [];
    hasLandedRef.current = false;
    setCurrentTime(playhead.current);
    if (time === duration) setIsPlaying(false);
  }

  const phase = currentTime === 0 ? '발사 대기' :
    currentTime === results.apogeeTime ? '정점 도달' : phaseLabel[dataPoint.phase];

  return (
    <section className="panel animation">
      <div className="section-title">
        <h2>비행 재생 <small>{motor?.name ?? '직접 입력'} · {params.useCurve ? '시험 곡선' : '평균 추력'}</small></h2>
        <span className="phase">{phase}</span>
      </div>
      <div className="flight-scene">
        <canvas ref={canvasRef} aria-label="발사점을 기준으로 좌우로 이동하는 로켓의 비행 궤적" />
        <div className="flight-caption">
          {params.launchAngle}° · {params.dynamicPitch ? '피치 회전' : '자세 고정'} · {params.parachute ? '낙하산 사용' : '낙하산 없음'}
        </div>
      </div>
      <div className="readout">
        <span>시간 <b>{currentTime.toFixed(2)} s</b></span>
        <span>고도 <b>{dataPoint.altitude.toFixed(1)} m</b></span>
        <span>위치 x <b>{dataPoint.x.toFixed(2)} m</b></span>
        <span>속력 <b>{dataPoint.velocity.toFixed(1)} m/s</b></span>
        <span>추력 <b>{dataPoint.thrust.toFixed(2)} N</b></span>
        <span>피치각 <b>{(dataPoint.pitch * 180 / Math.PI).toFixed(1)}°</b></span>
        <span>현재 풍속 <b>{dataPoint.wind === 0 ? '' : dataPoint.wind > 0 ? '→ ' : '← '}{Math.abs(dataPoint.wind).toFixed(1)} m/s</b></span>
        <span>질량 <b>{dataPoint.mass.toFixed(1)} g</b></span>
      </div>
      <AnimationControls
        isPlaying={isPlaying}
        playbackSpeed={playbackSpeed}
        progress={currentTime / duration}
        onPlay={() => {
          if (currentTime >= duration) seekTo(0);
          setIsPlaying(true);
        }}
        onPause={() => setIsPlaying(false)}
        onReset={() => { setIsPlaying(false); seekTo(0); }}
        onSpeedChange={setPlaybackSpeed}
        onSeek={progress => seekTo(progress * duration)}
      />
      <div className="jumps" role="group" aria-label="비행 시점으로 이동">
        {events.map(event => <button key={event.label} onClick={() => {
          setIsPlaying(false);
          seekTo(event.time);
        }}>{event.label} <b>{event.time.toFixed(2)}s</b></button>)}
      </div>
    </section>
  );
}
