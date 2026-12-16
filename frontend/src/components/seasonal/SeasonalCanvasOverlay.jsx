import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useSeasonalTheme } from '../../context/SeasonalThemeContext';
import { shouldRenderSeasonalCanvas } from '../../utils/seasonalThemeCore';

const RISING_THEMES = new Set(['new-year', 'vn-national', 'mid-autumn', 'halloween']);

// Tạo bitmap sprite 48x48 MỘT LẦN DUY NHẤT trên RAM cho cả 7 Mùa Lễ Hội (< 0.25ms/frame)
function buildThemeSprites(theme) {
  const size = 48;
  const half = size / 2;

  const makeCanvas = (drawFn) => {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');
    if (g) drawFn(g);
    return c;
  };

  if (theme === 'christmas') {
    const crystal = makeCanvas((g) => {
      g.translate(half, half);
      g.strokeStyle = 'rgba(240, 249, 255, 0.96)';
      g.lineCap = 'round';
      g.lineJoin = 'round';
      for (let i = 0; i < 6; i += 1) {
        g.lineWidth = 2.1;
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(0, -19);
        g.stroke();
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(0, -11);
        g.lineTo(-4.8, -15.2);
        g.moveTo(0, -11);
        g.lineTo(4.8, -15.2);
        g.moveTo(0, -6.5);
        g.lineTo(-3.2, -9.4);
        g.moveTo(0, -6.5);
        g.lineTo(3.2, -9.4);
        g.stroke();
        g.rotate(Math.PI / 3);
      }
      g.beginPath();
      g.arc(0, 0, 2.4, 0, Math.PI * 2);
      g.fillStyle = '#FFFFFF';
      g.fill();
    });

    const snowOrb = makeCanvas((g) => {
      const grad = g.createRadialGradient(half, half, 1.5, half, half, 20);
      grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
      grad.addColorStop(0.38, 'rgba(241, 245, 249, 0.85)');
      grad.addColorStop(0.72, 'rgba(186, 230, 253, 0.28)');
      grad.addColorStop(1, 'rgba(186, 230, 253, 0)');
      g.fillStyle = grad;
      g.beginPath();
      g.arc(half, half, 20, 0, Math.PI * 2);
      g.fill();
    });

    return { primary: crystal, secondary: snowOrb };
  }

  if (theme === 'new-year') {
    const goldStar = makeCanvas((g) => {
      g.translate(half, half);
      const glow = g.createRadialGradient(0, 0, 1, 0, 0, 20);
      glow.addColorStop(0, 'rgba(254, 249, 195, 0.95)');
      glow.addColorStop(0.45, 'rgba(245, 208, 118, 0.38)');
      glow.addColorStop(1, 'rgba(245, 208, 118, 0)');
      g.fillStyle = glow;
      g.beginPath();
      g.arc(0, 0, 20, 0, Math.PI * 2);
      g.fill();

      g.beginPath();
      const r = 17;
      const inner = 4.2;
      g.moveTo(0, -r);
      g.lineTo(inner, -inner);
      g.lineTo(r, 0);
      g.lineTo(inner, inner);
      g.lineTo(0, r);
      g.lineTo(-inner, inner);
      g.lineTo(-r, 0);
      g.lineTo(-inner, -inner);
      g.closePath();
      g.fillStyle = '#FDE68A';
      g.fill();
    });

    const roseSpark = makeCanvas((g) => {
      const grad = g.createRadialGradient(half, half, 1, half, half, 18);
      grad.addColorStop(0, 'rgba(255, 251, 235, 1)');
      grad.addColorStop(0.4, 'rgba(251, 113, 133, 0.72)');
      grad.addColorStop(1, 'rgba(229, 9, 20, 0)');
      g.fillStyle = grad;
      g.beginPath();
      g.arc(half, half, 18, 0, Math.PI * 2);
      g.fill();
    });

    return { primary: goldStar, secondary: roseSpark };
  }

  if (theme === 'valentine') {
    const rosePetal = makeCanvas((g) => {
      g.translate(half, half);
      g.beginPath();
      g.moveTo(0, -15);
      g.bezierCurveTo(14, -10, 13, 9, 0, 16);
      g.bezierCurveTo(-13, 9, -14, -10, 0, -15);
      g.closePath();
      const grad = g.createLinearGradient(0, -15, 0, 16);
      grad.addColorStop(0, '#FDA4AF');
      grad.addColorStop(0.55, '#F43F5E');
      grad.addColorStop(1, '#BE123C');
      g.fillStyle = grad;
      g.fill();
    });

    const rubyBokeh = makeCanvas((g) => {
      const grad = g.createRadialGradient(half, half, 1, half, half, 18);
      grad.addColorStop(0, 'rgba(255, 228, 230, 0.95)');
      grad.addColorStop(0.45, 'rgba(251, 113, 133, 0.55)');
      grad.addColorStop(1, 'rgba(225, 29, 72, 0)');
      g.fillStyle = grad;
      g.beginPath();
      g.arc(half, half, 18, 0, Math.PI * 2);
      g.fill();
    });

    return { primary: rosePetal, secondary: rubyBokeh };
  }

  if (theme === 'vn-national') {
    const fivePointStar = makeCanvas((g) => {
      g.translate(half, half);
      g.beginPath();
      const spikes = 5;
      const outerR = 16;
      const innerR = 6.8;
      let rot = (Math.PI / 2) * 3;
      const step = Math.PI / spikes;
      g.moveTo(0, -outerR);
      for (let i = 0; i < spikes; i += 1) {
        g.lineTo(Math.cos(rot) * outerR, Math.sin(rot) * outerR);
        rot += step;
        g.lineTo(Math.cos(rot) * innerR, Math.sin(rot) * innerR);
        rot += step;
      }
      g.closePath();
      g.fillStyle = '#FACC15';
      g.fill();
    });

    const goldGlow = makeCanvas((g) => {
      const grad = g.createRadialGradient(half, half, 1, half, half, 18);
      grad.addColorStop(0, 'rgba(254, 249, 195, 1)');
      grad.addColorStop(0.45, 'rgba(250, 204, 21, 0.55)');
      grad.addColorStop(1, 'rgba(229, 9, 20, 0)');
      g.fillStyle = grad;
      g.beginPath();
      g.arc(half, half, 18, 0, Math.PI * 2);
      g.fill();
    });

    return { primary: fivePointStar, secondary: goldGlow };
  }

  if (theme === 'mid-autumn') {
    const skyLantern = makeCanvas((g) => {
      const grad = g.createRadialGradient(half, half, 2, half, half, 20);
      grad.addColorStop(0, 'rgba(254, 249, 195, 1)');
      grad.addColorStop(0.42, 'rgba(251, 191, 36, 0.72)');
      grad.addColorStop(0.75, 'rgba(234, 88, 12, 0.25)');
      grad.addColorStop(1, 'rgba(234, 88, 12, 0)');
      g.fillStyle = grad;
      g.beginPath();
      g.arc(half, half, 20, 0, Math.PI * 2);
      g.fill();
    });

    const moonSpark = makeCanvas((g) => {
      g.translate(half, half);
      g.beginPath();
      const r = 13;
      const inner = 3.5;
      g.moveTo(0, -r);
      g.lineTo(inner, -inner);
      g.lineTo(r, 0);
      g.lineTo(inner, inner);
      g.lineTo(0, r);
      g.lineTo(-inner, inner);
      g.lineTo(-r, 0);
      g.lineTo(-inner, -inner);
      g.closePath();
      g.fillStyle = '#FEF08A';
      g.fill();
    });

    return { primary: skyLantern, secondary: moonSpark };
  }

  if (theme === 'halloween') {
    const gothicBat = makeCanvas((g) => {
      g.translate(half, half);
      g.scale(1.45, 1.45);
      g.beginPath();
      g.moveTo(0, -4);
      g.lineTo(-2.2, -7.2);
      g.lineTo(-3.2, -3.8);
      g.bezierCurveTo(-7.5, -6.5, -12, -5.8, -14, -2);
      g.bezierCurveTo(-10.5, -2, -8.5, -0.2, -7.6, 2.8);
      g.bezierCurveTo(-5.2, 1.2, -2.8, 1.8, 0, 5.2);
      g.bezierCurveTo(2.8, 1.8, 5.2, 1.2, 7.6, 2.8);
      g.bezierCurveTo(8.5, -0.2, 10.5, -2, 14, -2);
      g.bezierCurveTo(12, -5.8, 7.5, -6.5, 3.2, -3.8);
      g.lineTo(2.2, -7.2);
      g.closePath();
      g.fillStyle = 'rgba(24, 24, 27, 0.92)';
      g.fill();
      g.strokeStyle = 'rgba(251, 146, 60, 0.85)';
      g.lineWidth = 1.1;
      g.stroke();
    });

    const mysticEmber = makeCanvas((g) => {
      const grad = g.createRadialGradient(half, half, 1, half, half, 18);
      grad.addColorStop(0, 'rgba(254, 215, 170, 1)');
      grad.addColorStop(0.45, 'rgba(249, 115, 22, 0.65)');
      grad.addColorStop(0.78, 'rgba(168, 85, 247, 0.25)');
      grad.addColorStop(1, 'rgba(168, 85, 247, 0)');
      g.fillStyle = grad;
      g.beginPath();
      g.arc(half, half, 18, 0, Math.PI * 2);
      g.fill();
    });

    return { primary: gothicBat, secondary: mysticEmber };
  }

  // 'lunar-tet'
  const apricotFlower = makeCanvas((g) => {
    g.translate(half, half);
    for (let i = 0; i < 5; i += 1) {
      g.beginPath();
      g.ellipse(0, -9.5, 5.2, 8.2, 0, 0, Math.PI * 2);
      g.fillStyle = '#FACC15';
      g.fill();
      g.rotate((Math.PI * 2) / 5);
    }
    g.beginPath();
    g.arc(0, 0, 4.2, 0, Math.PI * 2);
    g.fillStyle = '#E50914';
    g.fill();
    g.beginPath();
    g.arc(0, 0, 1.8, 0, Math.PI * 2);
    g.fillStyle = '#FEF9C3';
    g.fill();
  });

  const peachPetal = makeCanvas((g) => {
    g.translate(half, half);
    g.beginPath();
    g.moveTo(0, -15);
    g.bezierCurveTo(13, -7, 11, 10, 0, 16);
    g.bezierCurveTo(-11, 10, -13, -7, 0, -15);
    g.closePath();
    const grad = g.createLinearGradient(0, -15, 0, 16);
    grad.addColorStop(0, '#FBCFE8');
    grad.addColorStop(0.65, '#F472B6');
    grad.addColorStop(1, '#FB7185');
    g.fillStyle = grad;
    g.fill();
  });

  return { primary: apricotFlower, secondary: peachPetal };
}

