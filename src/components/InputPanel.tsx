import { useState } from 'react';
import type { RocketParams } from '../types/rocket';
import { ENGINE_PRESETS, DEFAULT_ROCKET_PARAMS } from '../types/rocket';

interface InputPanelProps {
  onSimulate: (params: RocketParams) => void;
  onReset: () => void;
  isRunning: boolean;
}

/**
 * 입력 패널 컴포넌트 (컴팩트 버전)
 * 좁은 사이드바에 맞게 최적화된 입력 폼
 */
export function InputPanel({ onSimulate, onReset, isRunning }: InputPanelProps) {
  const [params, setParams] = useState<RocketParams>(DEFAULT_ROCKET_PARAMS);

  const handleChange = (field: keyof RocketParams) => (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const value = parseFloat(e.target.value) || 0;
    setParams(prev => ({ ...prev, [field]: value }));
  };

  const handlePresetSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const presetName = e.target.value;
    if (presetName === '') return;

    const preset = ENGINE_PRESETS.find(p => p.name === presetName);
    if (preset) {
      setParams(prev => ({
        ...prev,
        thrust: preset.thrust,
        burnTime: preset.burnTime,
        engineMass: preset.mass,
      }));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onReset();  // 먼저 리셋
    onSimulate(params);
  };

  const handleReset = () => {
    setParams(DEFAULT_ROCKET_PARAMS);
    onReset();
  };

  // 컴팩트 입력 필드 컴포넌트
  const CompactInput = ({
    label,
    value,
    field,
    unit,
    step = '1'
  }: {
    label: string;
    value: number;
    field: keyof RocketParams;
    unit: string;
    step?: string;
  }) => (
    <div className="flex items-center gap-2">
      <label className="text-xs text-gray-600 w-16 shrink-0">{label}</label>
      <div className="flex-1 flex items-center gap-1">
        <input
          type="number"
          value={value}
          onChange={handleChange(field)}
          step={step}
          className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
        />
        <span className="text-xs text-gray-400 w-8">{unit}</span>
      </div>
    </div>
  );

  return (
    <div className="bg-white rounded-lg shadow-md p-4 overflow-hidden">
      <h2 className="text-sm font-semibold text-gray-600 mb-2">
        🚀 파라미터
      </h2>

      <form onSubmit={handleSubmit} className="space-y-3 overflow-hidden">
        {/* 엔진 프리셋 */}
        <div>
          <label className="block text-xs text-gray-500 mb-1">엔진 프리셋</label>
          <select
            onChange={handlePresetSelect}
            className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value="">직접 입력</option>
            {ENGINE_PRESETS.map(preset => (
              <option key={preset.name} value={preset.name}>
                {preset.name}
              </option>
            ))}
          </select>
        </div>

        {/* 기체 정보 */}
        <div className="space-y-2">
          <div className="text-[10px] text-gray-400 uppercase tracking-wide">기체</div>
          <CompactInput label="건조중량" value={params.dryMass} field="dryMass" unit="g" />
          <CompactInput label="직경" value={params.diameter} field="diameter" unit="mm" />
          <CompactInput label="항력계수" value={params.dragCoefficient} field="dragCoefficient" unit="Cd" step="0.05" />
        </div>

        {/* 엔진 정보 */}
        <div className="space-y-2">
          <div className="text-[10px] text-gray-400 uppercase tracking-wide">엔진</div>
          <CompactInput label="엔진중량" value={params.engineMass} field="engineMass" unit="g" step="0.1" />
          <CompactInput label="추력" value={params.thrust} field="thrust" unit="N" step="0.1" />
          <CompactInput label="연소시간" value={params.burnTime} field="burnTime" unit="초" step="0.1" />
        </div>

        {/* 발사 설정 */}
        <div className="space-y-2">
          <div className="text-[10px] text-gray-400 uppercase tracking-wide">발사 설정</div>
          {/* 발사 각도 슬라이더 + 숫자 입력 */}
          <div className="flex items-center gap-2">
            <label className="text-xs text-gray-600 w-16 shrink-0">발사각도</label>
            <div className="flex-1 flex items-center gap-2 min-w-[150px]">
              <input
                type="range"
                min="30"
                max="90"
                value={params.launchAngle}
                onChange={handleChange('launchAngle')}
                className="flex-1 h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
              />
              <input
                type="number"
                min="30"
                max="90"
                value={params.launchAngle}
                onChange={handleChange('launchAngle')}
                className="w-14 px-1 py-0.5 text-xs text-center border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              <span className="text-xs text-gray-500 w-4">°</span>
            </div>
          </div>
        </div>

        {/* 바람 설정 */}
        <div className="space-y-2">
          <div className="text-[10px] text-gray-400 uppercase tracking-wide">바람</div>
          {/* 풍속 슬라이더 + 숫자 입력 */}
          <div className="flex items-center gap-2">
            <label className="text-xs text-gray-600 w-16 shrink-0">풍속</label>
            <div className="flex-1 flex items-center gap-2 min-w-[150px]">
              <input
                type="range"
                min="0"
                max="15"
                step="0.5"
                value={params.windSpeed}
                onChange={handleChange('windSpeed')}
                className="flex-1 h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
              />
              <input
                type="number"
                min="0"
                max="15"
                step="0.5"
                value={params.windSpeed}
                onChange={handleChange('windSpeed')}
                className="w-14 px-1 py-0.5 text-xs text-center border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              <span className="text-xs text-gray-500 w-8">m/s</span>
            </div>
          </div>
          {/* 풍향 버튼 */}
          <div className="flex items-center gap-2">
            <label className="text-xs text-gray-600 w-16 shrink-0">풍향</label>
            <div className="flex-1 flex gap-1 min-w-0">
              <button
                type="button"
                onClick={() => setParams(prev => ({ ...prev, windDirection: 180 }))}
                className={`flex-1 px-1.5 py-1 text-[11px] rounded transition-colors truncate ${
                  params.windDirection === 180
                    ? 'bg-cyan-600 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                ← 좌
              </button>
              <button
                type="button"
                onClick={() => setParams(prev => ({ ...prev, windDirection: 0 }))}
                className={`flex-1 px-1.5 py-1 text-[11px] rounded transition-colors truncate ${
                  params.windDirection === 0
                    ? 'bg-cyan-600 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                우 →
              </button>
            </div>
          </div>
        </div>

        {/* 총 중량 */}
        <div className="text-center py-2 bg-blue-50 rounded">
          <span className="text-xs text-gray-500">총 중량: </span>
          <span className="text-sm font-bold text-blue-600">
            {(params.dryMass + params.engineMass).toFixed(0)}g
          </span>
        </div>

        {/* 버튼 */}
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={isRunning}
            className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white text-sm font-medium py-2 rounded transition-colors"
          >
            {isRunning ? '...' : '🚀 실행'}
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="px-3 py-2 text-sm border border-gray-300 text-gray-600 rounded hover:bg-gray-50 transition-colors"
          >
            ↺
          </button>
        </div>
      </form>
    </div>
  );
}
