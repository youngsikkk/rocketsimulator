interface AnimationControlsProps {
  isPlaying: boolean
  playbackSpeed: number
  progress: number
  onPlay: () => void
  onPause: () => void
  onReset: () => void
  onSpeedChange: (speed: number) => void
  onSeek: (progress: number) => void
}

export function AnimationControls({
  isPlaying, playbackSpeed, progress, onPlay, onPause, onReset, onSpeedChange, onSeek,
}: AnimationControlsProps) {
  return (
    <div className="controls">
      <input aria-label="재생 위치" type="range" min="0" max="100" step="0.01"
        value={progress * 100} onChange={event => onSeek(Number(event.target.value) / 100)} />
      <div className="transport">
        <button className="play" onClick={isPlaying ? onPause : onPlay}>
          {isPlaying ? '일시정지' : progress === 1 ? '다시 재생' : progress > 0 ? '계속' : '재생'}
        </button>
        <button onClick={onReset}>처음으로</button>
        <div role="group" aria-label="재생 속도">
          {[0.5, 1, 2, 4].map(speed => <button key={speed} aria-pressed={playbackSpeed === speed}
            onClick={() => onSpeedChange(speed)}>{speed}×</button>)}
        </div>
      </div>
    </div>
  )
}
