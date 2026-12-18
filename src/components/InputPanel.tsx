import { useState } from 'react'
import type { FormEvent } from 'react'
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { RocketParams } from '../types/rocket'
import { DEFAULT_ROCKET_PARAMS, ENGINE_PRESETS, engineParams } from '../types/rocket'
import { windAt } from '../simulation'

interface InputPanelProps {
  onSimulate: (params: RocketParams) => void
  onReset: () => void
  error: string
  applied: RocketParams
}

type NumericKey = Exclude<keyof RocketParams, 'windDirection' | 'parachute' | 'dynamicPitch' | 'useCurve' | 'motorId'>
interface Field {
  key: NumericKey
  label: string
  unit: string
  min: number
  max: number
  slider?: number
}

const body: Field[] = [
  { key: 'dryMass', label: '기체 질량', unit: 'g', min: 1, max: 5000 },
  { key: 'diameter', label: '지름', unit: 'mm', min: 1, max: 300 },
  { key: 'dragCoefficient', label: '항력 계수', unit: 'Cd', min: 0, max: 3 },
]
const attitude: Field[] = [
  { key: 'length', label: '기체 길이', unit: 'mm', min: 50, max: 3000 },
  { key: 'railLength', label: '가이드 길이', unit: 'm', min: 0, max: 5 },
  { key: 'stability', label: '정적 안정 여유', unit: 'cal', min: 0, max: 6 },
  { key: 'normalSlope', label: '수직력 기울기', unit: '/rad', min: 0, max: 25 },
  { key: 'damping', label: '피치 감쇠비', unit: '', min: 0, max: 2 },
]
const motor: Field[] = [
  { key: 'engineMass', label: '엔진 질량', unit: 'g', min: 1, max: 1000 },
  { key: 'propellantMass', label: '추진제 포함량', unit: 'g', min: 0, max: 1000 },
  { key: 'thrust', label: '평균 추력', unit: 'N', min: 0, max: 100 },
  { key: 'burnTime', label: '연소 시간', unit: '초', min: 0.01, max: 10 },
]
const launch: Field[] = [
  { key: 'launchAngle', label: '발사 각도', unit: '°', min: 30, max: 90, slider: 1 },
  { key: 'windSpeed', label: '10 m 풍속', unit: 'm/s', min: 0, max: 15, slider: 0.5 },
]
const recovery: Field[] = [
  { key: 'delay', label: '사출 지연', unit: '초', min: 0, max: 30 },
  { key: 'descentRate', label: '종단 하강 속력', unit: 'm/s', min: 1, max: 30 },
]

