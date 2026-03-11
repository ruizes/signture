/**
 * 签名数据工具函数
 */

/**
 * 签名点数据结构
 * @typedef {Object} SignaturePoint
 * @property {number} x - X坐标
 * @property {number} y - Y坐标
 * @property {number} pressure - 压力值 (0-1)
 * @property {number} timestamp - 时间戳 (毫秒)
 */

/**
 * 签名笔画数据结构
 * @typedef {Object} SignatureStroke
 * @property {SignaturePoint[]} points - 笔画点数组
 * @property {number} startTime - 笔画开始时间
 * @property {number} endTime - 笔画结束时间
 */

/**
 * 签名数据结构
 * @typedef {Object} SignatureData
 * @property {SignatureStroke[]} strokes - 笔画数组
 * @property {number} totalDuration - 总时长(毫秒)
 * @property {number} startTime - 开始时间戳
 * @property {number} endTime - 结束时间戳
 */

/**
 * 将扁平的点数组转换为笔画结构
 * @param {SignaturePoint[]} points 
 * @returns {SignatureData}
 */
export function convertToStrokes(points) {
    if (!points || points.length === 0) {
        return { strokes: [], totalDuration: 0, startTime: 0, endTime: 0 };
    }

    const strokes = [];
    let currentStroke = null;
    let lastTimestamp = null;
    const GAP_THRESHOLD = 100; // 笔画间隙阈值(毫秒)

    points.forEach((point, index) => {
        if (index === 0 || (lastTimestamp && point.timestamp - lastTimestamp > GAP_THRESHOLD)) {
            if (currentStroke) {
                currentStroke.endTime = lastTimestamp;
                strokes.push(currentStroke);
            }
            currentStroke = {
                points: [point],
                startTime: point.timestamp
            };
        } else {
            currentStroke.points.push(point);
        }
        lastTimestamp = point.timestamp;
    });

    if (currentStroke) {
        currentStroke.endTime = lastTimestamp;
        strokes.push(currentStroke);
    }

    const startTime = points[0].timestamp;
    const endTime = points[points.length - 1].timestamp;

    return {
        strokes,
        totalDuration: endTime - startTime,
        startTime,
        endTime
    };
}

/**
 * 线性插值获取两点之间的点
 * @param {SignaturePoint} p1 
 * @param {SignaturePoint} p2 
 * @param {number} progress 
 * @returns {SignaturePoint}
 */
export function interpolatePoint(p1, p2, progress) {
    return {
        x: p1.x + (p2.x - p1.x) * progress,
        y: p1.y + (p2.y - p1.y) * progress,
        pressure: p1.pressure + (p2.pressure - p1.pressure) * progress,
        timestamp: p1.timestamp + (p2.timestamp - p1.timestamp) * progress
    };
}

/**
 * 根据时间获取当前应该绘制的点
 * @param {SignatureData} signatureData 
 * @param {number} currentTime - 相对于开始时间的时间(毫秒)
 * @returns {SignaturePoint[]}
 */
export function getPointsAtTime(signatureData, currentTime) {
    const { strokes, startTime } = signatureData;
    const result = [];

    for (const stroke of strokes) {
        const strokePoints = stroke.points;
        
        if (strokePoints.length === 0) continue;

        const strokeRelativeStart = stroke.startTime - startTime;
        const strokeRelativeEnd = stroke.endTime - startTime;

        if (currentTime < strokeRelativeStart) {
            continue;
        }

        if (currentTime >= strokeRelativeEnd) {
            result.push(...strokePoints);
            continue;
        }

        const strokeProgress = currentTime - strokeRelativeStart;
        
        for (let i = 0; i < strokePoints.length - 1; i++) {
            const p1 = strokePoints[i];
            const p2 = strokePoints[i + 1];
            const pointDuration = p2.timestamp - p1.timestamp;
            const pointStart = p1.timestamp - stroke.startTime;

            if (strokeProgress < pointStart) {
                break;
            }

            if (strokeProgress >= pointStart + pointDuration) {
                result.push(p1);
                continue;
            }

            const pointProgress = (strokeProgress - pointStart) / pointDuration;
            result.push(p1);
            result.push(interpolatePoint(p1, p2, pointProgress));
            break;
        }
    }

    return result;
}

/**
 * 生成示例签名数据(用于测试)
 * @returns {SignaturePoint[]}
 */
export function generateSampleSignature() {
    const points = [];
    const startTime = Date.now();
    
    const drawSegment = (startX, startY, endX, endY, duration, startDelay = 0) => {
        const steps = Math.ceil(duration / 16);
        for (let i = 0; i <= steps; i++) {
            const progress = i / steps;
            points.push({
                x: startX + (endX - startX) * progress,
                y: startY + (endY - startY) * progress,
                pressure: 0.5 + Math.sin(progress * Math.PI) * 0.5,
                timestamp: startTime + startDelay + (i * duration / steps)
            });
        }
    };

    drawSegment(100, 150, 200, 100, 500, 0);
    drawSegment(200, 100, 300, 150, 500, 600);
    drawSegment(300, 150, 400, 100, 500, 1200);
    drawSegment(150, 200, 350, 200, 800, 2000);

    return points;
}
