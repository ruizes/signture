import { useState, useRef, useCallback, useEffect } from 'react';

export interface SignaturePoint {
  x: number;
  y: number;
  pressure: number;
  timestamp: number;
}

export interface ReplayState {
  isPlaying: boolean;
  isPaused: boolean;
  progress: number;
  currentIndex: number;
  duration: number;
  currentTime: number;
}

export interface UseSignatureReplayOptions {
  playbackSpeed?: number;
  onReplayStart?: () => void;
  onReplayEnd?: () => void;
  onProgress?: (progress: number) => void;
  lineWidth?: number;
  strokeColor?: string;
  minLineWidth?: number;
  maxLineWidth?: number;
}

export interface UseSignatureReplayReturn {
  replayState: ReplayState;
  play: () => void;
  pause: () => void;
  reset: () => void;
  setPlaybackSpeed: (speed: number) => void;
  canvasRef: React.RefObject<HTMLCanvasElement>;
  loadPoints: (points: SignaturePoint[]) => void;
}

export function useSignatureReplay(
  options: UseSignatureReplayOptions = {}
): UseSignatureReplayReturn {
  const {
    playbackSpeed: initialSpeed = 1,
    onReplayStart,
    onReplayEnd,
    onProgress,
    lineWidth = 3,
    strokeColor = '#1a202c',
    minLineWidth = 1,
    maxLineWidth = 8,
  } = options;

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pointsRef = useRef<SignaturePoint[]>([]);
  const animationFrameRef = useRef<number | null>(null);
  const startTimeRef = useRef<number | null>(null);
  const pausedTimeRef = useRef<number>(0);
  const lastDrawnIndexRef = useRef<number>(-1);

  const [playbackSpeed, setPlaybackSpeedState] = useState(initialSpeed);
  const [replayState, setReplayState] = useState<ReplayState>({
    isPlaying: false,
    isPaused: false,
    progress: 0,
    currentIndex: 0,
    duration: 0,
    currentTime: 0,
  });

  const clearCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    lastDrawnIndexRef.current = -1;
  }, []);

  const getLineWidthFromPressure = useCallback(
    (pressure: number): number => {
      const normalizedPressure = Math.max(0, Math.min(1, pressure));
      return (
        minLineWidth + normalizedPressure * (maxLineWidth - minLineWidth)
      );
    },
    [minLineWidth, maxLineWidth]
  );

  const drawSegment = useCallback(
    (point: SignaturePoint, prevPoint: SignaturePoint | null) => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.strokeStyle = strokeColor;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      const currentLineWidth = getLineWidthFromPressure(point.pressure);
      ctx.lineWidth = currentLineWidth;

      if (prevPoint) {
        const timeDiff = point.timestamp - prevPoint.timestamp;
        const distance = Math.sqrt(
          Math.pow(point.x - prevPoint.x, 2) +
            Math.pow(point.y - prevPoint.y, 2)
        );

        if (timeDiff > 100 || distance > 50) {
          ctx.beginPath();
          ctx.arc(point.x, point.y, currentLineWidth / 2, 0, Math.PI * 2);
          ctx.fillStyle = strokeColor;
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.moveTo(prevPoint.x, prevPoint.y);
          ctx.lineTo(point.x, point.y);
          ctx.stroke();
        }
      } else {
        ctx.beginPath();
        ctx.arc(point.x, point.y, currentLineWidth / 2, 0, Math.PI * 2);
        ctx.fillStyle = strokeColor;
        ctx.fill();
      }
    },
    [strokeColor, getLineWidthFromPressure]
  );

  const drawPointsUpTo = useCallback(
    (targetIndex: number) => {
      const points = pointsRef.current;
      if (points.length === 0) return;

      const startIndex = lastDrawnIndexRef.current + 1;
      const endIndex = Math.min(targetIndex, points.length - 1);

      for (let i = startIndex; i <= endIndex; i++) {
        const prevPoint = i > 0 ? points[i - 1] : null;
        drawSegment(points[i], prevPoint);
        lastDrawnIndexRef.current = i;
      }
    },
    [drawSegment]
  );

  const animate = useCallback(
    (timestamp: number) => {
      const points = pointsRef.current;
      if (points.length === 0) return;

      if (startTimeRef.current === null) {
        startTimeRef.current = timestamp;
      }

      const elapsed =
        (timestamp - startTimeRef.current) * playbackSpeed +
        pausedTimeRef.current;
      const totalDuration =
        points[points.length - 1].timestamp - points[0].timestamp;

      let currentIndex = 0;
      for (let i = 0; i < points.length; i++) {
        const relativeTime = points[i].timestamp - points[0].timestamp;
        if (relativeTime <= elapsed) {
          currentIndex = i;
        } else {
          break;
        }
      }

      drawPointsUpTo(currentIndex);

      const progress = Math.min((elapsed / totalDuration) * 100, 100);
      const currentTime = Math.min(elapsed, totalDuration);

      setReplayState((prev) => ({
        ...prev,
        progress,
        currentIndex,
        currentTime,
      }));

      onProgress?.(progress);

      if (currentIndex >= points.length - 1) {
        setReplayState((prev) => ({
          ...prev,
          isPlaying: false,
          isPaused: false,
          progress: 100,
          currentIndex: points.length - 1,
          currentTime: totalDuration,
        }));
        onReplayEnd?.();
        return;
      }

      animationFrameRef.current = requestAnimationFrame(animate);
    },
    [playbackSpeed, drawPointsUpTo, onProgress, onReplayEnd]
  );

  const play = useCallback(() => {
    const points = pointsRef.current;
    if (points.length === 0) return;

    if (replayState.progress >= 100) {
      clearCanvas();
      pausedTimeRef.current = 0;
      startTimeRef.current = null;
    }

    setReplayState((prev) => ({
      ...prev,
      isPlaying: true,
      isPaused: false,
    }));

    onReplayStart?.();
    animationFrameRef.current = requestAnimationFrame(animate);
  }, [replayState.progress, animate, clearCanvas, onReplayStart]);

  const pause = useCallback(() => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }

    if (startTimeRef.current !== null) {
      pausedTimeRef.current +=
        (performance.now() - startTimeRef.current) * playbackSpeed;
      startTimeRef.current = null;
    }

    setReplayState((prev) => ({
      ...prev,
      isPlaying: false,
      isPaused: true,
    }));
  }, [playbackSpeed]);

  const reset = useCallback(() => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }

    startTimeRef.current = null;
    pausedTimeRef.current = 0;

    clearCanvas();

    setReplayState({
      isPlaying: false,
      isPaused: false,
      progress: 0,
      currentIndex: 0,
      duration: pointsRef.current.length > 0
        ? pointsRef.current[pointsRef.current.length - 1].timestamp -
          pointsRef.current[0].timestamp
        : 0,
      currentTime: 0,
    });
  }, [clearCanvas]);

  const setPlaybackSpeed = useCallback((speed: number) => {
    const wasPlaying = replayState.isPlaying;

    if (wasPlaying) {
      pause();
    }

    setPlaybackSpeedState(speed);

    if (wasPlaying) {
      startTimeRef.current = null;
      setReplayState((prev) => ({ ...prev, isPlaying: true, isPaused: false }));
      animationFrameRef.current = requestAnimationFrame(animate);
    }
  }, [replayState.isPlaying, pause, animate]);

  const loadPoints = useCallback((points: SignaturePoint[]) => {
    if (points.length === 0) return;

    const sortedPoints = [...points].sort(
      (a, b) => a.timestamp - b.timestamp
    );

    pointsRef.current = sortedPoints;

    const duration =
      sortedPoints[sortedPoints.length - 1].timestamp - sortedPoints[0].timestamp;

    setReplayState((prev) => ({
      ...prev,
      progress: 0,
      currentIndex: 0,
      duration,
      currentTime: 0,
    }));

    clearCanvas();
  }, [clearCanvas]);

  useEffect(() => {
    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, []);

  return {
    replayState,
    play,
    pause,
    reset,
    setPlaybackSpeed,
    canvasRef,
    loadPoints,
  };
}