export function InputPanel({ onSimulate, onReset, error, applied }: InputPanelProps) {
  const [params, setParams] = useState(DEFAULT_ROCKET_PARAMS)
  const [empty, setEmpty] = useState<NumericKey[]>([])
  const preset = ENGINE_PRESETS.find(item => item.id === params.motorId)
  const modified = Object.keys(params).some(key =>
    params[key as keyof RocketParams] !== applied[key as keyof RocketParams])
  const shear = params.windExponent > 0

  function selectPreset(name: string) {
    const item = ENGINE_PRESETS.find(entry => entry.name === name)
    if (!item) {
      setParams({ ...params, motorId: null, useCurve: false, thrust: Number(params.thrust.toFixed(4)) })
      return
    }
    const values = engineParams(item)
    setParams({ ...params, ...values, useCurve: params.motorId === null || params.useCurve })
    setEmpty(empty.filter(key => !(key in values)))
  }

  function change(key: NumericKey, input: string) {
    setEmpty(keys => input === '' ? [...new Set([...keys, key])] : keys.filter(item => item !== key))
    setParams(prev => ({ ...prev, [key]: Number(input) }))
  }

  function field({ key, label, min, max, slider, unit }: Field) {
    return (
      <div className="field" key={key}>
        <label htmlFor={key}>{label}</label>
        {slider && <input type="range" aria-label={label + ' 조절'} min={min} max={max} step={slider}
          value={params[key]} onChange={event => change(key, event.target.value)} />}
        <input type="number" id={key} required min={min} max={max} step="any"
          value={empty.includes(key) ? '' : params[key]} onChange={event => change(key, event.target.value)} />
        <span>{unit}</span>
      </div>
    )
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    onSimulate(params)
  }

  function reset() {
    setParams(DEFAULT_ROCKET_PARAMS)
    setEmpty([])
    onReset()
  }

  const points = params.useCurve && preset ? preset.points : [
    { time: 0, thrust: params.thrust }, { time: params.burnTime, thrust: params.thrust },
  ]
  const peak = Math.max(...points.map(point => point.thrust))

  return (
    <form className="panel settings" onSubmit={submit}>
      <div className="section-title">
        <h2>비행 설정</h2>
        <button type="button" className="text-action" onClick={reset}>초기화</button>
      </div>
      <fieldset>
        <legend>엔진</legend>
        <select aria-label="엔진 프리셋" value={preset?.name ?? ''} onChange={event => selectPreset(event.target.value)}>
          {ENGINE_PRESETS.map(item => <option key={item.name}>{item.name}</option>)}
          <option value="">직접 입력</option>
        </select>
        {preset ? <>
          <div className="switch" role="group" aria-label="추력 모델">
            <button type="button" aria-pressed={params.useCurve} onClick={() => setParams({ ...params, useCurve: true })}>시험 곡선</button>
            <button type="button" aria-pressed={!params.useCurve} onClick={() => setParams({ ...params, useCurve: false })}>평균 추력</button>
          </div>
          <div className="motor-plot" aria-label="시간별 추력 미리보기">
            <ResponsiveContainer initialDimension={{ width: 250, height: 62 }}>
              <LineChart data={points} margin={{ top: 7, left: 4, bottom: 4, right: 4 }}>
                <XAxis dataKey="time" type="number" domain={[0, preset.burnTime]} hide />
                <YAxis domain={[0, Math.max(...preset.points.map(point => point.thrust))]} hide />
                <Tooltip labelFormatter={t => Number(t).toFixed(3) + '초'}
                  formatter={v => [Number(v).toFixed(2) + ' N', '추력']} />
                <Line dataKey="thrust" stroke="#147b79" strokeWidth={2.3} dot={false} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="motor-stats"><span>최대 {peak.toFixed(2)} N</span><span>{preset.burnTime.toFixed(2)}초</span><span>{preset.impulse.toFixed(2)} N·s</span></div>
          <p className="hint">엔진 {preset.mass} g · 추진제 {preset.propellantMass} g <a href={preset.source} target="_blank" rel="noreferrer">NAR 자료 ↗</a></p>
        </> : motor.map(field)}
      </fieldset>
      <fieldset>
        <legend>발사와 바람</legend>
        {launch.map(field)}
        <div className="direction switch" role="group" aria-label="바람이 불어가는 방향">
          {([180, 0] as const).map(direction =>
            <button key={direction} type="button" aria-pressed={params.windDirection === direction}
              onClick={() => setParams({ ...params, windDirection: direction })}>
              {direction === 0 ? '오른쪽으로 →' : '← 왼쪽으로'}
            </button>)}
        </div>
        <label className="check"><input type="checkbox" checked={shear}
          onChange={event => setParams({ ...params, windExponent: event.target.checked ? 0.14 : 0 })} /> 고도별 풍속</label>
        {shear && <>
          <div className="field"><label htmlFor="windExponent">풍속 지수</label>
            <input type="range" id="windExponent" value={params.windExponent} min="0.01" max="0.4" step="0.01"
              onChange={event => change('windExponent', event.target.value)} />
            <output>{params.windExponent.toFixed(2)}</output>
          </div>
          <p className="hint">지상 1 m · {Math.abs(windAt(params, 1)).toFixed(1)} m/s · 100 m · {Math.abs(windAt(params, 100)).toFixed(1)} m/s</p>
        </>}
      </fieldset>
      <fieldset>
        <legend>기체와 자세</legend>
        <label className="check"><input type="checkbox" checked={params.dynamicPitch}
          onChange={event => setParams({ ...params, dynamicPitch: event.target.checked })} /> 바람과 공기력에 따른 피치 회전</label>
        <details onInvalidCapture={event => { event.currentTarget.open = true }}>
          <summary>기체 설정 · 이륙 질량 {(params.dryMass + params.engineMass).toFixed(1)} g</summary>
          {body.map(field)}
          {params.dynamicPitch && <>
            {attitude.map(field)}
            <p className="hint">안정 여유 1 cal은 압력중심이 무게중심보다 기체 지름 하나만큼 뒤에 있는 상태입니다.</p>
          </>}
        </details>
      </fieldset>
      <fieldset>
        <legend>회수</legend>
        <label className="check"><input type="checkbox" checked={params.parachute}
          onChange={event => setParams({ ...params, parachute: event.target.checked })} /> 낙하산 사용</label>
        {params.parachute ? <>
          {recovery.map(field)}
          <p className="hint">연소 종료 후 {params.delay}초 뒤 전개 · 무풍 기준</p>
        </> : <p className="hint">착지까지 기체의 공기 저항만 적용합니다.</p>}
      </fieldset>
      {error && <p role="alert">{error} 마지막으로 계산한 결과가 표시됩니다.</p>}
      <button type="submit" className="primary-action">{modified ? '새 설정으로 실행' : '시뮬레이션 실행'}</button>
    </form>
  )
}
