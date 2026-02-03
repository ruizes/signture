/**
 * 签名回放 Hook
 * 实现基于真实时间维度的笔迹回放功能
 * 支持倍速控制、播放/暂停/重置
 */

export function useSignatureReplay() {
  // 内部状态
  let state = {
    isPlaying: false,
    isPaused: false,
    playbackSpeed: 1,
    currentTime: 0,
    totalDuration: 0,
    progress: 0, // 0-100
    points: [],
    strokes: [], // 按笔画分组的点
  };

  // 回调函数
  let callbacks = {
    onPlay: null,
    onPause: null,
    onResume: null,
    onStop: null,
    onReset: null,
    onProgress: null,
    onComplete: null,
    onDraw: null, // 绘制回调 (point, index)
  };

  // 动画相关
  let animationId = null;
  let lastFrameTime = 0;
  let pausedAtTime = 0;

  /**
   * 将原始点数据按笔画分组
   * 根据时间间隔判断笔画断开（间隔超过 100ms 认为是新笔画）
   */
  function groupPointsIntoStrokes(points) {
    if (!points || points.length === 0) return [];

    const strokes = [];
    let currentStroke = [points[0]];
    const STROKE_BREAK_THRESHOLD = 100; // 100ms 间隔认为是新笔画

    for (let i = 1; i < points.length; i++) {
      const timeDiff = points[i].timestamp - points[i - 1].timestamp;

      if (timeDiff > STROKE_BREAK_THRESHOLD) {
        // 新笔画开始
        strokes.push([...currentStroke]);
        currentStroke = [points[i]];
      } else {
        currentStroke.push(points[i]);
      }
    }

    // 添加最后一笔
    if (currentStroke.length > 0) {
      strokes.push(currentStroke);
    }

    return strokes;
  }

  /**
   * 计算总时长
   */
  function calculateDuration(points) {
    if (!points || points.length < 2) return 0;
    return points[points.length - 1].timestamp - points[0].timestamp;
  }

  /**
   * 查找给定时间点应该绘制到的点索引
   */
  function findPointIndexAtTime(points, targetTime) {
    if (!points || points.length === 0) return -1;

    const startTime = points[0].timestamp;

    for (let i = 0; i < points.length; i++) {
      const pointTime = points[i].timestamp - startTime;
      if (pointTime > targetTime) {
        return i - 1;
      }
    }

    return points.length - 1;
  }

  /**
   * 加载签名数据
   * @param {Array<{x, y, pressure, timestamp}>} points - 签名点数据
   */
  function load(points) {
    if (!points || points.length === 0) {
      console.warn('useSignatureReplay: 没有提供有效的点数据');
      return;
    }

    // 按时间戳排序
    const sortedPoints = [...points].sort((a, b) => a.timestamp - b.timestamp);

    state.points = sortedPoints;
    state.strokes = groupPointsIntoStrokes(sortedPoints);
    state.totalDuration = calculateDuration(sortedPoints);
    state.currentTime = 0;
    state.progress = 0;
    state.isPlaying = false;
    state.isPaused = false;

    pausedAtTime = 0;
    lastFrameTime = 0;

    if (callbacks.onProgress) {
      callbacks.onProgress(0, 0);
    }
  }

  /**
   * 绘制单条线段
   */
  function drawSegment(ctx, fromPoint, toPoint, options = {}) {
    const {
      minLineWidth = 1,
      maxLineWidth = 4,
      color = '#1a202c',
    } = options;

    if (!fromPoint || !toPoint) return;

    // 根据压力计算线宽
    const pressure = toPoint.pressure || 0.5;
    const lineWidth = minLineWidth + (maxLineWidth - minLineWidth) * pressure;

    ctx.beginPath();
    ctx.moveTo(fromPoint.x, fromPoint.y);
    ctx.lineTo(toPoint.x, toPoint.y);
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = color;
    ctx.stroke();
  }

  /**
   * 渲染到指定时间点
   */
  function renderToTime(ctx, targetTime) {
    if (!state.points || state.points.length === 0) return;

    const startTime = state.points[0].timestamp;
    const endTime = startTime + targetTime;

    // 清空画布
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);

    // 遍历所有笔画
    for (const stroke of state.strokes) {
      if (!stroke || stroke.length === 0) continue;

      // 如果整个笔画都在目标时间之后，跳过
      if (stroke[0].timestamp > endTime) continue;

      // 找到笔画中应该绘制到的位置
      let drawUntilIndex = stroke.length - 1;
      for (let i = 0; i < stroke.length; i++) {
        if (stroke[i].timestamp > endTime) {
          drawUntilIndex = i - 1;
          break;
        }
      }

      // 绘制笔画
      for (let i = 0; i < drawUntilIndex; i++) {
        drawSegment(ctx, stroke[i], stroke[i + 1]);
      }

      // 如果笔画被截断，绘制部分线段
      if (drawUntilIndex >= 0 && drawUntilIndex < stroke.length - 1) {
        const fromPoint = stroke[drawUntilIndex];
        const toPoint = stroke[drawUntilIndex + 1];

        // 计算部分进度
        const segmentDuration = toPoint.timestamp - fromPoint.timestamp;
        const elapsedInSegment = endTime - fromPoint.timestamp;
        const segmentProgress = Math.min(1, Math.max(0, elapsedInSegment / segmentDuration));

        // 插值计算中间点
        const partialPoint = {
          x: fromPoint.x + (toPoint.x - fromPoint.x) * segmentProgress,
          y: fromPoint.y + (toPoint.y - fromPoint.y) * segmentProgress,
          pressure: fromPoint.pressure + (toPoint.pressure - fromPoint.pressure) * segmentProgress,
        };

        drawSegment(ctx, fromPoint, partialPoint);
      }
    }
  }

  /**
   * 动画循环
   */
  function animate(ctx, currentTime) {
    if (!state.isPlaying || state.isPaused) return;

    if (lastFrameTime === 0) {
      lastFrameTime = currentTime;
    }

    const deltaTime = currentTime - lastFrameTime;
    lastFrameTime = currentTime;

    // 更新当前时间（考虑倍速）
    state.currentTime += deltaTime * state.playbackSpeed;

    // 检查是否播放完成
    if (state.currentTime >= state.totalDuration) {
      state.currentTime = state.totalDuration;
      state.progress = 100;
      state.isPlaying = false;

      // 渲染最终帧
      renderToTime(ctx, state.totalDuration);

      if (callbacks.onProgress) {
        callbacks.onProgress(100, state.totalDuration);
      }
      if (callbacks.onComplete) {
        callbacks.onComplete();
      }
      return;
    }

    // 更新进度
    state.progress = (state.currentTime / state.totalDuration) * 100;

    // 渲染当前帧
    renderToTime(ctx, state.currentTime);

    // 触发进度回调
    if (callbacks.onProgress) {
      callbacks.onProgress(state.progress, state.currentTime);
    }

    // 触发绘制回调
    const currentIndex = findPointIndexAtTime(state.points, state.currentTime);
    if (callbacks.onDraw && currentIndex >= 0) {
      callbacks.onDraw(state.points[currentIndex], currentIndex);
    }

    // 继续动画
    animationId = requestAnimationFrame((time) => animate(ctx, time));
  }

  /**
   * 开始播放
   * @param {CanvasRenderingContext2D} ctx - Canvas 上下文
   */
  function play(ctx) {
    if (!ctx) {
      console.error('useSignatureReplay: 需要提供 Canvas 上下文');
      return;
    }

    if (state.points.length === 0) {
      console.warn('useSignatureReplay: 没有加载签名数据');
      return;
    }

    // 如果已经播放完成，重置后播放
    if (state.currentTime >= state.totalDuration) {
      reset(ctx);
    }

    state.isPlaying = true;
    state.isPaused = false;
    lastFrameTime = 0;

    if (callbacks.onPlay) {
      callbacks.onPlay();
    }

    animationId = requestAnimationFrame((time) => animate(ctx, time));
  }

  /**
   * 暂停播放
   */
  function pause() {
    if (!state.isPlaying || state.isPaused) return;

    state.isPaused = true;
    pausedAtTime = state.currentTime;

    if (animationId) {
      cancelAnimationFrame(animationId);
      animationId = null;
    }

    if (callbacks.onPause) {
      callbacks.onPause();
    }
  }

  /**
   * 恢复播放
   * @param {CanvasRenderingContext2D} ctx - Canvas 上下文
   */
  function resume(ctx) {
    if (!state.isPlaying || !state.isPaused) return;

    state.isPaused = false;
    lastFrameTime = 0;

    if (callbacks.onResume) {
      callbacks.onResume();
    }

    animationId = requestAnimationFrame((time) => animate(ctx, time));
  }

  /**
   * 停止播放
   */
  function stop() {
    state.isPlaying = false;
    state.isPaused = false;

    if (animationId) {
      cancelAnimationFrame(animationId);
      animationId = null;
    }

    if (callbacks.onStop) {
      callbacks.onStop();
    }
  }

  /**
   * 重置到开始状态
   * @param {CanvasRenderingContext2D} ctx - Canvas 上下文
   */
  function reset(ctx) {
    stop();

    state.currentTime = 0;
    state.progress = 0;
    pausedAtTime = 0;
    lastFrameTime = 0;

    if (ctx) {
      ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    }

    if (callbacks.onReset) {
      callbacks.onReset();
    }

    if (callbacks.onProgress) {
      callbacks.onProgress(0, 0);
    }
  }

  /**
   * 跳转到指定时间
   * @param {CanvasRenderingContext2D} ctx - Canvas 上下文
   * @param {number} time - 目标时间（毫秒）
   */
  function seekTo(ctx, time) {
    if (!state.points || state.points.length === 0) return;

    state.currentTime = Math.max(0, Math.min(time, state.totalDuration));
    state.progress = (state.currentTime / state.totalDuration) * 100;

    if (state.isPaused) {
      pausedAtTime = state.currentTime;
    }

    renderToTime(ctx, state.currentTime);

    if (callbacks.onProgress) {
      callbacks.onProgress(state.progress, state.currentTime);
    }
  }

  /**
   * 跳转到指定进度
   * @param {CanvasRenderingContext2D} ctx - Canvas 上下文
   * @param {number} progress - 进度百分比 (0-100)
   */
  function seekToProgress(ctx, progress) {
    const time = (progress / 100) * state.totalDuration;
    seekTo(ctx, time);
  }

  /**
   * 设置播放速度
   * @param {number} speed - 倍速（0.5 = 半速, 1 = 正常, 2 = 双倍速）
   */
  function setSpeed(speed) {
    state.playbackSpeed = Math.max(0.1, Math.min(speed, 5));
  }

  /**
   * 注册回调函数
   * @param {string} event - 事件名称
   * @param {Function} callback - 回调函数
   */
  function on(event, callback) {
    if (callbacks.hasOwnProperty(event)) {
      callbacks[event] = callback;
    } else {
      console.warn(`useSignatureReplay: 未知的事件类型 "${event}"`);
    }
  }

  /**
   * 获取当前状态
   */
  function getState() {
    return {
      isPlaying: state.isPlaying,
      isPaused: state.isPaused,
      playbackSpeed: state.playbackSpeed,
      currentTime: state.currentTime,
      totalDuration: state.totalDuration,
      progress: state.progress,
      pointCount: state.points.length,
      strokeCount: state.strokes.length,
    };
  }

  /**
   * 获取原始点数据
   */
  function getPoints() {
    return [...state.points];
  }

  /**
   * 获取笔画分组数据
   */
  function getStrokes() {
    return state.strokes.map((stroke) => [...stroke]);
  }

  /**
   * 销毁实例
   */
  function destroy() {
    stop();
    state = {
      isPlaying: false,
      isPaused: false,
      playbackSpeed: 1,
      currentTime: 0,
      totalDuration: 0,
      progress: 0,
      points: [],
      strokes: [],
    };
    callbacks = {
      onPlay: null,
      onPause: null,
      onResume: null,
      onStop: null,
      onReset: null,
      onProgress: null,
      onComplete: null,
      onDraw: null,
    };
  }

  // 返回公共 API
  return {
    // 核心方法
    load,
    play,
    pause,
    resume,
    stop,
    reset,
    seekTo,
    seekToProgress,
    setSpeed,
    destroy,

    // 事件监听
    on,

    // 获取数据
    getState,
    getPoints,
    getStrokes,

    // 渲染方法（手动控制时使用）
    renderToTime,
    drawSegment,
  };
}

export default useSignatureReplay;
