import React from 'react';
import ReactDOM from 'react-dom/client';
import SignatureReplay from './components/SignatureReplay';
import './styles/main.css';

function App() {
  return (
    <div style={{ padding: '40px', maxWidth: '600px', margin: '0 auto' }}>
      <h1 style={{ textAlign: 'center', marginBottom: '30px' }}>
        笔迹回放功能演示
      </h1>
      <SignatureReplay />
      <div style={{ marginTop: '30px', padding: '20px', background: '#f0f4f8', borderRadius: '8px' }}>
        <h4>使用说明:</h4>
        <ol>
          <li>点击「加载示例数据」生成模拟笔迹点</li>
          <li>点击「播放」开始回放，笔迹将按真实时间维度绘制</li>
          <li>使用倍速按钮控制回放速度 (0.5x - 3x)</li>
          <li>播放过程中可随时「暂停」或「重置」</li>
        </ol>
      </div>
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
