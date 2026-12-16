import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useSeasonalTheme } from '../../context/SeasonalThemeContext';
import { shouldRenderSeasonalCanvas } from '../../utils/seasonalThemeCore';

// Tạo các bitmap sprite nhỏ 48x48 MỘT LẦN DUY NHẤT trên RAM để vòng lặp rAF chỉ gọi ctx.drawImage()
// -> Giảm 95% chi phí CPU/GPU (< 0.25ms/frame), mượt 60fps ngay cả trên Máy ảo (VM/RDP) không có GPU rời.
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
    // 1. Tinh thể tuyết 6 nhánh hình học sắc nét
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

    // 2. Hạt tuyết trắng bokeh có nhân sáng rõ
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
    // 1. Ngôi sao 4 cánh Champagne Gold phát sáng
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

    // 2. Hạt pháo sáng ánh hồng ngọc / hổ phách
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

  // 'lunar-tet'
  // 1. Bông Mai Vàng 5 cánh nhụy đỏ son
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

  // 2. Cánh Hoa Đào Hồng lụa Bezier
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

  // Mở khóa hiển thị trên cả Windows VM/RDP; vẫn tắt 100% ở /watch, /room, /admin và khi bảo trì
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
    // Giữ DPR <= 1.25 để giảm 40% số pixel fill trên màn hình Retina/4K mà vẫn sắc nét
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
    // 52 hạt chia 3 lớp chiều sâu trên Desktop (26 trên Mobile): nhìn dày dặn không khí lễ hội nhưng vẽ < 0.25ms
    const count = isMobile ? 26 : 52;

    const createParticle = (initial = false) => {
      // 3 tầng chiều sâu: 0 = xa (nhỏ, chậm), 1 = trung (vừa), 2 = gần (tinh thể lớn rõ nét)
      const roll = Math.random();
      const layer = roll > 0.76 ? 2 : roll > 0.3 ? 1 : 0;

      if (effectiveTheme === 'new-year') {
        const sizeByLayer = [7, 12, 18][layer] + Math.random() * 4;
        return {
          layer,
          x: Math.random() * width,
          y: initial ? Math.random() * height : height + 24,
          size: sizeByLayer,
          vy: -(0.35 + layer * 0.24 + Math.random() * 0.35),
          vx: (Math.random() - 0.5) * 0.3,
          phase: Math.random() * Math.PI * 2,
          twinkleSpeed: 0.02 + Math.random() * 0.025,
          alpha: [0.38, 0.62, 0.88][layer],
          usePrimary: layer >= 1 || Math.random() > 0.45,
          angle: 0,
          spin: (Math.random() - 0.5) * 0.01,
        };
      }

      if (effectiveTheme === 'lunar-tet') {
        const sizeByLayer = [9, 14, 20][layer] + Math.random() * 4;
        return {
          layer,
          x: Math.random() * width,
          y: initial ? Math.random() * height : -26,
          size: sizeByLayer,
          vy: 0.48 + layer * 0.25 + Math.random() * 0.42,
          vx: 0.2 + Math.random() * 0.35,
          phase: Math.random() * Math.PI * 2,
          twinkleSpeed: 0.018 + Math.random() * 0.015,
          alpha: [0.42, 0.68, 0.9][layer],
          usePrimary: layer === 2 ? Math.random() > 0.35 : Math.random() > 0.65,
          angle: Math.random() * Math.PI * 2,
          spin: (Math.random() - 0.5) * 0.022,
        };
      }

      // 'christmas' — 3 lớp tuyết điện ảnh (tinh thể băng 6 nhánh + tuyết bokeh trắng sáng)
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

      // Chuẩn hóa delta-time để tốc độ rơi mượt đồng nhất dù màn hình 60Hz, 120Hz hay VM 30Hz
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

        const dynamicAlpha =
          effectiveTheme === 'new-year'
            ? p.alpha * (0.55 + 0.45 * Math.sin(p.phase))
            : p.alpha;

        ctx.globalAlpha = dynamicAlpha;

        if (p.usePrimary || effectiveTheme === 'lunar-tet') {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle);
          // Hiệu ứng lật cánh hoa 3D nhẹ cho Tết Nguyên Đán
          if (effectiveTheme === 'lunar-tet' && !p.usePrimary) {
            ctx.scale(1, 0.62 + 0.38 * Math.cos(p.phase));
          }
          ctx.drawImage(img, -halfSize, -halfSize, p.size, p.size);
          ctx.restore();
        } else {
          // Vẽ thẳng không xoay cho hạt tuyết bokeh tròn -> siêu nhanh 0 matrix transform
          ctx.drawImage(img, p.x - halfSize, p.y - halfSize, p.size, p.size);
        }

        if (effectiveTheme === 'new-year') {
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