export default function SeasonalCanvasOverlay({ disabled = false }) {
  const location = useLocation();
  const { effectiveTheme } = useSeasonalTheme();
  const canvasRef = useRef(null);

  const canRender =
    !disabled && shouldRenderSeasonalCanvas(location.pathname, effectiveTheme);

  useEffect(() => {
    if (!canRender) return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return undefined;

    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.25);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const sprites = buildThemeSprites(effectiveTheme);
    const isMobile = width < 768;
    const count = isMobile ? 24 : 48;
    const isRising = RISING_THEMES.has(effectiveTheme);

    const createParticle = (initial = false) => {
      const roll = Math.random();
      const layer = roll > 0.76 ? 2 : roll > 0.3 ? 1 : 0;

      if (isRising) {
        const sizeByLayer =
          effectiveTheme === 'halloween'
            ? [8, 13, 21][layer]
            : [7, 12, 18][layer];
        const usePrimary =
          effectiveTheme === 'halloween'
            ? layer === 2 && Math.random() > 0.45
            : layer >= 1 && Math.random() > 0.4;

        return {
          layer,
          x: Math.random() * width,
          y: initial ? Math.random() * height : height + 26,
          size: sizeByLayer + Math.random() * 4,
          vy: -(0.34 + layer * 0.22 + Math.random() * 0.34),
          vx: (Math.random() - 0.5) * (effectiveTheme === 'halloween' ? 0.55 : 0.3),
          phase: Math.random() * Math.PI * 2,
          twinkleSpeed: 0.018 + Math.random() * 0.022,
          alpha: [0.36, 0.62, 0.88][layer],
          usePrimary,
          angle: 0,
          spin: effectiveTheme === 'halloween' ? 0 : (Math.random() - 0.5) * 0.01,
        };
      }

      if (effectiveTheme === 'lunar-tet' || effectiveTheme === 'valentine') {
        const sizeByLayer = [9, 14, 19][layer] + Math.random() * 4;
        return {
          layer,
          x: Math.random() * width,
          y: initial ? Math.random() * height : -26,
          size: sizeByLayer,
          vy: 0.45 + layer * 0.24 + Math.random() * 0.4,
          vx: 0.16 + Math.random() * 0.32,
          phase: Math.random() * Math.PI * 2,
          twinkleSpeed: 0.018 + Math.random() * 0.015,
          alpha: [0.4, 0.66, 0.88][layer],
          usePrimary:
            effectiveTheme === 'valentine'
              ? Math.random() > 0.35
              : layer === 2
                ? Math.random() > 0.35
                : Math.random() > 0.65,
          angle: Math.random() * Math.PI * 2,
          spin: (Math.random() - 0.5) * 0.02,
        };
      }

      // 'christmas'
      const sizeByLayer = [6.5, 11, 18][layer] + Math.random() * 4.5;
      return {
        layer,
        x: Math.random() * width,
        y: initial ? Math.random() * height : -24,
        size: sizeByLayer,
        vy: 0.45 + layer * 0.32 + Math.random() * 0.45,
        vx: (Math.random() - 0.5) * 0.35,
        phase: Math.random() * Math.PI * 2,
        twinkleSpeed: 0.016 + Math.random() * 0.014,
        alpha: [0.42, 0.72, 0.92][layer],
        usePrimary: layer === 2 || (layer === 1 && Math.random() > 0.68),
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.014,
      };
    };

    const particles = Array.from({ length: count }, () => createParticle(true));
    let rafId = null;
    let lastTs = performance.now();

    const renderFrame = (nowTs) => {
      if (document.hidden) {
        rafId = null;
        return;
      }

      const dt = Math.min((nowTs - lastTs) / 16.667, 2.2);
      lastTs = nowTs;

      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        p.phase += p.twinkleSpeed * dt;
        p.angle += p.spin * dt;
        p.y += p.vy * dt;
        p.x += (p.vx + Math.sin(p.phase) * (0.28 + p.layer * 0.14)) * dt;

        const img = p.usePrimary ? sprites.primary : sprites.secondary;
        const halfSize = p.size * 0.5;
        const dynamicAlpha = isRising
          ? p.alpha * (0.58 + 0.42 * Math.sin(p.phase))
          : p.alpha;

        ctx.globalAlpha = dynamicAlpha;

        if (p.usePrimary || effectiveTheme === 'lunar-tet' || effectiveTheme === 'valentine') {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(
            effectiveTheme === 'halloween' && p.usePrimary
              ? Math.sin(p.phase) * 0.18
              : p.angle
          );
          if (
            (effectiveTheme === 'lunar-tet' && !p.usePrimary) ||
            (effectiveTheme === 'valentine' && p.usePrimary)
          ) {
            ctx.scale(1, 0.62 + 0.38 * Math.cos(p.phase));
          }
          ctx.drawImage(img, -halfSize, -halfSize, p.size, p.size);
          ctx.restore();
        } else {
          ctx.drawImage(img, p.x - halfSize, p.y - halfSize, p.size, p.size);
        }

        if (isRising) {
          if (p.y < -28 || p.x < -28 || p.x > width + 28) {
            particles[i] = createParticle(false);
          }
        } else if (p.y > height + 28 || p.x < -28 || p.x > width + 28) {
          particles[i] = createParticle(false);
        }
      }

      ctx.globalAlpha = 1;
      rafId = window.requestAnimationFrame(renderFrame);
    };

    const handleVisibility = () => {
      if (document.hidden) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
      } else if (!rafId) {
        lastTs = performance.now();
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    rafId = window.requestAnimationFrame(renderFrame);
    window.addEventListener('resize', resize, { passive: true });
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [canRender, effectiveTheme]);

  if (!canRender) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-30 w-full h-full"
    />
  );
}
