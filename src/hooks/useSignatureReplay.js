/**
 * 签名回放控制器
 */

import { convertToStrokes, interpolatePoint } from '../utils/signatureUtils.js';

/**
 * 回放状态枚举
 * @readonly
 * @enum {string}
 */
export const ReplayStatus = {
    IDLE: 'idle',
    PLAYING: 'playing',
    PAUSED: 'paused',
    COMPLETED: 'completed'
};

/**
 * 创建签名回放控制器
 * @param {Object} options
 * @param {CanvasRenderingContext2D} options.ctx - 画布上下文
 * @param {Function} [options.onStatusChange] - 状态变化回调
 * @param {Function} [options.onProgress] - 进度变化回调
 * @returns {Object} 回放控制器
 */
export function createSignatureReplay({ ctx, onStatusChange, onProgress }) {
    let signatureData = null;
    let currentStatus = ReplayStatus.IDLE;
    let currentProgress = 0; // 0-1
    let playbackSpeed = 1;
    let animationFrameId = null;
    let startTime = 0;
    let pausedTime = 0;

    // 默认线条样式
    const baseLineWidth = 3;
    const minLineWidth = 1;
    const maxLineWidth = 6;

    /**
     * 设置要回放的签名数据
     * @param {Array} points - 签名点数组 [{x, y, pressure, timestamp}]
     */
    function setSignatureData(points) {
        stop();
        signatureData = convertToStrokes(points);
        currentProgress = 0;
        notifyProgress();
        clearCanvas();
    }

    /**
     * 设置倍速
     * @param {number} speed - 倍速值 (0.5, 1, 2, 4等)
     */
    function setSpeed(speed) {
        if (speed <= 0) return;
        playbackSpeed = speed;
        
        if (currentStatus === ReplayStatus.PLAYING) {
            startTime = Date.now() - (pausedTime / playbackSpeed);
        }
    }

    /**
     * 开始播放
     */
    function play() {
        if (!signatureData || signatureData.totalDuration <= 0) return;

        if (currentStatus === ReplayStatus.COMPLETED) {
            currentProgress = 0;
        }

        if (currentStatus === ReplayStatus.PAUSED) {
            startTime = Date.now() - (pausedTime / playbackSpeed);
        } else {
            startTime = Date.now() - (currentProgress * signatureData.totalDuration / playbackSpeed);
        }

        updateStatus(ReplayStatus.PLAYING);
        animate();
    }

    /**
     * 暂停播放
     */
    function pause() {
        if (currentStatus !== ReplayStatus.PLAYING) return;
        
        pausedTime = (Date.now() - startTime) * playbackSpeed;
        cancelAnimationFrame(animationFrameId);
        animationFrameId = null;
        updateStatus(ReplayStatus.PAUSED);
    }

    /**
     * 重置到开始位置
     */
    function reset() {
        cancelAnimationFrame(animationFrameId);
        animationFrameId = null;
        currentProgress = 0;
        pausedTime = 0;
        updateStatus(ReplayStatus.IDLE);
        notifyProgress();
        clearCanvas();
    }

    /**
     * 停止播放并重置
     */
    function stop() {
        cancelAnimationFrame(animationFrameId);
        animationFrameId = null;
        pausedTime = 0;
        updateStatus(ReplayStatus.IDLE);
    }

    /**
     * 跳转到指定进度
     * @param {number} progress - 进度值 0-1
     */
    function seek(progress) {
        if (!signatureData) return;
        
        currentProgress = Math.max(0, Math.min(1, progress));
        notifyProgress();
        drawAtProgress(currentProgress);

        if (currentStatus === ReplayStatus.PLAYING) {
            startTime = Date.now() - (currentProgress * signatureData.totalDuration / playbackSpeed);
        } else if (currentStatus === ReplayStatus.PAUSED) {
            pausedTime = currentProgress * signatureData.totalDuration;
        }
    }

    /**
     * 动画循环
     */
    function animate() {
        if (!signatureData || currentStatus !== ReplayStatus.PLAYING) return;

        const elapsed = (Date.now() - startTime) * playbackSpeed;
        const totalDuration = signatureData.totalDuration;
        
        currentProgress = Math.min(elapsed / totalDuration, 1);
        notifyProgress();

        drawAtProgress(currentProgress);

        if (currentProgress >= 1) {
            updateStatus(ReplayStatus.COMPLETED);
            animationFrameId = null;
            return;
        }

        animationFrameId = requestAnimationFrame(animate);
    }

    /**
     * 绘制指定进度的签名
     * @param {number} progress - 进度 0-1
     */
    function drawAtProgress(progress) {
        if (!signatureData || !ctx) return;

        clearCanvas();

        const currentTime = progress * signatureData.totalDuration;
        
        for (const stroke of signatureData.strokes) {
            const strokeRelativeStart = stroke.startTime - signatureData.startTime;
            const strokeRelativeEnd = stroke.endTime - signatureData.startTime;
            
            if (currentTime < strokeRelativeStart) {
                continue;
            }
            
            const strokePoints = getStrokePointsAtTime(stroke, signatureData.startTime, currentTime);
            
            if (strokePoints.length < 2) continue;
            
            drawStrokeWithPressure(strokePoints);
        }
    }

    /**
     * 获取单个笔画在指定时间的点
     */
    function getStrokePointsAtTime(stroke, signatureStartTime, currentTime) {
        const strokeRelativeStart = stroke.startTime - signatureStartTime;
        const strokeRelativeEnd = stroke.endTime - signatureStartTime;
        
        if (currentTime >= strokeRelativeEnd) {
            return [...stroke.points];
        }
        
        const result = [];
        const strokeElapsed = currentTime - strokeRelativeStart;
        
        for (let i = 0; i < stroke.points.length; i++) {
            const point = stroke.points[i];
            const pointRelativeTime = point.timestamp - stroke.startTime;
            
            if (pointRelativeTime <= strokeElapsed) {
                result.push(point);
            } else {
                if (i > 0) {
                    const prevPoint = stroke.points[i - 1];
                    const prevRelativeTime = prevPoint.timestamp - stroke.startTime;
                    const segmentDuration = pointRelativeTime - prevRelativeTime;
                    
                    if (segmentDuration > 0) {
                        const t = (strokeElapsed - prevRelativeTime) / segmentDuration;
                        result.push(interpolatePoint(prevPoint, point, t));
                    }
                }
                break;
            }
        }
        
        return result;
    }

    /**
     * 带压力感应的笔画绘制
     * 使用分段线性绘制，每段根据压力调整线宽
     */
    function drawStrokeWithPressure(points) {
        if (points.length < 2) return;
        
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#1a202c';
        
        // 遍历所有点对，逐段绘制
        for (let i = 0; i < points.length - 1; i++) {
            const p1 = points[i];
            const p2 = points[i + 1];
            
            // 计算平均压力
            const avgPressure = (p1.pressure + p2.pressure) / 2;
            ctx.lineWidth = minLineWidth + (maxLineWidth - minLineWidth) * avgPressure;
            
            // 绘制线段
            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.stroke();
        }
    }



    /**
     * 清除画布
     */
    function clearCanvas() {
        if (!ctx) return;
        const canvas = ctx.canvas;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
    }

    /**
     * 更新状态
     * @param {string} status 
     */
    function updateStatus(status) {
        currentStatus = status;
        if (onStatusChange) {
            onStatusChange(status);
        }
    }

    /**
     * 通知进度变化
     */
    function notifyProgress() {
        if (onProgress) {
            onProgress(currentProgress);
        }
    }

    /**
     * 获取当前状态
     * @returns {string}
     */
    function getStatus() {
        return currentStatus;
    }

    /**
     * 获取当前进度
     * @returns {number}
     */
    function getProgress() {
        return currentProgress;
    }

    /**
     * 获取当前倍速
     * @returns {number}
     */
    function getSpeed() {
        return playbackSpeed;
    }

    /**
     * 获取总时长
     * @returns {number}
     */
    function getDuration() {
        return signatureData ? signatureData.totalDuration : 0;
    }

    /**
     * 销毁控制器
     */
    function destroy() {
        cancelAnimationFrame(animationFrameId);
        animationFrameId = null;
        signatureData = null;
    }

    return {
        setSignatureData,
        setSpeed,
        play,
        pause,
        reset,
        stop,
        seek,
        getStatus,
        getProgress,
        getSpeed,
        getDuration,
        destroy,
        clearCanvas
    };
}
