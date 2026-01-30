import { useSignatureReplay } from './useSignatureReplay.js';

const signatureData = [
  { x: 50, y: 150, pressure: 0.5, timestamp: 0 },
  { x: 60, y: 148, pressure: 0.55, timestamp: 50 },
  { x: 75, y: 145, pressure: 0.6, timestamp: 100 },
  { x: 95, y: 142, pressure: 0.58, timestamp: 150 },
  { x: 120, y: 140, pressure: 0.62, timestamp: 200 },
  { x: 145, y: 145, pressure: 0.55, timestamp: 250 },
  { x: 165, y: 155, pressure: 0.5, timestamp: 300 },
  { x: 180, y: 170, pressure: 0.45, timestamp: 350 },
  { x: 190, y: 190, pressure: 0.4, timestamp: 400 },
  { x: 195, y: 210, pressure: 0.35, timestamp: 450 },
  { x: 190, y: 230, pressure: 0.4, timestamp: 500 },
  { x: 175, y: 250, pressure: 0.45, timestamp: 550 },
  { x: 150, y: 265, pressure: 0.5, timestamp: 600 },
  { x: 120, y: 270, pressure: 0.55, timestamp: 650 },
  { x: 90, y: 265, pressure: 0.52, timestamp: 700 },
  { x: 65, y: 250, pressure: 0.48, timestamp: 750 },
  { x: 50, y: 225, pressure: 0.45, timestamp: 800 },
  { x: 45, y: 195, pressure: 0.4, timestamp: 850 },
  { x: 50, y: 170, pressure: 0.45, timestamp: 900 },
  { x: 60, y: 150, pressure: 0.5, timestamp: 950 },
  { x: 80, y: 135, pressure: 0.55, timestamp: 1000 },
];

function initSignatureReplay() {
  const replayCanvas = document.getElementById('replayCanvas');
  if (!replayCanvas) {
    const container = document.querySelector('.left-panel');
    if (container) {
      const replayCard = document.createElement('div');
      replayCard.className = 'card';
      replayCard.innerHTML = `
        <h3 class="card-title">
          <span class="card-icon">▶️</span>
          签名回放
        </h3>
        <div class="canvas-container">
          <canvas id="replayCanvas" width="500" height="300"></canvas>
          <div class="replay-progress" id="replayProgress">
            <div class="progress-bar" id="progressBar"></div>
          </div>
        </div>
        <div class="replay-controls">
          <button class="btn btn-primary" id="playBtn">▶️ 播放</button>
          <button class="btn btn-secondary" id="pauseBtn">⏸️ 暂停</button>
          <button class="btn btn-secondary" id="resetBtn">🔄 重置</button>
          <div class="speed-control">
            <label for="speedRange">倍速:</label>
            <input type="range" id="speedRange" min="0.5" max="3" step="0.5" value="1">
            <span id="speedValue">1x</span>
          </div>
        </div>
      `;
      container.appendChild(replayCard);
    }
  }

  setTimeout(() => {
    const canvas = document.getElementById('replayCanvas');
    if (canvas) {
      const replay = useSignatureReplay(canvas, signatureData, {
        speed: 1,
        onProgress: (progress) => {
          const progressBar = document.getElementById('progressBar');
          if (progressBar) {
            progressBar.style.width = `${progress * 100}%`;
          }
        },
        onComplete: () => {
          console.log('回放完成');
        }
      });

      const playBtn = document.getElementById('playBtn');
      const pauseBtn = document.getElementById('pauseBtn');
      const resetBtn = document.getElementById('resetBtn');
      const speedRange = document.getElementById('speedRange');
      const speedValue = document.getElementById('speedValue');

      if (playBtn) {
        playBtn.addEventListener('click', () => {
          replay.play();
        });
      }

      if (pauseBtn) {
        pauseBtn.addEventListener('click', () => {
          replay.pause();
        });
      }

      if (resetBtn) {
        resetBtn.addEventListener('click', () => {
          replay.reset();
        });
      }

      if (speedRange) {
        speedRange.addEventListener('input', (e) => {
          const speed = parseFloat(e.target.value);
          replay.setSpeed(speed);
          if (speedValue) {
            speedValue.textContent = `${speed}x`;
          }
        });
      }
    }
  }, 100);
}

function recordSignaturePoints() {
  const points = [];
  const canvas = document.getElementById('signatureCanvas');
  if (!canvas) return points;

  const ctx = canvas.getContext('2d');
  const originalDraw = ctx.lineTo.bind(ctx);
  const originalMoveTo = ctx.moveTo.bind(ctx);

  ctx.moveTo = function(x, y) {
    originalMoveTo(x, y);
    points.push({
      x,
      y,
      pressure: Math.random() * 0.5 + 0.3,
      timestamp: Date.now()
    });
  };

  ctx.lineTo = function(x, y) {
    originalDraw(x, y);
    points.push({
      x,
      y,
      pressure: Math.random() * 0.5 + 0.3,
      timestamp: Date.now()
    });
  };

  return points;
}

export { initSignatureReplay, recordSignaturePoints, useSignatureReplay };
