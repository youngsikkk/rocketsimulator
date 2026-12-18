import { useState } from 'react'
import {
  CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer,
  Scatter, ScatterChart, Tooltip, XAxis, YAxis,
} from 'recharts'
import type { SimulationDataPoint, SimulationResults } from '../types/rocket'

interface ChartProps {
  data: SimulationDataPoint[]
  results: SimulationResults
}

function tick(value: number) {
  return String(Number(value.toPrecision(4)))
}

// 1, 2, 5 단위로 간격을 잡아 원점과 짧은 음수 구간도 읽을 수 있게 한다.
function horizontalAxis(data: SimulationDataPoint[], key: 'x' | 'wind') {
  let min = 0
  let max = 0
  for (const point of data) {
    min = Math.min(min, point[key])
    max = Math.max(max, point[key])
  }
  if (min === max) return [-1, -0.5, 0, 0.5, 1]
  const target = (max - min) / 5
  const scale = 10 ** Math.floor(Math.log10(target))
  const step = (target <= scale ? 1 : target <= 2 * scale ? 2 : target <= 5 * scale ? 5 : 10) * scale
  const ticks: number[] = []
  for (let i = Math.floor(min / step); i <= Math.ceil(max / step); i++) ticks.push(i * step)
  return ticks
}

function PlotTooltip({ active, payload }: {
  active?: boolean
  payload?: ReadonlyArray<{ payload?: SimulationDataPoint }>
}) {
  const p = payload?.[0]?.payload
  if (!active || !p) return null
  return <div className="plot-tooltip">
    <b>{p.time.toFixed(2)}초</b>
    <p>위치 x {p.x.toFixed(2)} m</p>
    <p>고도 {p.altitude.toFixed(2)} m</p>
    <p>속력 {p.velocity.toFixed(2)} m/s</p>
    <p>수직 속도 {p.vy.toFixed(2)} m/s</p>
    <p>추력 {p.thrust.toFixed(2)} N</p>
    <p>피치각 {(p.pitch * 180 / Math.PI).toFixed(1)}°</p>
    <p>수평풍 {p.wind.toFixed(2)} m/s</p>
  </div>
}

const margin = { left: 0, top: 8, right: 14, bottom: 4 }
const timePlots = [
  { key: 'altitude', title: '고도', unit: 'm', color: '#1966d2' },
  { key: 'velocity', title: '지면 기준 속력', unit: 'm/s', color: '#d45326' },
] as const

const dynamicsPlots = [
  { key: 'thrust', title: '엔진 추력', unit: 'N', color: '#c65024' },
  { key: 'degrees', title: '기체 피치각', unit: '°', color: '#4a61b0' },
] as const

export function SimulationChart({ data, results }: ChartProps) {
  const [advanced, setAdvanced] = useState(false)
  const stride = Math.ceil(data.length / 350)
  const sampled = data.filter((point, i) =>
    i % stride === 0 || i === data.length - 1 || point.phase !== data[i - 1]?.phase ||
    point.time === results.apogeeTime || point.time === results.railExitTime || point.velocity === results.maxVelocity)
  const horizontal = advanced ? 'wind' : 'x'
  const ticks = horizontalAxis(data, horizontal)
  const burn = data.filter(point => point.time <= results.params.burnTime)
  if (!results.params.useCurve) {
    // 연소 종료의 계단 모양을 보존한다.
    burn.splice(-1, 0, { ...burn[burn.length - 1], thrust: results.params.thrust })
  }
  const end = results.deployment?.time ?? Infinity
  const pitch = data.filter(point => point.time < end)
  const pitchStride = Math.ceil(pitch.length / 450)
  const rotation = pitch.filter((point, i) => i % pitchStride === 0 || i === pitch.length - 1 ||
    point.time === results.railExitTime || point.time === results.params.burnTime)
    .map(point => ({ ...point, degrees: point.pitch * 180 / Math.PI }))

  return (
    <section className="analysis-section" aria-label="비행 그래프">
      <div className="section-title">
        <h2>비행 분석</h2>
        <div className="switch" role="group" aria-label="그래프 종류">
          <button aria-pressed={!advanced} onClick={() => setAdvanced(false)}>궤적·고도·속력</button>
          <button aria-pressed={advanced} onClick={() => setAdvanced(true)}>바람·추력·자세</button>
        </div>
      </div>
      <div className="plots">
        <article className="panel">
          <h2>{advanced ? '고도별 바람' : '비행 궤적'} <small>고도 (m)</small></h2>
          <div className="plot">
            <ResponsiveContainer initialDimension={{ width: 280, height: 170 }}>
              <ScatterChart margin={margin}>
                <CartesianGrid strokeDasharray="3 4" />
                <XAxis type="number" dataKey={horizontal} ticks={ticks} domain={[ticks[0], ticks[ticks.length - 1]]}
                  tickFormatter={tick} minTickGap={12} />
                <YAxis type="number" dataKey="altitude" width={40} tickFormatter={tick} />
                <ReferenceLine x={0} stroke="#8391a4" />
                <Tooltip content={<PlotTooltip />} />
                <Scatter data={sampled} line={{ stroke: '#087e70', strokeWidth: 2.2 }}
                  shape={<circle r={5} fill="transparent" />} isAnimationActive={false} />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
          <p className="hint">{advanced ? '수평풍 (m/s)' : '수평 위치 (m)'} · 오른쪽이 +</p>
        </article>
        {(advanced ? dynamicsPlots : timePlots).map(plot => {
          const series = plot.key === 'thrust' ? burn : plot.key === 'degrees' ? rotation : sampled
          return <article className="panel" key={plot.key}>
            <h2>{plot.title} <small>{plot.unit}</small></h2>
            <div className="plot">
              <ResponsiveContainer initialDimension={{ width: 280, height: 170 }}>
                <LineChart data={series} margin={margin}>
                  <CartesianGrid strokeDasharray="3 4" />
                  <XAxis type="number" dataKey="time" domain={[0, 'dataMax']} tickFormatter={tick} minTickGap={15} />
                  <YAxis width={40} domain={plot.key === 'degrees' ? ['auto', 'auto'] : [0, 'auto']} tickFormatter={tick} />
                  <Tooltip content={<PlotTooltip />} />
                  {!advanced && <ReferenceLine x={results.apogeeTime} stroke="#a95515" strokeDasharray="4 3" />}
                  {!advanced && results.deployment && <ReferenceLine x={results.deployment.time} stroke="#087e70" strokeDasharray="3 2" />}
                  <Line dataKey={plot.key} name={plot.title} type="linear" stroke={plot.color}
                    strokeWidth={2.2} dot={false} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <p className="hint">시간 (초) · {plot.key === 'thrust' ? '점화부터 연소 종료까지' :
              plot.key === 'degrees' ? (results.deployment ? '낙하산 전개 전까지' : '착지까지') :
              <><span className="peak">정점</span>{results.deployment && <> · <span className="deployed">낙하산 전개</span></>}</>}</p>
          </article>
        })}
      </div>
    </section>
  )
}
