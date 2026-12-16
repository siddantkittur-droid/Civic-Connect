import React, { useEffect, useRef, useState, useCallback } from 'react';

// Preset color themes matching Public Grievance and Civic Issue Reporting System aesthetics
export const CIVIC_TUBE_PALETTES = {
  national: {
    name: 'Tiranga & Smart City (Default)',
    tubes: ['#F28C28', '#16A36A', '#0284C7'],
    lights: ['#FF7A00', '#10B981', '#38BDF8', '#F59E0B'],
  },
  saffronGold: {
    name: 'Saffron Energy & Sunrise',
    tubes: ['#F28C28', '#F59E0B', '#EF4444'],
    lights: ['#F97316', '#FBBF24', '#DC2626', '#EA580C'],
  },
  emeraldGreen: {
    name: 'Swachh Bharat Clean Green',
    tubes: ['#16A36A', '#10B981', '#059669'],
    lights: ['#34D399', '#6EE7B7', '#047857', '#F28C28'],
  },
  cyberGov: {
    name: 'Digital India Cyber Grid',
    tubes: ['#06B6D4', '#3B82F6', '#8B5CF6'],
    lights: ['#67E8F9', '#60A5FA', '#A78BFA', '#F28C28'],
  },
};

interface TubesBackgroundProps {
  children?: React.ReactNode;
  className?: string;
  enableClickInteraction?: boolean;
  defaultPalette?: keyof typeof CIVIC_TUBE_PALETTES;
  onColorChange?: (paletteName: string) => void;
  autoStart?: boolean;
}

