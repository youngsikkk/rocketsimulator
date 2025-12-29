import { InputPanel } from './components/InputPanel';
import { SimulationChart } from './components/SimulationChart';
import { ResultsSummary } from './components/ResultsSummary';
import { LaunchAnimation } from './components/LaunchAnimation';
import { useSimulation } from './hooks/useSimulation';

/**
 * 모델 로켓 비행 시뮬레이터 - 메인 애플리케이션
 *
 * 레이아웃:
 * ┌──────────┬─────────────────────┬──────────┐
 * │ 파라미터  │   발사 애니메이션    │  결과    │
 * ├──────────┴─────────────────────┴──────────┤
 * │    고도 그래프     │     속도 그래프       │
 * └───────────────────────────────────────────┘
 */
function App() {
  const { data, results, isRunning, simulate, reset } = useSimulation();

  return (
    <div className="min-h-screen bg-gray-100">
      {/* 헤더 */}
      <header className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white py-3 px-6">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <h1 className="text-lg sm:text-xl font-bold">
            🚀 모델 로켓 비행 시뮬레이터
          </h1>
          <span className="text-xs text-blue-200 hidden sm:inline">
            오일러 방법 수치 시뮬레이션
          </span>
        </div>
      </header>

      {/* 메인 컨텐츠 */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        {/* 상단: 입력 + 애니메이션 + 결과 */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 mb-4">
          {/* 왼쪽: 입력 패널 */}
          <div className="lg:col-span-3 min-w-[280px]">
            <InputPanel
              onSimulate={simulate}
              onReset={reset}
              isRunning={isRunning}
            />
          </div>

          {/* 중앙: 발사 애니메이션 */}
          <div className="lg:col-span-6">
            <LaunchAnimation data={data} results={results} />
          </div>

          {/* 오른쪽: 결과 패널 */}
          <div className="lg:col-span-3">
            <ResultsSummary results={results} />
          </div>
        </div>

        {/* 하단: 그래프 2개 */}
        <SimulationChart data={data} results={results} />
      </main>
    </div>
  );
}

export default App;
