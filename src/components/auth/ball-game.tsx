"use client";

import { useEffect, useRef } from "react";

interface BallGameProps {
  onStats: (touches: number, best: number) => void;
  onStatus: (status: string) => void;
}

/**
 * Balón interactivo del login: imagen real del Molten con física sencilla.
 * Los toques se cuentan; al tocar el suelo el contador se reinicia.
 */
export function BallGame({ onStats, onStatus }: BallGameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const callbacks = useRef({ onStats, onStatus });

  useEffect(() => {
    callbacks.current = { onStats, onStatus };
  }, [onStats, onStatus]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const ball = {
      x: 0,
      y: 0,
      vx: 2.2,
      vy: 1,
      r: 48,
      angle: 0,
      va: 0.02,
    };
    let touches = 0;
    let best = 0;
    let raf = 0;
    let last = 0;
    let ready = false;

    const image = new Image();
    image.src = "/img/ball.webp";
    image.onload = () => {
      ready = true;
    };

    const width = () => window.innerWidth;
    const height = () => window.innerHeight;

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas!.width = Math.floor(width() * dpr);
      canvas!.height = Math.floor(height() * dpr);
      canvas!.style.width = `${width()}px`;
      canvas!.style.height = `${height()}px`;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      ball.r = Math.max(40, Math.min(66, Math.min(width(), height()) * 0.08));
      if (!ball.x) {
        ball.x = width() * 0.24;
        ball.y = Math.max(ball.r + 90, height() * 0.3);
      }
      measureCard();
    }

    function respawn() {
      const margin = ball.r + 40;
      ball.x = margin + Math.random() * Math.max(60, width() - margin * 2);
      ball.y = Math.max(ball.r + 90, height() * 0.4);
      ball.vx = (Math.random() - 0.5) * 4;
      ball.vy = -1.5 - Math.random() * 2;
      ball.va = (Math.random() - 0.5) * 0.08;
      callbacks.current.onStatus("¡Nuevo balón!");
    }

    let cardRect: { left: number; top: number; right: number; bottom: number } | null = null;

    function measureCard() {
      const el = document.querySelector("[data-ball-keepout]");
      if (!el) {
        cardRect = null;
        return;
      }
      const rect = el.getBoundingClientRect();
      const pad = 18;
      cardRect = {
        left: rect.left - pad,
        top: rect.top - pad,
        right: rect.right + pad,
        bottom: rect.bottom + pad,
      };
    }

    function draw() {
      ctx!.clearRect(0, 0, width(), height());

      // Sombra suave
      const floorY = Math.min(height() - 6, ball.y + ball.r * 1.6);
      ctx!.save();
      ctx!.globalAlpha = 0.22;
      ctx!.fillStyle = "#000";
      ctx!.beginPath();
      ctx!.ellipse(ball.x, floorY, ball.r * 0.9, ball.r * 0.22, 0, 0, Math.PI * 2);
      ctx!.fill();
      ctx!.restore();

      // Halo suave para indicar que se puede tocar
      ctx!.save();
      const halo = ctx!.createRadialGradient(
        ball.x,
        ball.y,
        ball.r * 0.9,
        ball.x,
        ball.y,
        ball.r * 1.35,
      );
      halo.addColorStop(0, "rgba(116,221,118,0.18)");
      halo.addColorStop(1, "rgba(116,221,118,0)");
      ctx!.fillStyle = halo;
      ctx!.beginPath();
      ctx!.arc(ball.x, ball.y, ball.r * 1.35, 0, Math.PI * 2);
      ctx!.fill();
      ctx!.restore();

      ctx!.save();
      ctx!.translate(ball.x, ball.y);
      ctx!.rotate(ball.angle);
      ctx!.beginPath();
      ctx!.arc(0, 0, ball.r, 0, Math.PI * 2);
      ctx!.clip();
      if (ready) {
        ctx!.fillStyle = "#f7f7f7";
        ctx!.fillRect(-ball.r, -ball.r, ball.r * 2, ball.r * 2);
        ctx!.drawImage(image, -ball.r, -ball.r, ball.r * 2, ball.r * 2);
      } else {
        ctx!.fillStyle = "#f7f7f7";
        ctx!.fillRect(-ball.r, -ball.r, ball.r * 2, ball.r * 2);
        ctx!.fillStyle = "#008c45";
        ctx!.beginPath();
        ctx!.arc(0, 0, ball.r * 0.45, 0, Math.PI * 1.2);
        ctx!.fill();
        ctx!.fillStyle = "#c8232c";
        ctx!.beginPath();
        ctx!.arc(0, 0, ball.r * 0.45, Math.PI, Math.PI * 2.1);
        ctx!.fill();
      }
      // Brillo esférico
      const shine = ctx!.createRadialGradient(
        -ball.r * 0.35,
        -ball.r * 0.4,
        ball.r * 0.1,
        0,
        0,
        ball.r,
      );
      shine.addColorStop(0, "rgba(255,255,255,0.28)");
      shine.addColorStop(0.55, "rgba(0,0,0,0)");
      shine.addColorStop(1, "rgba(0,0,0,0.35)");
      ctx!.fillStyle = shine;
      ctx!.fillRect(-ball.r, -ball.r, ball.r * 2, ball.r * 2);
      ctx!.restore();
    }

    /** Rebota contra la tarjeta de acceso para no esconderse detrás. */
    function avoidCard() {
      if (!cardRect) return;
      const nearestX = Math.max(cardRect.left, Math.min(ball.x, cardRect.right));
      const nearestY = Math.max(cardRect.top, Math.min(ball.y, cardRect.bottom));
      const dx = ball.x - nearestX;
      const dy = ball.y - nearestY;
      const distance = Math.hypot(dx, dy);

      // Centro dentro de la tarjeta: se expulsa por el lado más cercano.
      if (ball.x > cardRect.left && ball.x < cardRect.right && ball.y > cardRect.top && ball.y < cardRect.bottom) {
        const toLeft = ball.x - cardRect.left;
        const toRight = cardRect.right - ball.x;
        if (toLeft < toRight) {
          ball.x = cardRect.left - ball.r;
          ball.vx = -Math.abs(ball.vx || 2);
        } else {
          ball.x = cardRect.right + ball.r;
          ball.vx = Math.abs(ball.vx || 2);
        }
        return;
      }

      if (distance >= ball.r || distance === 0) return;

      const overlapX = ball.r - Math.abs(dx);
      const overlapY = ball.r - Math.abs(dy);
      if (overlapX < overlapY) {
        const sign = dx >= 0 ? 1 : -1;
        ball.x = nearestX + sign * ball.r;
        ball.vx = sign * Math.max(1.6, Math.abs(ball.vx));
      } else {
        const sign = dy >= 0 ? 1 : -1;
        ball.y = nearestY + sign * ball.r;
        ball.vy = sign * Math.max(1.2, Math.abs(ball.vy));
      }
    }

    function step(now: number) {
      if (!last) last = now;
      const dt = Math.min(32, now - last) / 16.667;
      last = now;

      ball.vy += 0.36 * dt;
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      ball.angle += ball.va * dt;

      if (ball.x - ball.r < 0) {
        ball.x = ball.r;
        ball.vx = Math.abs(ball.vx) * 0.94;
      }
      if (ball.x + ball.r > width()) {
        ball.x = width() - ball.r;
        ball.vx = -Math.abs(ball.vx) * 0.94;
      }

      avoidCard();

      // Sin techo: si sale por arriba, reaparece en otra zona
      if (ball.y + ball.r < -ball.r * 1.5) {
        respawn();
      }

      // Suelo: reinicia el contador de toques
      if (ball.y + ball.r >= height()) {
        ball.y = height() - ball.r;
        ball.vy = -Math.abs(ball.vy) * 0.68;
        if (touches > 0) {
          touches = 0;
          callbacks.current.onStats(0, best);
          callbacks.current.onStatus("Se reinició el contador");
        }
      }

      draw();
      raf = requestAnimationFrame(step);
    }

    function pointerDown(event: PointerEvent) {
      const rect = canvas!.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      const distance = (x - ball.x) ** 2 + (y - ball.y) ** 2;
      // Área de toque generosa (más allá del borde visible).
      if (distance > (ball.r + 28) ** 2) return;

      touches += 1;
      best = Math.max(best, touches);
      ball.vy = -9 - Math.random() * 3;
      ball.vx += (Math.random() - 0.5) * 3;
      ball.va = (Math.random() - 0.5) * 0.12;
      callbacks.current.onStats(touches, best);
      callbacks.current.onStatus(`¡Toque ${touches}!`);
    }

    function pointerMove(event: PointerEvent) {
      const rect = canvas!.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      const near = (x - ball.x) ** 2 + (y - ball.y) ** 2 <= (ball.r + 28) ** 2;
      canvas!.style.cursor = near ? "pointer" : "default";
    }

    resize();
    window.addEventListener("resize", resize);
    canvas.addEventListener("pointerdown", pointerDown);
    canvas.addEventListener("pointermove", pointerMove);
    const measureInterval = window.setInterval(measureCard, 1200);

    if (reduced) {
      draw();
    } else {
      raf = requestAnimationFrame(step);
    }

    return () => {
      cancelAnimationFrame(raf);
      window.clearInterval(measureInterval);
      window.removeEventListener("resize", resize);
      canvas.removeEventListener("pointerdown", pointerDown);
      canvas.removeEventListener("pointermove", pointerMove);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-label="Balón de voleibol interactivo: haz toques antes de entrar"
      role="img"
      className="fixed inset-0 z-0 h-full w-full cursor-pointer"
      style={{ touchAction: "none" }}
    />
  );
}