export const TubesBackground: React.FC<TubesBackgroundProps> = ({
  children,
  className = '',
  enableClickInteraction = true,
  defaultPalette = 'national',
  onColorChange,
  autoStart = true,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const tubesRef = useRef<any>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [currentPaletteKey, setCurrentPaletteKey] = useState<keyof typeof CIVIC_TUBE_PALETTES>(defaultPalette);
  const [useFallback, setUseFallback] = useState(false);

  // Initialize 3D Tubes effect from CDN or graceful local particle fallback
  useEffect(() => {
    let mounted = true;
    let cleanup: (() => void) | undefined;

    const initTubes = async () => {
      if (!canvasRef.current) return;

      // In headless testing or software-only environments, prefer lightweight particle canvas to prevent WebGL timeout
      const isHeadlessOrLowPower =
        (typeof navigator !== 'undefined' && (navigator.webdriver || /HeadlessChrome|Headless/i.test(navigator.userAgent))) ||
        (typeof window !== 'undefined' && window.location.search.includes('disable3d'));

      if (isHeadlessOrLowPower) {
        if (mounted) setUseFallback(true);
        return;
      }

      try {
        // Attempt loading tubes1 module dynamically
        // @ts-ignore
        const module = await import('https://cdn.jsdelivr.net/npm/threejs-components@0.0.19/build/cursors/tubes1.min.js');
        const TubesCursor = module.default;

        if (!mounted || !canvasRef.current) return;

        const initialPalette = CIVIC_TUBE_PALETTES[defaultPalette] || CIVIC_TUBE_PALETTES.national;

        const app = TubesCursor(canvasRef.current, {
          tubes: {
            colors: initialPalette.tubes,
            lights: {
              intensity: 220,
              colors: initialPalette.lights,
            },
          },
        });

        tubesRef.current = app;
        setIsLoaded(true);

        const handleResize = () => {
          if (app && typeof app.resize === 'function') {
            app.resize();
          }
        };

        window.addEventListener('resize', handleResize);

        cleanup = () => {
          window.removeEventListener('resize', handleResize);
          if (app && typeof app.destroy === 'function') {
            try {
              app.destroy();
            } catch (e) {
              // Ignore destroy errors
            }
          }
          tubesRef.current = null;
        };
      } catch (error) {
        console.warn('TubesCursor CDN unavailable or WebGL fallback triggered:', error);
        if (mounted) {
          setUseFallback(true);
        }
      }
    };

    initTubes();

    return () => {
      mounted = false;
      if (cleanup) cleanup();
    };
  }, [defaultPalette]);

  // Fallback 2D neon flow canvas for environments without CDN access or software WebGL limits
  useEffect(() => {
    if (!useFallback || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId: number;
    let width = (canvas.width = canvas.parentElement?.clientWidth || window.innerWidth);
    let height = (canvas.height = canvas.parentElement?.clientHeight || window.innerHeight);

    let mouseX = width / 2;
    let mouseY = height / 2;

    const points: Array<{ x: number; y: number; vx: number; vy: number; color: string; size: number }> = [];
    const colors = CIVIC_TUBE_PALETTES[currentPaletteKey].tubes;

    for (let i = 0; i < 28; i++) {
      points.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 1.5,
        vy: (Math.random() - 0.5) * 1.5,
        color: colors[i % colors.length],
        size: Math.random() * 4 + 2,
      });
    }

    const handleMouseMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouseX = e.clientX - rect.left;
      mouseY = e.clientY - rect.top;
    };

    window.addEventListener('mousemove', handleMouseMove);

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      // Draw subtle connecting neon bezier curves
      ctx.lineWidth = 1.8;
      for (let i = 0; i < points.length; i++) {
        const p = points[i];
        p.x += p.vx;
        p.y += p.vy;

        // Gravitate gently towards mouse cursor
        const dx = mouseX - p.x;
        const dy = mouseY - p.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 300) {
          p.x += (dx / dist) * 0.8;
          p.y += (dy / dist) * 0.8;
        }

        if (p.x < 0 || p.x > width) p.vx *= -1;
        if (p.y < 0 || p.y > height) p.vy *= -1;

        // Draw glowing point
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 12;
        ctx.fill();

        // Connect nearby points
        for (let j = i + 1; j < points.length; j++) {
          const p2 = points[j];
          const d = Math.hypot(p.x - p2.x, p.y - p2.y);
          if (d < 140) {
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.strokeStyle = p.color;
            ctx.globalAlpha = (1 - d / 140) * 0.35;
            ctx.stroke();
            ctx.globalAlpha = 1.0;
          }
        }
      }

      ctx.shadowBlur = 0;
      animId = requestAnimationFrame(render);
    };

    render();

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      cancelAnimationFrame(animId);
    };
  }, [useFallback, currentPaletteKey]);

  // Color randomizer & cycler
  const randomizeColors = useCallback(() => {
    const paletteKeys = Object.keys(CIVIC_TUBE_PALETTES) as Array<keyof typeof CIVIC_TUBE_PALETTES>;
    const nextIndex = (paletteKeys.indexOf(currentPaletteKey) + 1) % paletteKeys.length;
    const nextKey = paletteKeys[nextIndex];
    const newPalette = CIVIC_TUBE_PALETTES[nextKey];

    setCurrentPaletteKey(nextKey);
    if (onColorChange) onColorChange(newPalette.name);

    if (tubesRef.current && tubesRef.current.tubes) {
      try {
        tubesRef.current.tubes.setColors(newPalette.tubes);
        tubesRef.current.tubes.setLightsColors(newPalette.lights);
      } catch (err) {
        console.warn('Error applying new tube colors:', err);
      }
    }
  }, [currentPaletteKey, onColorChange]);

  const handleContainerClick = (e: React.MouseEvent) => {
    // Only randomize if clicked on background, not on interactive buttons/links
    const target = e.target as HTMLElement;
    if (target.closest('button, a, input, select, textarea, form, [role="button"]')) {
      return;
    }

    if (enableClickInteraction) {
      randomizeColors();
    }
  };

  return (
    <div
      ref={containerRef}
      onClick={handleContainerClick}
      className={`relative w-full overflow-hidden ${className}`}
      data-testid="tubes-3d-background"
    >
      {/* 3D WebGL Canvas */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full block pointer-events-auto"
        style={{ touchAction: 'none' }}
      />

      {/* Subtle overlay gradient to ensure high legibility of GovTech copy */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#071626]/85 via-[#10243A]/75 to-[#071626]/90 pointer-events-none" />

      {/* Content overlay */}
      <div className="relative z-10 w-full h-full">
        {children}
      </div>
    </div>
  );
};
