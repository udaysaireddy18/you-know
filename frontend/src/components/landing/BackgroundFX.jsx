import { useEffect, useRef } from 'react';

/**
 * Ambient scene: animated aurora, perspective grid and a lightweight canvas
 * particle field. Canvas is capped at ~60 particles and pauses when hidden.
 */
export default function BackgroundFX({ variant = 'landing' }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return undefined;

    const ctx = canvas.getContext('2d');
    let frame = 0;
    let running = true;
    let particles = [];
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const { innerWidth: w, innerHeight: h } = window;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.min(54, Math.round((w * h) / 26000));
      particles = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: Math.random() * 1.8 + 0.4,
        vx: (Math.random() - 0.5) * 0.14,
        vy: -Math.random() * 0.22 - 0.04,
        a: Math.random() * 0.5 + 0.12,
        hue: Math.random() > 0.55 ? '0,229,255' : Math.random() > 0.4 ? '136,85,255' : '255,43,214',
      }));
    };

    const draw = () => {
      if (!running) return;
      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.y < -10) p.y = h + 10;
        if (p.x < -10) p.x = w + 10;
        if (p.x > w + 10) p.x = -10;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${p.hue},${p.a})`;
        ctx.shadowBlur = 10;
        ctx.shadowColor = `rgba(${p.hue},.7)`;
        ctx.fill();
      }
      ctx.shadowBlur = 0;
      frame = requestAnimationFrame(draw);
    };

    const onVisibility = () => {
      running = document.visibilityState === 'visible';
      if (running) draw();
    };

    resize();
    draw();
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      running = false;
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return (
    <div className={`scene scene--${variant}`} aria-hidden="true">
      <div className="scene__aurora scene__aurora--one" />
      <div className="scene__aurora scene__aurora--two" />
      <div className="scene__aurora scene__aurora--three" />
      <div className="scene__grid" />
      <div className="scene__vignette" />
      <canvas ref={canvasRef} className="scene__canvas" />
    </div>
  );
}
