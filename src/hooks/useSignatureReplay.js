export function useSignatureReplay(canvas, signatureData, options = {}) {
  const {
    speed = 1,
    onComplete = null,
    onProgress = null,
    drawPoint = null
  } = options;

  let ctx = null;
  let animationId = null;
  let isPlaying = false;
  let currentIndex = 0;
  let startTime = 0;
  let currentSpeed = speed;

  if (canvas) {
    ctx = canvas.getContext('2d');
  }

  function getTotalDuration() {
    if (!signatureData || signatureData.length === 0) return 0;
    const firstTimestamp = signatureData[0].timestamp;
    const lastTimestamp = signatureData[signatureData.length - 1].timestamp;
    return lastTimestamp - firstTimestamp;
  }

  function getProgress() {
    if (!signatureData || signatureData.length === 0) return 0;
    return currentIndex / signatureData.length;
  }

  function isComplete() {
    return signatureData && currentIndex >= signatureData.length;
  }

  function drawPointDefault(ctx, point, prevPoint) {
    if (!prevPoint) {
      ctx.beginPath();
      ctx.moveTo(point.x, point.y);
      return;
    }

    const pressure = point.pressure !== undefined ? point.pressure : 0.5;
    ctx.lineWidth = 1 + pressure * 4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#1a202c';

    ctx.lineTo(point.x, point.y);
    ctx.stroke();
  }

  function clear() {
    if (!ctx || !canvas) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  function reset() {
    if (animationId) {
      cancelAnimationFrame(animationId);
      animationId = null;
    }
    isPlaying = false;
    currentIndex = 0;
    startTime = 0;
    clear();

    if (onProgress) {
      onProgress(0);
    }
  }

  function drawToIndex(targetIndex) {
    if (!ctx || !signatureData || signatureData.length === 0) return;

    clear();
    ctx.beginPath();

    let prevPoint = null;
    for (let i = 0; i <= targetIndex && i < signatureData.length; i++) {
      const point = signatureData[i];
      const drawFn = drawPoint || drawPointDefault;
      drawFn(ctx, point, prevPoint);
      prevPoint = point;
    }

    ctx.closePath();
  }

  function animate(timestamp) {
    if (!isPlaying) return;

    if (startTime === 0) {
      startTime = timestamp;
    }

    const elapsed = (timestamp - startTime) * currentSpeed;
    const firstTimestamp = signatureData[0].timestamp;
    const totalDuration = getTotalDuration();

    while (currentIndex < signatureData.length) {
      const currentPoint = signatureData[currentIndex];
      const pointElapsed = currentPoint.timestamp - firstTimestamp;

      if (pointElapsed <= elapsed) {
        currentIndex++;
      } else {
        break;
      }
    }

    drawToIndex(currentIndex - 1);

    if (onProgress) {
      onProgress(getProgress());
    }

    if (isComplete()) {
      isPlaying = false;
      animationId = null;
      if (onComplete) {
        onComplete();
      }
      return;
    }

    animationId = requestAnimationFrame(animate);
  }

  function play() {
    if (!canvas || !signatureData || signatureData.length === 0) {
      console.warn('Canvas or signature data not available');
      return;
    }

    if (!ctx) {
      ctx = canvas.getContext('2d');
    }

    if (isComplete()) {
      reset();
    }

    isPlaying = true;
    startTime = 0;
    animationId = requestAnimationFrame(animate);
  }

  function pause() {
    isPlaying = false;
    if (animationId) {
      cancelAnimationFrame(animationId);
      animationId = null;
    }
  }

  function setSpeed(newSpeed) {
    currentSpeed = Math.max(0.1, Math.min(10, newSpeed));
  }

  function getSpeed() {
    return currentSpeed;
  }

  function getIsPlaying() {
    return isPlaying;
  }

  function setCanvas(newCanvas) {
    canvas = newCanvas;
    if (newCanvas) {
      ctx = newCanvas.getContext('2d');
    }
  }

  function setSignatureData(newData) {
    signatureData = newData;
    reset();
  }

  return {
    play,
    pause,
    reset,
    setSpeed,
    getSpeed,
    getProgress,
    getTotalDuration,
    getIsPlaying,
    isComplete,
    setCanvas,
    setSignatureData,
    clear
  };
}
