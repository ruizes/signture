import { useState, useRef, useCallback, useEffect } from 'react';

interface SignaturePoint {
  x: number;
  y: number;
  pressure: number;
  timestamp: number;
}

type Stroke = SignaturePoint[];

interface ReplayState {
  isPlaying: boolean;
  isPaused: boolean;
  currentTime: number;
  progress: number;
}

export function useSignatureReplay(
  canvasRef: React.RefObject<HTMLCanvasElement>,
  signatureData: Stroke[]
) {
  const [replayState, setReplayState] = useState<ReplayState>({
    isPlaying: false,
    isPaused: false,
    currentTime: 0,
    progress: 0,
  });

  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const animationRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const pausedTimeRef = useRef<number>(0);
  const lastDrawnPositionRef = useRef<{ strokeIndex: number; pointIndex: number }>({ strokeIndex: -1, pointIndex: -1 });

  const flattenData = signatureData.flat();
  const totalDuration = flattenData.length > 0 
    ? flattenData[flattenData.length - 1].timestamp - flattenData[0].timestamp 
    : 0;

  const clearCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }, [canvasRef]);

  const drawPoint = useCallback((point: SignaturePoint, prevPoint: SignaturePoint | null) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.lineWidth = 2 + point.pressure * 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#1a202c';

    if (prevPoint) {
      ctx.beginPath();
      ctx.moveTo(prevPoint.x, prevPoint.y);
      ctx.lineTo(point.x, point.y);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(point.x, point.y, 1 + point.pressure, 0, Math.PI * 2);
      ctx.fillStyle = '#1a202c';
      ctx.fill();
    }
  }, [canvasRef]);

  const drawPointsUpTo = useCallback((currentTime: number) => {
    if (signatureData.length === 0 || flattenData.length === 0) return;

    const startTime = flattenData[0].timestamp;
    const targetTime = startTime + currentTime;

    const lastDrawn = lastDrawnPositionRef.current;
    let currentStrokeIndex = lastDrawn.strokeIndex;
    let currentPointIndex = lastDrawn.pointIndex;

    for (let strokeIndex = 0; strokeIndex < signatureData.length; strokeIndex++) {
      const stroke = signatureData[strokeIndex];
      
      for (let pointIndex = 0; pointIndex < stroke.length; pointIndex++) {
        const point = stroke[pointIndex];
        
        if (point.timestamp > targetTime) {
          return;
        }

        if (strokeIndex < currentStrokeIndex || 
            (strokeIndex === currentStrokeIndex && pointIndex <= currentPointIndex)) {
          continue;
        }

        const isNewStroke = pointIndex === 0;
        const prevPoint = isNewStroke ? null : stroke[pointIndex - 1];
        drawPoint(point, prevPoint);

        lastDrawnPositionRef.current = { strokeIndex, pointIndex };
      }
    }
  }, [signatureData, flattenData, drawPoint]);

  const animate = useCallback((timestamp: number) => {
    if (!startTimeRef.current) {
      startTimeRef.current = timestamp;
    }

    const elapsed = (timestamp - startTimeRef.current) * playbackSpeed + pausedTimeRef.current;
    const currentTime = Math.min(elapsed, totalDuration);
    const progress = totalDuration > 0 ? (currentTime / totalDuration) * 100 : 0;

    setReplayState(prev => ({
      ...prev,
      currentTime,
      progress,
    }));

    drawPointsUpTo(currentTime);

    if (elapsed < totalDuration) {
      animationRef.current = requestAnimationFrame(animate);
    } else {
      setReplayState(prev => ({
        ...prev,
        isPlaying: false,
        isPaused: false,
      }));
    }
  }, [playbackSpeed, totalDuration, drawPointsUpTo]);

  const play = useCallback(() => {
    if (signatureData.length === 0) return;

    if (replayState.isPaused) {
      startTimeRef.current = 0;
      animationRef.current = requestAnimationFrame(animate);
      setReplayState(prev => ({
        ...prev,
        isPlaying: true,
        isPaused: false,
      }));
    } else {
      clearCanvas();
      lastDrawnPositionRef.current = { strokeIndex: -1, pointIndex: -1 };
      pausedTimeRef.current = 0;
      startTimeRef.current = 0;
      animationRef.current = requestAnimationFrame(animate);
      setReplayState({
        isPlaying: true,
        isPaused: false,
        currentTime: 0,
        progress: 0,
      });
    }
  }, [signatureData.length, replayState.isPaused, animate, clearCanvas]);

  const pause = useCallback(() => {
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
    }
    pausedTimeRef.current = replayState.currentTime;
    setReplayState(prev => ({
      ...prev,
      isPlaying: false,
      isPaused: true,
    }));
  }, [replayState.currentTime]);

  const reset = useCallback(() => {
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
    }
    clearCanvas();
    lastDrawnPositionRef.current = { strokeIndex: -1, pointIndex: -1 };
    pausedTimeRef.current = 0;
    startTimeRef.current = 0;
    setReplayState({
      isPlaying: false,
      isPaused: false,
      currentTime: 0,
      progress: 0,
    });
  }, [clearCanvas]);

  const setProgress = useCallback((progress: number) => {
    if (signatureData.length === 0 || flattenData.length === 0) return;

    const targetTime = (progress / 100) * totalDuration;
    pausedTimeRef.current = targetTime;

    clearCanvas();
    lastDrawnPositionRef.current = { strokeIndex: -1, pointIndex: -1 };
    drawPointsUpTo(targetTime);

    setReplayState(prev => ({
      ...prev,
      currentTime: targetTime,
      progress,
    }));
  }, [signatureData.length, flattenData.length, totalDuration, clearCanvas, drawPointsUpTo]);

  useEffect(() => {
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, []);

  return {
    ...replayState,
    playbackSpeed,
    totalDuration,
    play,
    pause,
    reset,
    setPlaybackSpeed,
    setProgress,
  };
}
