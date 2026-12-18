import { ENGINE_PRESETS } from './motors'
import { InputPanel } from './components/InputPanel'
import { SimulationChart } from './components/SimulationChart'
import { ResultsSummary } from './components/ResultsSummary'
import { LaunchAnimation } from './components/LaunchAnimation'
import { useSimulation } from './hooks/useSimulation'

function App() {
  const { data, results, simulate, reset, run, error } = useSimulation()
  return (
    <main>
      <header>
        <h1>모델 로켓 비행 시뮬레이터</h1>
        <a href="#model" onClick={() => document.getElementById('model')?.setAttribute('open', '')}>계산 모델과 출처 ↓</a>
      </header>
      <div className="workspace">
        <InputPanel applied={results.params} onSimulate={simulate} onReset={reset} error={error} />
        <div className="flight">
          <LaunchAnimation key={run.id} data={data} results={results} autoPlay={run.autoPlay} />
          <ResultsSummary results={results} />
        </div>
        <SimulationChart data={data} results={results} />
      </div>
      <details id="model" className="panel model">
        <summary>계산 모델과 출처</summary>
        <p><strong>엔진</strong> NAR의 1995년 정지 연소 시험을 바탕으로 만든 RASP 표를 선형 보간합니다. 누적 역적에 비례해 추진제를 소모합니다. 평균 추력 모드는 같은 총역적과 연소 시간을 사용합니다. 사출 지연 기본값은 엔진명 끝의 공칭 초 단위입니다.</p>
        <p><strong>자세</strong> 피치각은 오른쪽 수평이 0°, 수직이 90°입니다. 가이드 이탈 후 기체 축에 수직으로 작용하는 공기력, 압력중심과 무게중심의 간격, 회전 감쇠를 반영합니다. 관성모멘트는 균일한 원통으로 근사합니다. 기체 기본값은 예시이며 3차원 회전과 실속은 생략합니다.</p>
        <p><strong>바람</strong> 고도별 풍속은 10 m 기준 풍속 × (고도 ÷ 10 m)ᵅ로 계산합니다. 지수는 기본 0.14이며 1 m 이하는 1 m 값을 씁니다. 고도별 풍속을 끄면 전 구간에 같은 바람을 적용합니다. 바람은 시간에 따라 일정하며 지형과 돌풍은 생략합니다.</p>
        <p>공기 밀도 1.225 kg/m³, 중력 가속도 9.81 m/s²를 적용하고, 공기에 대한 상대 속도로 항력을 계산합니다. 4차 룽게쿠타 방법으로 최대 0.01초씩 적분하며 추력 표의 시각과 가이드 이탈, 연소 종료, 전개, 정점, 착지에서 구간을 나눕니다.</p>
        <p><strong>회수</strong> 연소가 끝나고 사출 지연 시간이 지나면 낙하산이 즉시 펼쳐진다고 가정합니다. 설정한 종단 하강 속력으로 전개 후 항력을 계산하며 기체 자체의 항력을 하한으로 둡니다. 착지 속력에는 수평 이동이 포함됩니다.</p>
        <p className="sources">NAR 시험 성적서 {ENGINE_PRESETS.map(preset =>
          <a href={preset.source} key={preset.id} target="_blank" rel="noreferrer">{preset.id} ↗</a>)}
          <a href="https://docs.nrel.gov/docs/fy13osti/56409.pdf#page=33" target="_blank" rel="noreferrer">NREL 풍속 모델 ↗</a>
        </p>
      </details>
    </main>
  )
}

export default App
