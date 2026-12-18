import type { SimulationResults } from '../types/rocket'

export function ResultsSummary({ results: r }: { results: SimulationResults }) {
  const metrics = [
    ['최대 고도', r.maxAltitude, 'm'],
    ['비거리', r.range, 'm'],
    ['최대 속력', r.maxVelocity, 'm/s'],
    ['비행 시간', r.totalFlightTime, '초'],
  ] as const
  const { params, deployment } = r
  const direction = r.landingX < 0 ? '왼쪽' : '오른쪽'
  const recovery = deployment
    ? deployment.time.toFixed(2) + '초 · ' + deployment.altitude.toFixed(1) + ' m'
    : params.parachute ? '전개 전 착지' : '사용 안 함'

  return (
    <section className="panel summary" aria-label="비행 결과">
      <h2>비행 결과</h2>
      <dl className="metrics">
        {metrics.map(([label, value, unit]) => <div key={label}>
          <dt>{label}</dt><dd>{value.toFixed(1)} <small>{unit}</small></dd>
        </div>)}
      </dl>
      <dl className="events">
        <div><dt>최대 추력</dt><dd>{r.peakThrust.toFixed(2)} N</dd></div>
        <div><dt>이륙 시점</dt><dd>{r.liftOffTime.toFixed(3)}초</dd></div>
        <div><dt>연소 종료</dt><dd>{params.burnTime.toFixed(2)}초 · {r.burnoutAltitude.toFixed(1)} m</dd></div>
        <div><dt>연소 종료 속력</dt><dd>{r.burnoutVelocity.toFixed(1)} m/s</dd></div>
        <div><dt>연소 종료 피치각</dt><dd>{(r.burnoutPitch * 180 / Math.PI).toFixed(1)}°</dd></div>
        <div><dt>정점 풍속</dt><dd>{r.windAtApogee === 0 ? '무풍' : (r.windAtApogee > 0 ? '→ ' : '← ') + Math.abs(r.windAtApogee).toFixed(2) + ' m/s'}</dd></div>
        <div><dt>정점 도달</dt><dd>{r.apogeeTime.toFixed(2)}초</dd></div>
        <div><dt>낙하산 전개</dt><dd>{recovery}</dd></div>
        <div><dt>착륙 위치</dt><dd>{r.landingX === 0 ? '발사점' : direction + ' ' + r.range.toFixed(2) + ' m'}</dd></div>
        <div><dt>착지 직전 속력</dt><dd>{r.landingVelocity.toFixed(2)} m/s</dd></div>
        <div><dt>수직 하강 속력</dt><dd>{r.landingDescentRate.toFixed(2)} m/s</dd></div>
      </dl>
      {deployment && deployment.vy > 0 && <p className="hint">정점에 도달하기 전, 상승 중에 낙하산이 펼쳐집니다.</p>}
    </section>
  )
}
