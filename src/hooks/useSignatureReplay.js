/**
 * useSignatureReplay Hook
 * 实现签名笔迹的真实时间维度回放功能
 *
 * @typedef {Object} Point - 签名点数据
 * @property {number} x - X坐标
 * @property {number} y - Y坐标
 * @property {number} pressure - 压力值 (0-1)
 * @property {number} timestamp - 时间戳 (毫秒)
 *
 * @typedef {Object} Stroke - 笔画数据
 * @property {Point[]} points - 该笔画的所有点
 *
 * @typedef {'idle' | 'playing' | 'paused' | 'completed'} ReplayStatus - 回放状态
 */

/**
 * 创建 useSignatureReplay Hook
 * @param {HTMLCanvasElement} canvas - 画布元素
 * @param {Object} options - 配置选项
 * @param {number} [options.defaultSpeed=1] - 默认播放倍速
 * @param {string} [options.strokeColor='#1a202c'] - 笔触颜色
 * @param {number} [options.baseLineWidth=3] - 基础线条宽度
 * @returns {Object} 回放控制方法和状态
 */
export function useSignatureReplay(canvas, options = {}) {
  const {
    defaultSpeed = 1,
    strokeColor = '#1a202c',
    baseLineWidth = 3
  } = options;

  const ctx = canvas.getContext('2d');

  // 内部状态
  let strokes = []; // 所有笔画数据
  let currentStrokeIndex = 0; // 当前笔画索引
  let currentPointIndex = 0; // 当前点索引
  let animationId = null; // 动画帧ID
  let lastFrameTime = 0; // 上一帧时间
  let accumulatedTime = 0; // 累积时间（用于控制播放速度）
  let isPlaying = false; // 是否正在播放
  let speed = defaultSpeed; // 当前播放速度

  // 回调函数
  let onStatusChange = null;
  let onProgress = null;
  let onComplete = null;

  /**
   * 设置画布样式
   */
  function setCanvasStyle() {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = strokeColor;
  }

  /**
   * 根据压力值计算线条宽度
   * @param {number} pressure - 压力值 (0-1)
   * @returns {number} 线条宽度
   */
  function getLineWidth(pressure) {
    // 压力值影响线条宽度，压力越大线条越粗
    const minWidth = baseLineWidth * 0.5;
    const maxWidth = baseLineWidth * 1.5;
    return minWidth + (maxWidth - minWidth) * pressure;
  }

  /**
   * 清空画布
   */
  function clearCanvas() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  /**
   * 绘制两个点之间的线条
   * @param {Point} from - 起始点
   * @param {Point} to - 结束点
   */
  function drawLine(from, to) {
    const avgPressure = (from.pressure + to.pressure) / 2;
    ctx.lineWidth = getLineWidth(avgPressure);

    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
  }

  /**
   * 绘制单个点（用于笔画起点）
   * @param {Point} point - 点数据
   */
  function drawPoint(point) {
    ctx.lineWidth = getLineWidth(point.pressure);
    ctx.beginPath();
    ctx.arc(point.x, point.y, ctx.lineWidth / 2, 0, Math.PI * 2);
    ctx.fillStyle = strokeColor;
    ctx.fill();
  }

  /**
   * 计算回放进度 (0-1)
   * @returns {number} 进度值
   */
  function calculateProgress() {
    if (strokes.length === 0) return 0;

    let totalPoints = 0;
    let completedPoints = 0;

    for (let i = 0; i < strokes.length; i++) {
      const strokePoints = strokes[i].points.length;
      totalPoints += strokePoints;

      if (i < currentStrokeIndex) {
        completedPoints += strokePoints;
      } else if (i === currentStrokeIndex) {
        completedPoints += currentPointIndex;
      }
    }

    return totalPoints > 0 ? completedPoints / totalPoints : 0;
  }

  /**
   * 触发状态变更回调
   * @param {ReplayStatus} status - 当前状态
   */
  function triggerStatusChange(status) {
    if (onStatusChange) {
      onStatusChange(status);
    }
  }

  /**
   * 触发进度更新回调
   * @param {number} progress - 进度值 (0-1)
   */
  function triggerProgress(progress) {
    if (onProgress) {
      onProgress(progress);
    }
  }

  /**
   * 动画帧处理函数
   * @param {number} timestamp - 当前时间戳
   */
  function animate(timestamp) {
    if (!isPlaying) return;

    if (!lastFrameTime) {
      lastFrameTime = timestamp;
    }

    // 计算实际经过的时间（考虑播放速度）
    const deltaTime = timestamp - lastFrameTime;
    accumulatedTime += deltaTime * speed;
    lastFrameTime = timestamp;

    // 继续绘制直到累积时间用完或绘制完成
    while (accumulatedTime > 0 && isPlaying) {
      const shouldContinue = drawNextSegment();
      if (!shouldContinue) {
        break;
      }
    }

    // 更新进度
    triggerProgress(calculateProgress());

    // 检查是否完成
    if (currentStrokeIndex >= strokes.length) {
      complete();
      return;
    }

    // 继续下一帧
    if (isPlaying) {
      animationId = requestAnimationFrame(animate);
    }
  }

  /**
   * 绘制下一个线段
   * @returns {boolean} 是否还有更多内容需要绘制
   */
  function drawNextSegment() {
    if (currentStrokeIndex >= strokes.length) {
      return false;
    }

    const currentStroke = strokes[currentStrokeIndex];
    const points = currentStroke.points;

    // 如果是笔画的第一个点
    if (currentPointIndex === 0) {
      if (points.length > 0) {
        drawPoint(points[0]);
        currentPointIndex = 1;

        // 如果只有一个点，移动到下一个笔画
        if (points.length === 1) {
          currentStrokeIndex++;
          currentPointIndex = 0;
        }
      } else {
        // 空笔画，跳过
        currentStrokeIndex++;
        currentPointIndex = 0;
      }
      return currentStrokeIndex < strokes.length;
    }

    // 绘制到下一个点
    if (currentPointIndex < points.length) {
      const from = points[currentPointIndex - 1];
      const to = points[currentPointIndex];

      // 计算两点之间的时间间隔
      const timeDiff = to.timestamp - from.timestamp;

      // 如果时间差大于累积时间，等待
      if (timeDiff > accumulatedTime && speed < 10) {
        accumulatedTime = 0;
        return true; // 等待下一帧
      }

      // 绘制线条
      drawLine(from, to);
      accumulatedTime -= timeDiff / Math.max(speed, 1);
      currentPointIndex++;

      // 笔画完成，移动到下一个笔画
      if (currentPointIndex >= points.length) {
        currentStrokeIndex++;
        currentPointIndex = 0;
      }
    }

    return currentStrokeIndex < strokes.length;
  }

  /**
   * 完成回放
   */
  function complete() {
    isPlaying = false;
    cancelAnimationFrame(animationId);
    animationId = null;
    triggerStatusChange('completed');
    if (onComplete) {
      onComplete();
    }
  }

  // ==================== 公开 API ====================

  /**
   * 加载签名数据
   * @param {Stroke[]} signatureData - 签名数据（包含多个笔画）
   */
  function load(signatureData) {
    if (!signatureData || !Array.isArray(signatureData)) {
      console.error('useSignatureReplay: 无效的签名数据');
      return;
    }

    strokes = signatureData.map(stroke => ({
      points: stroke.points || []
    }));

    reset();
  }

  /**
   * 从点数组加载（单笔画格式兼容）
   * @param {Point[]} points - 点数组
   */
  function loadFromPoints(points) {
    if (!points || !Array.isArray(points)) {
      console.error('useSignatureReplay: 无效的点数据');
      return;
    }

    // 将连续的点按时间间隔分组为笔画
    // 如果时间间隔超过 100ms，认为是新笔画
    const groupedStrokes = [];
    let currentStroke = { points: [] };

    for (let i = 0; i < points.length; i++) {
      if (i > 0) {
        const timeDiff = points[i].timestamp - points[i - 1].timestamp;
        if (timeDiff > 100) {
          // 新笔画开始
          if (currentStroke.points.length > 0) {
            groupedStrokes.push(currentStroke);
          }
          currentStroke = { points: [] };
        }
      }
      currentStroke.points.push(points[i]);
    }

    if (currentStroke.points.length > 0) {
      groupedStrokes.push(currentStroke);
    }

    load(groupedStrokes);
  }

  /**
   * 开始/继续回放
   */
  function play() {
    if (isPlaying) return;
    if (strokes.length === 0) return;

    // 如果已经完成，先重置
    if (currentStrokeIndex >= strokes.length) {
      reset();
    }

    isPlaying = true;
    lastFrameTime = 0;
    setCanvasStyle();
    triggerStatusChange('playing');
    animationId = requestAnimationFrame(animate);
  }

  /**
   * 暂停回放
   */
  function pause() {
    if (!isPlaying) return;

    isPlaying = false;
    cancelAnimationFrame(animationId);
    animationId = null;
    triggerStatusChange('paused');
  }

  /**
   * 重置回放到初始状态
   */
  function reset() {
    pause();
    clearCanvas();
    currentStrokeIndex = 0;
    currentPointIndex = 0;
    accumulatedTime = 0;
    lastFrameTime = 0;
    triggerStatusChange('idle');
    triggerProgress(0);
  }

  /**
   * 设置播放速度
   * @param {number} newSpeed - 播放倍速 (0.5 - 5)
   */
  function setSpeed(newSpeed) {
    speed = Math.max(0.5, Math.min(5, newSpeed));
  }

  /**
   * 获取当前播放速度
   * @returns {number} 当前速度
   */
  function getSpeed() {
    return speed;
  }

  /**
   * 跳转到指定进度
   * @param {number} progress - 进度值 (0-1)
   */
  function seek(progress) {
    const wasPlaying = isPlaying;
    pause();
    clearCanvas();

    const targetProgress = Math.max(0, Math.min(1, progress));

    // 计算目标位置
    let totalPoints = 0;
    for (const stroke of strokes) {
      totalPoints += stroke.points.length;
    }

    const targetPointIndex = Math.floor(totalPoints * targetProgress);
    let currentTotalIndex = 0;

    setCanvasStyle();

    // 重新绘制到目标位置
    for (let s = 0; s < strokes.length; s++) {
      const stroke = strokes[s];
      const points = stroke.points;

      if (points.length === 0) continue;

      // 如果这个笔画完全在目标之前
      if (currentTotalIndex + points.length <= targetPointIndex) {
        // 绘制整个笔画
        drawPoint(points[0]);
        for (let p = 1; p < points.length; p++) {
          drawLine(points[p - 1], points[p]);
        }
        currentTotalIndex += points.length;
      }
      // 如果这个笔画部分在目标之前
      else if (currentTotalIndex < targetPointIndex) {
        const pointsToDraw = targetPointIndex - currentTotalIndex;
        drawPoint(points[0]);
        for (let p = 1; p < pointsToDraw && p < points.length; p++) {
          drawLine(points[p - 1], points[p]);
        }

        currentStrokeIndex = s;
        currentPointIndex = pointsToDraw;
        triggerProgress(targetProgress);

        if (wasPlaying) {
          play();
        }
        return;
      }
      // 如果这个笔画完全在目标之后
      else {
        currentStrokeIndex = s;
        currentPointIndex = 0;
        triggerProgress(targetProgress);

        if (wasPlaying) {
          play();
        }
        return;
      }
    }

    // 全部绘制完成
    currentStrokeIndex = strokes.length;
    currentPointIndex = 0;
    triggerProgress(1);

    if (wasPlaying) {
      complete();
    }
  }

  /**
   * 获取当前状态
   * @returns {ReplayStatus} 当前状态
   */
  function getStatus() {
    if (isPlaying) return 'playing';
    if (currentStrokeIndex >= strokes.length && strokes.length > 0) return 'completed';
    if (currentStrokeIndex > 0 || currentPointIndex > 0) return 'paused';
    return 'idle';
  }

  /**
   * 获取总时长（毫秒）
   * @returns {number} 总时长
   */
  function getTotalDuration() {
    if (strokes.length === 0) return 0;

    let firstTimestamp = Infinity;
    let lastTimestamp = 0;

    for (const stroke of strokes) {
      for (const point of stroke.points) {
        firstTimestamp = Math.min(firstTimestamp, point.timestamp);
        lastTimestamp = Math.max(lastTimestamp, point.timestamp);
      }
    }

    return lastTimestamp - firstTimestamp;
  }

  /**
   * 注册状态变更回调
   * @param {Function} callback - 回调函数
   */
  function onStatusChangeCallback(callback) {
    onStatusChange = callback;
  }

  /**
   * 注册进度更新回调
   * @param {Function} callback - 回调函数
   */
  function onProgressCallback(callback) {
    onProgress = callback;
  }

  /**
   * 注册完成回调
   * @param {Function} callback - 回调函数
   */
  function onCompleteCallback(callback) {
    onComplete = callback;
  }

  /**
   * 销毁实例，清理资源
   */
  function destroy() {
    pause();
    strokes = [];
    onStatusChange = null;
    onProgress = null;
    onComplete = null;
  }

  // 返回公开 API
  return {
    // 数据加载
    load,
    loadFromPoints,

    // 播放控制
    play,
    pause,
    reset,

    // 速度和进度
    setSpeed,
    getSpeed,
    seek,

    // 状态查询
    getStatus,
    getTotalDuration,

    // 回调注册
    onStatusChange: onStatusChangeCallback,
    onProgress: onProgressCallback,
    onComplete: onCompleteCallback,

    // 清理
    destroy
  };
}

export default useSignatureReplay;
