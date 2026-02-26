function useSignatureReplay(canvas) {
    let signatureData = [];
    let playbackSpeed = 1;
    let isPlaying = false;
    let currentIndex = 0;
    let startTime = 0;
    let animationId = null;
    let ctx = null;
    let onStateChangeCallback = null;

    if (canvas) {
        ctx = canvas.getContext('2d');
    }

    function drawPoint(prevPoint, currPoint) {
        if (!ctx || !prevPoint || !currPoint) return;

        const pressureScale = currPoint.pressure / 100;
        ctx.lineWidth = Math.max(1, 6 * pressureScale);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#1a202c';

        ctx.beginPath();
        ctx.moveTo(prevPoint.x, prevPoint.y);
        ctx.lineTo(currPoint.x, currPoint.y);
        ctx.stroke();
    }

    function animate() {
        if (!isPlaying || !signatureData.length) return;

        const elapsed = (Date.now() - startTime) * playbackSpeed;
        const firstTimestamp = signatureData[0].timestamp;

        while (currentIndex < signatureData.length) {
            const current = signatureData[currentIndex];
            const relativeTime = current.timestamp - firstTimestamp;

            if (relativeTime <= elapsed) {
                if (currentIndex === 0) {
                    drawPoint(current, current);
                } else {
                    const prev = signatureData[currentIndex - 1];
                    if (!prev.isPenUp && !current.isPenUp) {
                        drawPoint(prev, current);
                    }
                }
                currentIndex++;
            } else {
                break;
            }
        }

        if (currentIndex >= signatureData.length) {
            isPlaying = false;
            animationId = null;
            notifyStateChange();
            return;
        }

        animationId = requestAnimationFrame(animate);
    }

    function notifyStateChange() {
        if (onStateChangeCallback) {
            onStateChangeCallback({
                isPlaying,
                currentIndex,
                totalPoints: signatureData.length,
                progress: signatureData.length ? (currentIndex / signatureData.length) * 100 : 0
            });
        }
    }

    return {
        loadData(data) {
            signatureData = data || [];
            this.reset();
        },

        setCanvas(newCanvas) {
            canvas = newCanvas;
            if (canvas) {
                ctx = canvas.getContext('2d');
            }
        },

        play() {
            if (isPlaying || !signatureData.length) return;
            if (currentIndex >= signatureData.length) {
                currentIndex = 0;
                if (ctx) {
                    ctx.clearRect(0, 0, canvas.width, canvas.height);
                }
            }

            isPlaying = true;
            const firstTimestamp = signatureData[0].timestamp;
            let startOffset = 0;
            if (currentIndex > 0) {
                const currentPoint = signatureData[Math.max(0, currentIndex - 1)];
                startOffset = currentPoint.timestamp - firstTimestamp;
            }
            startTime = Date.now() - (startOffset / playbackSpeed);

            animate();
            notifyStateChange();
        },

        pause() {
            isPlaying = false;
            if (animationId) {
                cancelAnimationFrame(animationId);
                animationId = null;
            }
            notifyStateChange();
        },

        reset() {
            this.pause();
            currentIndex = 0;
            if (ctx && canvas) {
                ctx.clearRect(0, 0, canvas.width, canvas.height);
            }
            notifyStateChange();
        },

        setSpeed(speed) {
            playbackSpeed = Math.max(0.1, Math.min(10, speed));
            if (isPlaying) {
                const wasPlaying = isPlaying;
                this.pause();
                if (wasPlaying) {
                    this.play();
                }
            }
        },

        getState() {
            return {
                isPlaying,
                currentIndex,
                totalPoints: signatureData.length,
                progress: signatureData.length ? (currentIndex / signatureData.length) * 100 : 0,
                playbackSpeed
            };
        },

        onStateChange(callback) {
            onStateChangeCallback = callback;
        },

        hasData() {
            return signatureData.length > 0;
        }
    };
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = useSignatureReplay;
}

if (typeof window !== 'undefined') {
    window.useSignatureReplay = useSignatureReplay;
}
