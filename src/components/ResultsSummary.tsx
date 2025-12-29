import type { SimulationResults } from '../types/rocket';

interface ResultsSummaryProps {
  results: SimulationResults | null;
}

/**
 * 결과 요약 컴포넌트 (세로 배치 버전)
 * 애니메이션 옆에 배치되는 컴팩트한 결과 패널
 */
export function ResultsSummary({ results }: ResultsSummaryProps) {
  // 결과가 없으면 빈 상태 표시
  if (!results) {
    return (
      <div className="bg-white rounded-lg shadow-md p-4">
        <h2 className="text-sm font-semibold text-gray-600 mb-2">
          📊 결과
        </h2>
        <div className="text-center text-gray-400 py-8 text-xs">
          시뮬레이션 실행 후<br />결과가 표시됩니다
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow-md p-4">
      <h2 className="text-sm font-semibold text-gray-600 mb-2">
        📊 결과
      </h2>

      {/* 주요 결과 - 세로 배치 */}
      <div className="space-y-2">
        {/* 최대 고도 (하이라이트) */}
        <div className="bg-blue-50 border border-blue-200 rounded p-2">
          <div className="text-[10px] text-blue-500 uppercase tracking-wide">최대 고도</div>
          <div className="text-xl font-bold text-blue-600">
            {results.maxAltitude.toFixed(1)}
            <span className="text-xs font-normal ml-0.5">m</span>
          </div>
        </div>

        {/* 비거리 (하이라이트) */}
        <div className="bg-green-50 border border-green-200 rounded p-2">
          <div className="text-[10px] text-green-500 uppercase tracking-wide">비거리</div>
          <div className="text-xl font-bold text-green-600">
            {results.range.toFixed(1)}
            <span className="text-xs font-normal ml-0.5">m</span>
          </div>
        </div>

        {/* 최대 속도 */}
        <div className="bg-gray-50 border border-gray-200 rounded p-2">
          <div className="text-[10px] text-gray-500 uppercase tracking-wide">최대 속도</div>
          <div className="text-lg font-bold text-gray-700">
            {results.maxVelocity.toFixed(1)}
            <span className="text-xs font-normal ml-0.5">m/s</span>
          </div>
        </div>

        {/* 비행 시간 */}
        <div className="bg-gray-50 border border-gray-200 rounded p-2">
          <div className="text-[10px] text-gray-500 uppercase tracking-wide">비행 시간</div>
          <div className="text-lg font-bold text-gray-700">
            {results.totalFlightTime.toFixed(1)}
            <span className="text-xs font-normal ml-0.5">초</span>
          </div>
        </div>
      </div>

      {/* 추가 정보 (접힘) */}
      <details className="mt-3">
        <summary className="text-[10px] text-gray-400 cursor-pointer hover:text-gray-600">
          상세 보기
        </summary>
        <div className="mt-2 pt-2 border-t border-gray-100 text-[11px] text-gray-500 space-y-1">
          <div className="flex justify-between">
            <span>착륙 위치</span>
            <span className="font-medium">{results.landingX >= 0 ? '+' : ''}{results.landingX.toFixed(1)}m</span>
          </div>
          <div className="flex justify-between">
            <span>정점 시간</span>
            <span className="font-medium">{results.apogeeTime.toFixed(1)}초</span>
          </div>
          <div className="flex justify-between">
            <span>연소종료 고도</span>
            <span className="font-medium">{results.burnoutAltitude.toFixed(1)}m</span>
          </div>
          <div className="flex justify-between">
            <span>연소종료 속도</span>
            <span className="font-medium">{results.burnoutVelocity.toFixed(1)}m/s</span>
          </div>
        </div>
      </details>
    </div>
  );
}
