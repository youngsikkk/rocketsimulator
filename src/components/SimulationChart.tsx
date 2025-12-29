import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts';
import type { SimulationDataPoint, SimulationResults } from '../types/rocket';

interface SimulationChartProps {
  data: SimulationDataPoint[];
  results: SimulationResults | null;
}

/**
 * 시뮬레이션 차트 컴포넌트
 *
 * Recharts 라이브러리를 사용하여 고도-시간 및 속도-시간 그래프를 표시합니다.
 * 2개의 차트를 가로로 배치하여 공간 효율성을 높입니다.
 */
export function SimulationChart({ data, results }: SimulationChartProps) {
  // 데이터가 없을 때 안내 메시지 표시
  if (data.length === 0) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-lg shadow-md p-4 h-48 flex items-center justify-center">
          <div className="text-center text-gray-400 text-sm">
            <p>🎯 궤적 그래프</p>
            <p className="text-xs mt-1">시뮬레이션 실행 후 표시됩니다</p>
          </div>
        </div>
        <div className="bg-white rounded-lg shadow-md p-4 h-48 flex items-center justify-center">
          <div className="text-center text-gray-400 text-sm">
            <p>📈 고도 그래프</p>
            <p className="text-xs mt-1">시뮬레이션 실행 후 표시됩니다</p>
          </div>
        </div>
        <div className="bg-white rounded-lg shadow-md p-4 h-48 flex items-center justify-center">
          <div className="text-center text-gray-400 text-sm">
            <p>📉 속도 그래프</p>
            <p className="text-xs mt-1">시뮬레이션 실행 후 표시됩니다</p>
          </div>
        </div>
      </div>
    );
  }

  // 그래프에 표시할 데이터 샘플링 (성능 최적화)
  const sampledData = data.length > 300
    ? data.filter((_, index) => index % Math.ceil(data.length / 300) === 0)
    : data;

  // 시간 기반 툴팁
  const TimeTooltip = ({ active, payload, label }: {
    active?: boolean;
    payload?: Array<{ value: number; name: string; color: string }>;
    label?: number;
  }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white/95 px-2 py-1 border border-gray-200 rounded shadow text-xs">
          <span className="text-gray-600">{label?.toFixed(1)}s: </span>
          <span style={{ color: payload[0].color }} className="font-medium">
            {payload[0].value.toFixed(1)}
            {payload[0].name === '고도' ? 'm' : 'm/s'}
          </span>
        </div>
      );
    }
    return null;
  };

  // 궤적 툴팁
  const TrajectoryTooltip = ({ active, payload }: {
    active?: boolean;
    payload?: Array<{ value: number; name: string; payload: SimulationDataPoint }>;
  }) => {
    if (active && payload && payload.length && payload[0].payload) {
      const point = payload[0].payload;
      return (
        <div className="bg-white/95 px-2 py-1 border border-gray-200 rounded shadow text-xs">
          <div className="text-gray-600">t={point.time.toFixed(1)}s</div>
          <div>
            <span className="text-green-600">x: {point.x.toFixed(1)}m</span>
            <span className="mx-1">|</span>
            <span className="text-blue-600">y: {point.altitude.toFixed(1)}m</span>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {/* 궤적 그래프 (x-y) */}
      <div className="bg-white rounded-lg shadow-md p-4">
        <h3 className="text-sm font-semibold text-gray-700 mb-3">
          🎯 궤적 (x-y)
        </h3>
        <div className="w-full h-[176px]">
          <ResponsiveContainer width="100%" height="100%" minWidth={200}>
            <LineChart data={sampledData} margin={{ top: 5, right: 10, left: -5, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis
                dataKey="x"
                tick={{ fontSize: 10 }}
                tickFormatter={(v) => `${v.toFixed(0)}`}
                label={{ value: 'x(m)', position: 'bottom', fontSize: 10, offset: -5 }}
              />
              <YAxis
                dataKey="altitude"
                tick={{ fontSize: 10 }}
                tickFormatter={(v) => `${v.toFixed(0)}`}
                width={35}
                label={{ value: 'y(m)', angle: -90, position: 'insideLeft', fontSize: 10, offset: 10 }}
              />
              <Tooltip content={<TrajectoryTooltip />} />
              <ReferenceLine x={0} stroke="#9ca3af" strokeWidth={1} />
              <ReferenceLine y={0} stroke="#9ca3af" strokeWidth={1} />
              <Line
                type="monotone"
                dataKey="altitude"
                stroke="#10b981"
                strokeWidth={2}
                dot={false}
                name="궤적"
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <p className="text-[10px] text-gray-400 mt-1 text-center">
          {results ? `비거리: ${results.range.toFixed(1)}m` : ''}
        </p>
      </div>

      {/* 고도-시간 그래프 */}
      <div className="bg-white rounded-lg shadow-md p-4">
        <h3 className="text-sm font-semibold text-gray-700 mb-3">
          📈 고도 (m)
        </h3>
        <div className="w-full h-[176px]">
          <ResponsiveContainer width="100%" height="100%" minWidth={200}>
            <LineChart data={sampledData} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis
                dataKey="time"
                tick={{ fontSize: 10 }}
                tickFormatter={(v) => `${v.toFixed(0)}s`}
              />
              <YAxis
                tick={{ fontSize: 10 }}
                tickFormatter={(v) => `${v.toFixed(0)}`}
                width={35}
              />
              <Tooltip content={<TimeTooltip />} />
              {results && (
                <ReferenceLine
                  x={results.apogeeTime}
                  stroke="#f97316"
                  strokeDasharray="4 4"
                  strokeWidth={1}
                />
              )}
              <Line
                type="monotone"
                dataKey="altitude"
                stroke="#2563eb"
                strokeWidth={2}
                dot={false}
                name="고도"
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 속도-시간 그래프 */}
      <div className="bg-white rounded-lg shadow-md p-4">
        <h3 className="text-sm font-semibold text-gray-700 mb-3">
          📉 속도 (m/s)
        </h3>
        <div className="w-full h-[176px]">
          <ResponsiveContainer width="100%" height="100%" minWidth={200}>
            <LineChart data={sampledData} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis
                dataKey="time"
                tick={{ fontSize: 10 }}
                tickFormatter={(v) => `${v.toFixed(0)}s`}
              />
              <YAxis
                tick={{ fontSize: 10 }}
                tickFormatter={(v) => `${v.toFixed(0)}`}
                width={35}
              />
              <Tooltip content={<TimeTooltip />} />
              <ReferenceLine y={0} stroke="#9ca3af" strokeWidth={1} />
              <Line
                type="monotone"
                dataKey="velocity"
                stroke="#dc2626"
                strokeWidth={2}
                dot={false}
                name="속도"
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <p className="text-[10px] text-gray-400 mt-1 text-right">
          ↑상승 / ↓하강
        </p>
      </div>
    </div>
  );
}
