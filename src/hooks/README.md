# useSignatureReplay Hook 使用说明

## 功能概述

`useSignatureReplay` 是一个自定义React Hook，用于实现签名笔迹的回放功能。它可以按照真实时间维度回放签名过程，支持倍速控制和播放/暂停/重置功能。

## 使用方法

```javascript
import { useSignatureReplay } from './src/hooks/useSignatureReplay.js';

// 在组件中使用
const canvas = document.getElementById('signatureCanvas');
const signatureData = [
  { x: 100, y: 100, pressure: 1.0, timestamp: 0 },
  { x: 110, y: 105, pressure: 1.0, timestamp: 50 },
  // ... 更多点数据
];

const {
  isPlaying,
  isPaused,
  currentPointIndex,
  totalPoints,
  playbackSpeed,
  play,
  pause,
  reset,
  setPlaybackSpeed,
  clearCanvas
} = useSignatureReplay({
  canvas,
  signatureData,
  playbackSpeed: 1 // 默认回放速度
});
```

## 参数说明

### options (Object)

- `canvas` (HTMLCanvasElement): 用于绘制签名的Canvas元素
- `signatureData` (Array): 签名点数据数组，每个点包含：
  - `x` (Number): X坐标
  - `y` (Number): Y坐标
  - `pressure` (Number): 压力值 (0-1)
  - `timestamp` (Number): 时间戳 (毫秒)
- `playbackSpeed` (Number): 回放速度倍数，默认为1

## 返回值

返回一个包含以下属性和方法的对象：

### 状态属性

- `isPlaying` (Boolean): 是否正在播放
- `isPaused` (Boolean): 是否已暂停
- `currentPointIndex` (Number): 当前播放到的点索引
- `totalPoints` (Number): 总点数
- `playbackSpeed` (Number): 当前回放速度

### 控制方法

- `play()`: 开始播放或从暂停处继续播放
- `pause()`: 暂停播放
- `reset()`: 重置播放状态并清空画布
- `setPlaybackSpeed(speed)`: 设置播放速度
- `clearCanvas()`: 清空画布

## 实现原理

1. **真实时间维度回放**: 使用 `requestAnimationFrame` 实现平滑动画，根据每个点的时间戳计算当前应该绘制的点
2. **倍速控制**: 通过修改时间流逝速度实现倍速播放
3. **播放控制**: 维护播放状态，支持暂停和继续功能
4. **渐进式绘制**: 按照时间顺序逐点绘制，模拟真实书写过程

## 示例项目

在 `index-with-replay.html` 中提供了完整的使用示例，包括：
- 签名绘制和数据记录
- 回放控制界面
- 进度条显示
- 速度控制

## 注意事项

1. 确保Canvas元素已正确初始化
2. 签名数据点的时间戳应为相对时间（从0开始）
3. 回放时会自动清空画布并重新绘制
4. 暂停后可以继续播放，保持当前进度