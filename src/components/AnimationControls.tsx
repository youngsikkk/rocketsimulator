interface AnimationControlsProps {
  isPlaying: boolean;
  playbackSpeed: number;
  progress: number;
  onPlay: () => void;
  onPause: () => void;
  onReset: () => void;
  onSpeedChange: (speed: number) => void;
  onSeek: (progress: number) => void;
}

/**
 * 애니메이션 컨트롤 컴포넌트
 *
 * 재생, 일시정지, 리셋 버튼과 속도 조절 슬라이더를 제공합니다.
 */
export function AnimationControls({
  isPlaying,
  playbackSpeed,
  progress,
  onPlay,
  onPause,
  onReset,
  onSpeedChange,
  onSeek,
}: AnimationControlsProps) {
  // 속도 옵션
  const speedOptions = [0.5, 1, 2, 4];

  return (
    <div className="mt-4 space-y-3">
      {/* 진행 바 */}
      <div className="relative">
        <input
          type="range"
          min="0"
          max="100"
          value={progress * 100}
          onChange={(e) => onSeek(parseFloat(e.target.value) / 100)}
          className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
        />
        <div
          className="absolute top-0 left-0 h-2 bg-blue-500 rounded-l-lg pointer-events-none"
          style={{ width: `${progress * 100}%` }}
        />
      </div>

      {/* 컨트롤 버튼들 */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        {/* 재생 컨트롤 */}
        <div className="flex items-center gap-2">
          {/* 발사/일시정지 버튼 */}
          {isPlaying ? (
            <button
              onClick={onPause}
              className="flex items-center gap-2 px-4 py-2 bg-yellow-500 hover:bg-yellow-600 text-white font-medium rounded-lg transition-colors"
            >
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zM7 8a1 1 0 012 0v4a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v4a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
              일시정지
            </button>
          ) : (
            <button
              onClick={onPlay}
              className="flex items-center gap-2 px-4 py-2 bg-green-500 hover:bg-green-600 text-white font-medium rounded-lg transition-colors"
            >
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" />
              </svg>
              {progress > 0 && progress < 1 ? '계속' : '발사'}
            </button>
          )}

          {/* 리셋 버튼 */}
          <button
            onClick={onReset}
            className="flex items-center gap-2 px-4 py-2 bg-gray-500 hover:bg-gray-600 text-white font-medium rounded-lg transition-colors"
          >
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M4 2a1 1 0 011 1v2.101a7.002 7.002 0 0111.601 2.566 1 1 0 11-1.885.666A5.002 5.002 0 005.999 7H9a1 1 0 010 2H4a1 1 0 01-1-1V3a1 1 0 011-1zm.008 9.057a1 1 0 011.276.61A5.002 5.002 0 0014.001 13H11a1 1 0 110-2h5a1 1 0 011 1v5a1 1 0 11-2 0v-2.101a7.002 7.002 0 01-11.601-2.566 1 1 0 01.61-1.276z" clipRule="evenodd" />
            </svg>
            리셋
          </button>
        </div>

        {/* 속도 조절 */}
        <div className="flex items-center gap-2">
          <span className="text-sm text-gray-600 font-medium">속도:</span>
          <div className="flex rounded-lg overflow-hidden border border-gray-300">
            {speedOptions.map((speed) => (
              <button
                key={speed}
                onClick={() => onSpeedChange(speed)}
                className={`px-3 py-1.5 text-sm font-medium transition-colors ${
                  playbackSpeed === speed
                    ? 'bg-blue-600 text-white'
                    : 'bg-white text-gray-700 hover:bg-gray-100'
                }`}
              >
                {speed}x
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 진행률 표시 */}
      <div className="text-center text-sm text-gray-500">
        진행률: {(progress * 100).toFixed(0)}%
      </div>
    </div>
  );
}
