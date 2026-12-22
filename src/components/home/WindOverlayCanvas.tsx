'use client';

import { useEffect, useRef } from 'react';
import type * as maplibregl from 'maplibre-gl';
import { getWindVectorAt, isPointOnFrontHemisphere } from '@/lib/globe-geojson';

interface WindParticle {
  lon: number;
  lat: number;
  age: number;
  maxAge: number;
}

interface WindOverlayCanvasProps {
  map: maplibregl.Map | null;
  visible: boolean;
  monthNum: number;
}

/**
 * Lightweight 60fps transparent canvas layered over MapLibre GL JS.
 * Projects animated ocean trade-wind & westerly streamlines onto the front
 * hemisphere of the 3D globe and fades out smoothly as the camera dives into
 * close-up harbor satellite views.
 */
export default function WindOverlayCanvas({
  map,
  visible,
  monthNum,
}: WindOverlayCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<WindParticle[]>([]);
  const monthRef = useRef(monthNum);
  monthRef.current = monthNum;

  useEffect(() => {
    const particles: WindParticle[] = [];
    for (let i = 0; i < 150; i++) {
      particles.push({
        lon: -125 + Math.random() * 145,
        lat: 6 + Math.random() * 41,
        age: Math.random() * 90,
        maxAge: 70 + Math.random() * 80,
      });
    }
    particlesRef.current = particles;
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !map || !visible) {
      if (canvas) {
        const ctx = canvas.getContext('2d');
        ctx?.clearRect(0, 0, canvas.width, canvas.height);
      }
      return;
    }

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    let animId = 0;

    const render = () => {
      const container = map.getContainer();
      const rect = container.getBoundingClientRect();
      const W = Math.max(1, Math.round(rect.width));
      const H = Math.max(1, Math.round(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        animId = requestAnimationFrame(render);
        return;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, W, H);

      const zoom = map.getZoom();
      // Fade streamlines cleanly out between zoom 5.8 and 8.2 so close harbor views stay crisp
      const zoomAlpha = zoom >= 8.2 ? 0 : zoom <= 5.8 ? 1 : (8.2 - zoom) / 2.4;

      if (zoomAlpha > 0.02) {
        const center = map.getCenter();
        const checkHemisphere = zoom < 5.5;
        const mNum = monthRef.current;

        ctx.strokeStyle = 'rgba(242, 250, 252, 0.72)';
        ctx.lineWidth = 1.2;
        ctx.lineCap = 'round';

        for (const pt of particlesRef.current) {
          const v = getWindVectorAt(pt.lon, pt.lat, mNum);
          const oldLon = pt.lon;
          const oldLat = pt.lat;
          pt.lon += v.dx * 0.34;
          pt.lat += v.dy * 0.34;
          pt.age += 1;

          if (
            pt.age > pt.maxAge ||
            pt.lon < -126 ||
            pt.lon > 22 ||
            pt.lat < 4 ||
            pt.lat > 47
          ) {
            pt.lon = -124 + Math.random() * 144;
            pt.lat = 6 + Math.random() * 40;
            pt.age = 0;
            continue;
          }

          if (
            checkHemisphere &&
            !isPointOnFrontHemisphere(oldLon, oldLat, center.lng, center.lat, 0.14)
          ) {
            continue;
          }

          const p1 = map.project([oldLon, oldLat]);
          const p2 = map.project([pt.lon, pt.lat]);

          if (
            p1.x < -30 ||
            p1.x > W + 30 ||
            p1.y < -30 ||
            p1.y > H + 30
          ) {
            continue;
          }

          const dx = p2.x - p1.x;
          const dy = p2.y - p1.y;
          const segLen = Math.hypot(dx, dy);
          // Skip projection wrap jumps across screen edges
          if (segLen < 0.05 || segLen > 45) continue;

          const lifeAlpha = Math.sin((pt.age / pt.maxAge) * Math.PI);
          ctx.globalAlpha = lifeAlpha * 0.62 * zoomAlpha;
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p1.x + dx * 6.2, p1.y + dy * 6.2);
          ctx.stroke();
        }
      }

      ctx.restore();
      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, [map, visible]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full z-10"
    />
  );
}
