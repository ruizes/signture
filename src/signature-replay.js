/**
 * 签名回放类
 * 用于在非React环境中实现签名回放功能
 */
class SignatureReplay {
    constructor(options = {}) {
        this.canvas = options.canvas;
        this.signatureData = options.signatureData || [];
        this.playbackSpeed = options.playbackSpeed || 1;
        
        // 状态
        this.isPlaying = false;
        this.isPaused = false;
        this.currentPointIndex = 0;
        
        // 内部引用
        this.animationId = null;
        this.startTime = null;
        this.pausedTime = 0;
        this.lastPoint = null;
        this.context = null;
        
        // 回调函数
        this.onStateChange = options.onStateChange || (() => {});
        this.onProgress = options.onProgress || (() => {});
        
        // 初始化
        this.init();
    }
    
    init() {
        if (this.canvas) {
            this.context = this.canvas.getContext('2d');
            if (this.context) {
                this.context.lineWidth = 3;
                this.context.lineCap = 'round';
                this.context.lineJoin = 'round';
                this.context.strokeStyle = '#1a202c';
            }
        }
    }
    
    // 清空画布
    clearCanvas() {
        if (this.context && this.canvas) {
            this.context.clearRect(0, 0, this.canvas.width, this.canvas.height);
        }
    }
    
    // 绘制点
    drawPoint(point, prevPoint) {
        if (!this.context) return;
        
        if (prevPoint) {
            this.context.beginPath();
            this.context.moveTo(prevPoint.x, prevPoint.y);
            this.context.lineTo(point.x, point.y);
            this.context.stroke();
        } else {
            this.context.beginPath();
            this.context.arc(point.x, point.y, 1, 0, 2 * Math.PI);
            this.context.fill();
        }
        
        this.lastPoint = point;
    }
    
    // 回放动画
    animate = (timestamp) => {
        if (!this.startTime) {
            this.startTime = timestamp;
        }
        
        if (this.signatureData.length === 0) {
            this.stop();
            return;
        }
        
        const elapsed = (timestamp - this.startTime + this.pausedTime) * this.playbackSpeed;
        let pointIndex = 0;
        
        // 找到当前应该绘制的点
        for (let i = 0; i < this.signatureData.length; i++) {
            if (this.signatureData[i].timestamp <= elapsed) {
                pointIndex = i;
            } else {
                break;
            }
        }
        
        // 绘制从上一个点到当前点的所有点
        const startIndex = Math.max(0, this.currentPointIndex);
        for (let i = startIndex; i <= pointIndex && i < this.signatureData.length; i++) {
            const prevPoint = i > 0 ? this.signatureData[i - 1] : null;
            this.drawPoint(this.signatureData[i], prevPoint);
        }
        
        this.currentPointIndex = pointIndex;
        
        // 更新进度
        this.onProgress(this.currentPointIndex, this.signatureData.length);
        
        // 检查是否完成
        if (pointIndex >= this.signatureData.length - 1) {
            this.stop();
            return;
        }
        
        // 继续动画
        if (this.isPlaying && !this.isPaused) {
            this.animationId = requestAnimationFrame(this.animate);
        }
    }
    
    // 开始播放
    play() {
        if (this.signatureData.length === 0) return;
        
        if (this.isPaused) {
            // 从暂停处继续
            this.isPaused = false;
            this.isPlaying = true;
            this.animationId = requestAnimationFrame(this.animate);
        } else {
            // 重新开始
            this.clearCanvas();
            this.currentPointIndex = 0;
            this.isPlaying = true;
            this.isPaused = false;
            this.startTime = null;
            this.pausedTime = 0;
            this.lastPoint = null;
            this.animationId = requestAnimationFrame(this.animate);
        }
        
        this.onStateChange(this.getState());
    }
    
    // 暂停播放
    pause() {
        if (!this.isPlaying) return;
        
        this.isPaused = true;
        this.isPlaying = false;
        
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
        }
        
        // 记录暂停时的时间
        if (this.startTime) {
            this.pausedTime += (performance.now() - this.startTime) * this.playbackSpeed;
            this.startTime = null;
        }
        
        this.onStateChange(this.getState());
    }
    
    // 停止并重置
    reset() {
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
        }
        
        this.isPlaying = false;
        this.isPaused = false;
        this.currentPointIndex = 0;
        this.startTime = null;
        this.pausedTime = 0;
        this.lastPoint = null;
        this.clearCanvas();
        
        this.onStateChange(this.getState());
        this.onProgress(0, this.signatureData.length);
    }
    
    // 设置播放速度
    setPlaybackSpeed(speed) {
        this.playbackSpeed = speed;
        this.onStateChange(this.getState());
    }
    
    // 获取当前状态
    getState() {
        return {
            isPlaying: this.isPlaying,
            isPaused: this.isPaused,
            currentPointIndex: this.currentPointIndex,
            totalPoints: this.signatureData.length,
            playbackSpeed: this.playbackSpeed
        };
    }
    
    // 停止（内部使用）
    stop() {
        this.isPlaying = false;
        this.isPaused = false;
        this.onStateChange(this.getState());
    }
}

// 导出到全局
window.SignatureReplay = SignatureReplay;