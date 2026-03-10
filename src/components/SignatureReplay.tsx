import { useRef } from 'react';
import { useSignatureReplay } from '../hooks/useSignatureReplay';

interface SignaturePoint {
  x: number;
  y: number;
  pressure: number;
  timestamp: number;
}

type Stroke = SignaturePoint[];

interface SignatureReplayProps {
  signatureData: Stroke[];
  width?: number;
  height?: number;
}

export function SignatureReplay({ signatureData, width = 500, height = 300 }: SignatureReplayProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const {
    isPlaying,
    isPaused,
    progress,
    playbackSpeed,
    totalDuration,
    play,
    pause,
    reset,
    setPlaybackSpeed,
    setProgress,
  } = useSignatureReplay(canvasRef, signatureData);

  const speedOptions = [0.5, 1, 1.5, 2, 3];

  const formatTime = (ms: number) => {
    const seconds = Math.floor(ms / 1000);
    const milliseconds = Math.floor((ms % 1000) / 10);
    return `${seconds}.${milliseconds.toString().padStart(2, '0')}s`;
  };

  return (
    <div className="signature-replay">
      <div className="replay-canvas-container">
        <canvas
          ref={canvasRef}
          width={width}
          height={height}
          style={{ border: '1px solid #e2e8f0', borderRadius: '8px' }}
        />
        {signatureData.length === 0 && (
          <div className="replay-placeholder">暂无签名数据可回放</div>
        )}
      </div>

      <div className="replay-controls">
        <div className="replay-progress">
          <input
            type="range"
            min="0"
            max="100"
            value={progress}
            onChange={(e) => setProgress(Number(e.target.value))}
            disabled={isPlaying}
            className="progress-slider"
          />
          <span className="progress-text">
            {formatTime((progress / 100) * totalDuration)} / {formatTime(totalDuration)}
          </span>
        </div>

        <div className="replay-buttons">
          <button
            onClick={reset}
            className="btn btn-secondary"
            disabled={signatureData.length === 0}
          >
            重置
          </button>

          {isPlaying ? (
            <button
              onClick={pause}
              className="btn btn-primary"
              disabled={signatureData.length === 0}
            >
              暂停
            </button>
          ) : (
            <button
              onClick={play}
              className="btn btn-primary"
              disabled={signatureData.length === 0}
            >
              {isPaused ? '继续' : '播放'}
            </button>
          )}
        </div>

        <div className="replay-speed">
          <span className="speed-label">倍速:</span>
          <div className="speed-options">
            {speedOptions.map((speed) => (
              <button
                key={speed}
                onClick={() => setPlaybackSpeed(speed)}
                className={`speed-btn ${playbackSpeed === speed ? 'active' : ''}`}
              >
                {speed}x
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
