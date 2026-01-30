import { useRef, useState, useEffect, useCallback } from 'react';

/**
 * 签名回放Hook
 * @param {Object} options - 配置选项
 * @param {HTMLCanvasElement} options.canvas - Canvas元素
 * @param {Array} options.signatureData - 签名数据，包含{x, y, pressure, timestamp}的点数组
 * @param {number} options.playbackSpeed - 回放速度倍数，默认为1
 * @returns {Object} 回放控制对象
 */
export function useSignatureReplay({ canvas, signatureData = [], playbackSpeed = 1 }) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [currentPointIndex, setCurrentPointIndex] = useState(0);
  const [speed, setSpeed] = useState(playbackSpeed);
  
  const animationRef = useRef(null);
  const startTimeRef = useRef(null);
  const pausedTimeRef = useRef(0);
  const lastPointRef = useRef(null);
  const contextRef = useRef(null);

  // 初始化Canvas上下文
  useEffect(() => {
    if (canvas) {
      contextRef.current = canvas.getContext('2d');
      if (contextRef.current) {
        contextRef.current.lineWidth = 3;
        contextRef.current.lineCap = 'round';
        contextRef.current.lineJoin = 'round';
        contextRef.current.strokeStyle = '#1a202c';
      }
    }
  }, [canvas]);

  // 清空画布
  const clearCanvas = useCallback(() => {
    if (contextRef.current && canvas) {
      contextRef.current.clearRect(0, 0, canvas.width, canvas.height);
    }
  }, [canvas]);

  // 绘制点
  const drawPoint = useCallback((point, prevPoint) => {
    if (!contextRef.current) return;
    
    const ctx = contextRef.current;
    
    if (prevPoint) {
      ctx.beginPath();
      ctx.moveTo(prevPoint.x, prevPoint.y);
      ctx.lineTo(point.x, point.y);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(point.x, point.y, 1, 0, 2 * Math.PI);
      ctx.fill();
    }
    
    lastPointRef.current = point;
  }, []);

  // 回放动画
  const animate = useCallback((timestamp) => {
    if (!startTimeRef.current) {
      startTimeRef.current = timestamp;
    }
    
    if (signatureData.length === 0) {
      setIsPlaying(false);
      return;
    }
    
    const elapsed = (timestamp - startTimeRef.current + pausedTimeRef.current) * speed;
    let pointIndex = 0;
    
    // 找到当前应该绘制的点
    for (let i = 0; i < signatureData.length; i++) {
      if (signatureData[i].timestamp <= elapsed) {
        pointIndex = i;
      } else {
        break;
      }
    }
    
    // 绘制从上一个点到当前点的所有点
    const startIndex = Math.max(0, currentPointIndex);
    for (let i = startIndex; i <= pointIndex && i < signatureData.length; i++) {
      const prevPoint = i > 0 ? signatureData[i - 1] : null;
      drawPoint(signatureData[i], prevPoint);
    }
    
    setCurrentPointIndex(pointIndex);
    
    // 检查是否完成
    if (pointIndex >= signatureData.length - 1) {
      setIsPlaying(false);
      return;
    }
    
    // 继续动画
    if (isPlaying && !isPaused) {
      animationRef.current = requestAnimationFrame(animate);
    }
  }, [signatureData, speed, isPlaying, isPaused, currentPointIndex, drawPoint]);

  // 开始回放
  const play = useCallback(() => {
    if (signatureData.length === 0) return;
    
    if (isPaused) {
      // 从暂停处继续
      setIsPaused(false);
      setIsPlaying(true);
      animationRef.current = requestAnimationFrame(animate);
    } else {
      // 重新开始
      clearCanvas();
      setCurrentPointIndex(0);
      setIsPlaying(true);
      setIsPaused(false);
      startTimeRef.current = null;
      pausedTimeRef.current = 0;
      lastPointRef.current = null;
      animationRef.current = requestAnimationFrame(animate);
    }
  }, [signatureData, isPaused, clearCanvas, animate]);

  // 暂停回放
  const pause = useCallback(() => {
    if (!isPlaying) return;
    
    setIsPaused(true);
    setIsPlaying(false);
    
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
    }
    
    // 记录暂停时的时间
    if (startTimeRef.current) {
      pausedTimeRef.current += (performance.now() - startTimeRef.current) * speed;
      startTimeRef.current = null;
    }
  }, [isPlaying, speed]);

  // 重置回放
  const reset = useCallback(() => {
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
    }
    
    setIsPlaying(false);
    setIsPaused(false);
    setCurrentPointIndex(0);
    startTimeRef.current = null;
    pausedTimeRef.current = 0;
    lastPointRef.current = null;
    clearCanvas();
  }, [clearCanvas]);

  // 设置播放速度
  const setPlaybackSpeed = useCallback((newSpeed) => {
    setSpeed(newSpeed);
  }, []);

  // 清理动画
  useEffect(() => {
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, []);

  return {
    isPlaying,
    isPaused,
    currentPointIndex,
    totalPoints: signatureData.length,
    playbackSpeed: speed,
    play,
    pause,
    reset,
    setPlaybackSpeed,
    clearCanvas
  };
}