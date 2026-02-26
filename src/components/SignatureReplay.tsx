import React, { useState, useCallback } from 'react';
import { useSignatureReplay, SignaturePoint } from '../hooks/useSignatureReplay';

const generateSamplePoints = (): SignaturePoint[] => {
  const points: SignaturePoint[] = [];
  const baseTime = Date.now();
  
  let x = 50;
  let y = 150;
  
  for (let i = 0; i < 200; i++) {
    x += Math.sin(i * 0.1) * 3 + 2;
    y += Math.cos(i * 0.15) * 2;
    
    points.push({
      x: Math.max(10, Math.min(490, x)),
      y: Math.max(10, Math.min(290, y)),
      pressure: 0.3 + Math.random() * 0.7,
      timestamp: baseTime + i * 20,
    });
  }
  
  return points;
};

export const SignatureReplay: React.FC = () => {
  const [speed, setSpeed] = useState(1);
  
  const {
    replayState,
    play,
    pause,
    reset,
    setPlaybackSpeed,
    canvasRef,
    loadPoints,
  } = useSignatureReplay({
    playbackSpeed: speed,
    lineWidth: 3,
    strokeColor: '#1a202c',
    minLineWidth: 1,
    maxLineWidth: 8,
    onReplayStart: () => console.log('回放开始'),
    onReplayEnd: () => console.log('回放结束'),
    onProgress: (progress) => console.log(`进度: ${progress.toFixed(1)}%`),
  });

  const handleLoadSample = useCallback(() => {
    const points = generateSamplePoints();
    loadPoints(points);
  }, [loadPoints]);

  const handleSpeedChange = useCallback(
    (newSpeed: number) => {
      setSpeed(newSpeed);
      setPlaybackSpeed(newSpeed);
    },
    [setPlaybackSpeed]
  );

  const formatTime = (ms: number): string => {
    const seconds = Math.floor(ms / 1000);
    const milliseconds = Math.floor(ms % 1000);
    return `${seconds}.${milliseconds.toString().padStart(3, '0')}s`;
  };

  return (
    <div className="signature-replay-container">
      <h3>笔迹回放演示</h3>
      
      <div className="canvas-wrapper">
        <canvas
          ref={canvasRef}
          width={500}
          height={300}
          style={{
            border: '1px solid #e2e8f0',
            borderRadius: '8px',
            backgroundColor: '#fff',
          }}
        />
      </div>

      <div className="progress-bar">
        <div
          className="progress-fill"
          style={{ width: `${replayState.progress}%` }}
        />
      </div>

      <div className="info-row">
        <span>进度: {replayState.progress.toFixed(1)}%</span>
        <span>
          时间: {formatTime(replayState.currentTime)} / {formatTime(replayState.duration)}
        </span>
        <span>点数: {replayState.currentIndex + 1}</span>
      </div>

      <div className="controls">
        <button onClick={handleLoadSample} disabled={replayState.isPlaying}>
          加载示例数据
        </button>
        
        {!replayState.isPlaying ? (
          <button onClick={play} disabled={replayState.duration === 0}>
            ▶ 播放
          </button>
        ) : (
          <button onClick={pause}>⏸ 暂停</button>
        )}
        
        <button onClick={reset}>↺ 重置</button>
      </div>

      <div className="speed-controls">
        <span>倍速:</span>
        {[0.5, 1, 1.5, 2, 3].map((s) => (
          <button
            key={s}
            onClick={() => handleSpeedChange(s)}
            className={speed === s ? 'active' : ''}
          >
            {s}x
          </button>
        ))}
      </div>
    </div>
  );
};

export default SignatureReplay;
