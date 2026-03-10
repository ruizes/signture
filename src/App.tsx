import { useState, useRef, useEffect } from 'react';
import { SignatureReplay } from './components/SignatureReplay';

interface SignaturePoint {
  x: number;
  y: number;
  pressure: number;
  timestamp: number;
}

type Stroke = SignaturePoint[];

export default function App() {
  const [signatureData, setSignatureData] = useState<Stroke[]>([]);
  const [isDrawing, setIsDrawing] = useState(false);
  const [currentStroke, setCurrentStroke] = useState<SignaturePoint[]>([]);
  const [showReplay, setShowReplay] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const lastPointRef = useRef<SignaturePoint | null>(null);

  const getCoordinates = (e: MouseEvent | TouchEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  };

  const getPressure = (e: MouseEvent | TouchEvent) => {
    if ('touches' in e && e.touches.length > 0) {
      const touch = e.touches[0];
      return 'force' in touch ? (touch as any).force : 0.5;
    }
    return 0.5;
  };

  const drawPoint = (point: SignaturePoint, prevPoint: SignaturePoint | null) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.lineWidth = 2 + point.pressure * 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#1a202c';

    if (prevPoint) {
      ctx.beginPath();
      ctx.moveTo(prevPoint.x, prevPoint.y);
      ctx.lineTo(point.x, point.y);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(point.x, point.y, 1 + point.pressure, 0, Math.PI * 2);
      ctx.fillStyle = '#1a202c';
      ctx.fill();
    }
  };

  const startDrawing = (e: MouseEvent | TouchEvent) => {
    e.preventDefault();
    setIsDrawing(true);
    const coords = getCoordinates(e);
    const pressure = getPressure(e);
    const timestamp = Date.now();

    const newPoint: SignaturePoint = {
      x: coords.x,
      y: coords.y,
      pressure,
      timestamp,
    };

    setCurrentStroke([newPoint]);
    lastPointRef.current = newPoint;
    drawPoint(newPoint, null);
  };

  const draw = (e: MouseEvent | TouchEvent) => {
    if (!isDrawing) return;
    e.preventDefault();

    const coords = getCoordinates(e);
    const pressure = getPressure(e);
    const timestamp = Date.now();

    const newPoint: SignaturePoint = {
      x: coords.x,
      y: coords.y,
      pressure,
      timestamp,
    };

    setCurrentStroke(prev => [...prev, newPoint]);
    drawPoint(newPoint, lastPointRef.current);
    lastPointRef.current = newPoint;
  };

  const stopDrawing = () => {
    if (!isDrawing) return;
    setIsDrawing(false);

    if (currentStroke.length > 0) {
      setSignatureData(prev => [...prev, currentStroke]);
    }

    setCurrentStroke([]);
    lastPointRef.current = null;
  };

  const clearSignature = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setSignatureData([]);
    setCurrentStroke([]);
    lastPointRef.current = null;
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    canvas.addEventListener('mousedown', startDrawing);
    canvas.addEventListener('mousemove', draw);
    canvas.addEventListener('mouseup', stopDrawing);
    canvas.addEventListener('mouseout', stopDrawing);
    canvas.addEventListener('touchstart', startDrawing);
    canvas.addEventListener('touchmove', draw);
    canvas.addEventListener('touchend', stopDrawing);

    return () => {
      canvas.removeEventListener('mousedown', startDrawing);
      canvas.removeEventListener('mousemove', draw);
      canvas.removeEventListener('mouseup', stopDrawing);
      canvas.removeEventListener('mouseout', stopDrawing);
      canvas.removeEventListener('touchstart', startDrawing);
      canvas.removeEventListener('touchmove', draw);
      canvas.removeEventListener('touchend', stopDrawing);
    };
  }, [isDrawing, currentStroke]);

  return (
    <div className="app">
      <header className="header">
        <div className="container">
          <div className="header-content">
            <h1 className="logo">
              <span className="logo-icon">✍️</span>
              签名验证系统
            </h1>
          </div>
        </div>
      </header>

      <main className="main">
        <div className="container">
          <div className="section intro">
            <h2 className="section-title">基于模式识别的动态签名验证</h2>
            <p className="section-desc">利用先进的模式识别技术，实现手写签名的自动化识别与真伪鉴别</p>
          </div>

          <div className="content-grid">
            <div className="left-panel">
              <div className="card">
                <h3 className="card-title">
                  <span className="card-icon">📝</span>
                  签名输入区域
                </h3>
                <div className="canvas-container">
                  <canvas
                    ref={canvasRef}
                    width={500}
                    height={300}
                    id="signatureCanvas"
                  />
                  <div className="canvas-placeholder" style={{ display: signatureData.length > 0 ? 'none' : 'block' }}>
                    请在上方绘制您的签名
                  </div>
                </div>
                <div className="button-group">
                  <button className="btn btn-primary" onClick={clearSignature}>
                    清除签名
                  </button>
                  <button
                    className="btn btn-secondary"
                    onClick={() => setShowReplay(!showReplay)}
                    disabled={signatureData.length === 0}
                  >
                    {showReplay ? '隐藏回放' : '回放签名'}
                  </button>
                </div>
              </div>

              {showReplay && (
                <div className="card">
                  <h3 className="card-title">
                    <span className="card-icon">▶️</span>
                    签名回放
                  </h3>
                  <SignatureReplay signatureData={signatureData} />
                </div>
              )}
            </div>

            <div className="right-panel">
              <div className="card">
                <h3 className="card-title">
                  <span className="card-icon">📊</span>
                  签名信息
                </h3>
                <div className="features">
                  <div className="feature-item">
                    <span className="feature-label">笔画数:</span>
                    <span className="feature-value">{signatureData.length}</span>
                  </div>
                  <div className="feature-item">
                    <span className="feature-label">数据点数:</span>
                    <span className="feature-value">{signatureData.reduce((sum, stroke) => sum + stroke.length, 0)}</span>
                  </div>
                  <div className="feature-item">
                    <span className="feature-label">签名时长:</span>
                    <span className="feature-value">
                      {signatureData.length > 0
                        ? ((signatureData[signatureData.length - 1][signatureData[signatureData.length - 1].length - 1].timestamp - signatureData[0][0].timestamp) / 1000).toFixed(2) + 's'
                        : '-'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
