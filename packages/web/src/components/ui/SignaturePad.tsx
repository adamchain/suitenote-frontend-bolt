import { useRef, useEffect, useState } from 'react';
import { Eraser } from '@phosphor-icons/react';

interface SignaturePadProps {
  value?: string;
  onChange: (dataUrl: string) => void;
  width?: number;
  height?: number;
  className?: string;
  error?: boolean;
  variant?: 'dark' | 'light';
}

export function SignaturePad({
  value,
  onChange,
  width = 400,
  height = 150,
  className = '',
  error = false,
  variant = 'dark',
}: SignaturePadProps) {
  const isLight = variant === 'light';
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const shadowCanvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasDrawn, setHasDrawn] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const shadowCanvas = shadowCanvasRef.current;
    if (!canvas || !shadowCanvas) return;

    const ctx = canvas.getContext('2d');
    const shadowCtx = shadowCanvas.getContext('2d');
    if (!ctx || !shadowCtx) return;

    // Set up canvas for high DPI displays
    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.scale(dpr, dpr);

    // Set up shadow canvas (same dimensions)
    shadowCanvas.width = width * dpr;
    shadowCanvas.height = height * dpr;
    shadowCanvas.style.width = `${width}px`;
    shadowCanvas.style.height = `${height}px`;
    shadowCtx.scale(dpr, dpr);

    // Set drawing styles for main canvas
    ctx.strokeStyle = isLight ? '#1f2937' : '#ffffff';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Set shadow canvas styles (pen indentation effect)
    shadowCtx.strokeStyle = isLight ? 'rgba(0, 0, 0, 0.12)' : 'rgba(255, 255, 255, 0.08)';
    shadowCtx.lineWidth = 3;
    shadowCtx.lineCap = 'round';
    shadowCtx.lineJoin = 'round';
    shadowCtx.filter = 'blur(1px)';

    // Load existing signature if provided
    if (value) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, width, height);
        setHasDrawn(true);
      };
      img.src = value;
    }
  }, [width, height]);

  // Load value when it changes externally
  useEffect(() => {
    if (value && canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d');
      if (!ctx) return;

      const img = new Image();
      img.onload = () => {
        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        setHasDrawn(true);
      };
      img.src = value;
    }
  }, [value, width, height]);

  const getCoordinates = (e: React.MouseEvent | React.TouchEvent): { x: number; y: number } | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;

    const rect = canvas.getBoundingClientRect();

    if ('touches' in e) {
      const touch = e.touches[0];
      return {
        x: touch.clientX - rect.left,
        y: touch.clientY - rect.top,
      };
    }

    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
    const coords = getCoordinates(e);
    if (!coords) return;

    const canvas = canvasRef.current;
    const shadowCanvas = shadowCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    const shadowCtx = shadowCanvas?.getContext('2d');
    if (!ctx || !shadowCtx) return;

    setIsDrawing(true);

    // Main ink stroke
    ctx.beginPath();
    ctx.moveTo(coords.x, coords.y);

    // Shadow/indentation stroke (offset down-right to simulate pen pressure)
    shadowCtx.beginPath();
    shadowCtx.moveTo(coords.x + 1, coords.y + 1.5);
  };

  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing) return;

    const coords = getCoordinates(e);
    if (!coords) return;

    const canvas = canvasRef.current;
    const shadowCanvas = shadowCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    const shadowCtx = shadowCanvas?.getContext('2d');
    if (!ctx || !shadowCtx) return;

    // Main ink stroke
    ctx.lineTo(coords.x, coords.y);
    ctx.stroke();

    // Shadow/indentation stroke (offset to simulate pen pressure indent)
    shadowCtx.lineTo(coords.x + 1, coords.y + 1.5);
    shadowCtx.stroke();

    setHasDrawn(true);
  };

  const stopDrawing = () => {
    if (isDrawing) {
      setIsDrawing(false);
      saveSignature();
    }
  };

  const saveSignature = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const dataUrl = canvas.toDataURL('image/png');
    onChange(dataUrl);
  };

  const clearSignature = () => {
    const canvas = canvasRef.current;
    const shadowCanvas = shadowCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    const shadowCtx = shadowCanvas?.getContext('2d');
    if (!ctx || !canvas) return;

    ctx.clearRect(0, 0, width, height);
    if (shadowCtx) {
      shadowCtx.clearRect(0, 0, width, height);
    }
    setHasDrawn(false);
    onChange('');
  };

  return (
    <div className={className}>
      <div
        className={`relative rounded-lg border ${
          error
            ? 'border-red-500'
            : isLight ? 'border-gray-300' : 'border-zinc-700'
        } ${isLight ? 'bg-white/80' : 'bg-zinc-900'} overflow-hidden shadow-sm`}
      >
        {/* Shadow/indentation canvas (rendered behind main canvas) */}
        <canvas
          ref={shadowCanvasRef}
          className="absolute inset-0 pointer-events-none"
          style={{ width, height }}
        />
        {/* Main signature canvas */}
        <canvas
          ref={canvasRef}
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
          onTouchStart={startDrawing}
          onTouchMove={draw}
          onTouchEnd={stopDrawing}
          className="relative cursor-crosshair touch-none"
          style={{ width, height, background: 'transparent' }}
        />

        {/* Clear button */}
        {hasDrawn && (
          <button
            type="button"
            onClick={clearSignature}
            className={`absolute top-2 right-2 p-1.5 rounded-lg transition-colors ${
              isLight
                ? 'bg-gray-200 hover:bg-gray-300 text-gray-600 hover:text-gray-800'
                : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white'
            }`}
            title="Clear signature"
          >
            <Eraser className="h-4 w-4" />
          </button>
        )}

        {/* Placeholder */}
        {!hasDrawn && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <span className={`text-sm ${isLight ? 'text-gray-400' : 'text-zinc-600'}`}>Sign here</span>
          </div>
        )}

        {/* Signature line */}
        <div className={`absolute bottom-4 left-4 right-4 border-b border-dashed ${isLight ? 'border-gray-300' : 'border-zinc-700'}`} />
      </div>
    </div>
  );
}
