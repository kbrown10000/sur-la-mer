'use client';

import { useEffect, useRef } from 'react';
import type * as maplibregl from 'maplibre-gl';
import { getWindVectorAt, isPointOnFrontHemisphere } from '@/lib/globe-geojson';
import { FLAGSHIP_BOUNDS } from '@/lib/voyage-math';
import type { GeoBounds } from '@/types/voyage';

interface WindParticle {
  lon: number;
  lat: number;
  age: number;
  maxAge: number;
}

export interface WindOverlayCanvasProps {
  map: maplibregl.Map | null;
  visible: boolean;
  monthNum: number;
  bounds?: GeoBounds;
  strokeColor?: string;
  isGlobeProjection?: boolean;
}

function spawnParticle(bounds: GeoBounds, randomAge = false): WindParticle {
  const lonSpan = Math.max(1, bounds.lonMax - bounds.lonMin);
  const latSpan = Math.max(1, bounds.latMax - bounds.latMin);
  return {
    lon: bounds.lonMin + Math.random() * lonSpan,
    lat: bounds.latMin + Math.random() * latSpan,
    age: randomAge ? Math.random() * 90 : 0,
    maxAge: 70 + Math.random() * 80,
  };
}

/**
 * Lightweight 60fps transparent canvas layered over MapLibre GL JS.
 * Projects animated multi-basin trade-wind & westerly streamlines onto the front
 * hemisphere of the 3D globe (or full 2D nautical chart) and fades out smoothly as
 * the camera dives into close-up harbor satellite views.
 */
export default function WindOverlayCanvas({
  map,
  visible,
  monthNum,
  bounds,
  strokeColor = 'rgba(242, 250, 252, 0.72)',
  isGlobeProjection = true,
}: WindOverlayCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<WindParticle[]>([]);
  const monthRef = useRef(monthNum);
  monthRef.current = monthNum;
  const strokeColorRef = useRef(strokeColor);
  strokeColorRef.current = strokeColor;
  const isGlobeProjectionRef = useRef(isGlobeProjection);
  isGlobeProjectionRef.current = isGlobeProjection;

  const boundsRef = useRef<GeoBounds>(bounds ?? FLAGSHIP_BOUNDS);
  const bLonMin = bounds?.lonMin;
  const bLonMax = bounds?.lonMax;
  const bLatMin = bounds?.latMin;
  const bLatMax = bounds?.latMax;

  useEffect(() => {
    const activeBounds: GeoBounds =
      bLonMin !== undefined &&
      bLonMax !== undefined &&
      bLatMin !== undefined &&
      bLatMax !== undefined
        ? { lonMin: bLonMin, lonMax: bLonMax, latMin: bLatMin, latMax: bLatMax }
        : FLAGSHIP_BOUNDS;
    boundsRef.current = activeBounds;

    if (particlesRef.current.length === 0) {
      const particles: WindParticle[] = [];
      for (let i = 0; i < 150; i++) {
        particles.push(spawnParticle(activeBounds, true));
      }
      particlesRef.current = particles;
      return;
    }

    for (const pt of particlesRef.current) {
      if (
        pt.lon < activeBounds.lonMin ||
        pt.lon > activeBounds.lonMax ||
        pt.lat < activeBounds.latMin ||
        pt.lat > activeBounds.latMax
      ) {
        const fresh = spawnParticle(activeBounds, true);
        pt.lon = fresh.lon;
        pt.lat = fresh.lat;
        pt.age = fresh.age;
        pt.maxAge = fresh.maxAge;
      }
    }
  }, [bLonMin, bLonMax, bLatMin, bLatMax]);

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
    let cancelled = false;

    const render = () => {
      if (cancelled) return;

      let container: HTMLElement | null = null;
      let zoom: number;
      let center: maplibregl.LngLat;
      try {
        container = map.getContainer();
        if (!container || !container.isConnected) {
          return;
        }
        zoom = map.getZoom();
        center = map.getCenter();
      } catch {
        // MapLibre instance was disposed mid-frame during 2D <-> 3D switch
        return;
      }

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

      // Fade streamlines cleanly out between zoom 5.8 and 8.2 so close harbor views stay crisp
      const zoomAlpha = zoom >= 8.2 ? 0 : zoom <= 5.8 ? 1 : (8.2 - zoom) / 2.4;

      if (zoomAlpha > 0.02) {
        const checkHemisphere = isGlobeProjectionRef.current && zoom < 5.5;
        const mNum = monthRef.current;
        const activeBounds = boundsRef.current;
        const lonPad = 1.5;
        const latPad = 1.0;

        ctx.strokeStyle = strokeColorRef.current;
        ctx.lineWidth = 1.25;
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
            pt.lon < activeBounds.lonMin - lonPad ||
            pt.lon > activeBounds.lonMax + lonPad ||
            pt.lat < activeBounds.latMin - latPad ||
            pt.lat > activeBounds.latMax + latPad
          ) {
            const fresh = spawnParticle(activeBounds, false);
            pt.lon = fresh.lon;
            pt.lat = fresh.lat;
            pt.age = 0;
            pt.maxAge = fresh.maxAge;
            continue;
          }

          if (
            checkHemisphere &&
            !isPointOnFrontHemisphere(oldLon, oldLat, center.lng, center.lat, 0.14)
          ) {
            continue;
          }

          let p1: maplibregl.Point;
          let p2: maplibregl.Point;
          try {
            p1 = map.project([oldLon, oldLat]);
            p2 = map.project([pt.lon, pt.lat]);
          } catch {
            ctx.restore();
            return;
          }

          if (
            !Number.isFinite(p1.x) ||
            !Number.isFinite(p1.y) ||
            !Number.isFinite(p2.x) ||
            !Number.isFinite(p2.y) ||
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
      if (!cancelled) {
        animId = requestAnimationFrame(render);
      }
    };

    animId = requestAnimationFrame(render);
    return () => {
      cancelled = true;
      cancelAnimationFrame(animId);
    };
  }, [map, visible]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full z-10"
    />
  );
}
