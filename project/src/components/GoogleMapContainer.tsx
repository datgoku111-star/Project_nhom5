"use client";

import React, { useEffect, useRef } from "react";
import GoogleMapReact, { Props as GoogleMapReactProps } from "google-map-react";
import { MapCenter, triggerGoogleMapResize } from "@/lib/map-utils";

export interface GoogleMapContainerProps extends GoogleMapReactProps {
  /** Tracks whether the map container is currently visible (e.g. mobile fullscreen toggle). */
  isVisible?: boolean;
  /** Optional explicit center to restore after resize recalculations. */
  resizeCenter?: MapCenter;
  /** Optional wrapper classes (defaults to full width and height with min height). */
  className?: string;
}

const GoogleMapContainer: React.FC<GoogleMapContainerProps> = ({
  isVisible = true,
  resizeCenter,
  className = "relative w-full h-full min-h-[250px]",
  onGoogleApiLoaded,
  defaultCenter,
  ...restProps
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapApiRef = useRef<{ map: any; maps: any } | null>(null);
  const latestCenterRef = useRef<MapCenter | undefined>(
    resizeCenter ||
      (defaultCenter &&
      typeof defaultCenter.lat === "number" &&
      typeof defaultCenter.lng === "number"
        ? defaultCenter
        : undefined)
  );

  useEffect(() => {
    if (resizeCenter) {
      latestCenterRef.current = resizeCenter;
    } else if (
      defaultCenter &&
      typeof defaultCenter.lat === "number" &&
      typeof defaultCenter.lng === "number"
    ) {
      latestCenterRef.current = defaultCenter;
    }
  }, [resizeCenter, defaultCenter]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0 && mapApiRef.current) {
        triggerGoogleMapResize(
          mapApiRef.current.map,
          mapApiRef.current.maps,
          latestCenterRef.current
        );
      }
    });

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isVisible || !mapApiRef.current) return;

    const rafId = window.requestAnimationFrame(() => {
      if (mapApiRef.current) {
        triggerGoogleMapResize(
          mapApiRef.current.map,
          mapApiRef.current.maps,
          latestCenterRef.current
        );
      }
    });

    const timeoutId = window.setTimeout(() => {
      if (mapApiRef.current) {
        triggerGoogleMapResize(
          mapApiRef.current.map,
          mapApiRef.current.maps,
          latestCenterRef.current
        );
      }
    }, 250);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timeoutId);
    };
  }, [isVisible]);

  const handleApiLoaded = (payload: { map: any; maps: any; ref: Element | null }) => {
    mapApiRef.current = { map: payload.map, maps: payload.maps };
    window.requestAnimationFrame(() => {
      triggerGoogleMapResize(payload.map, payload.maps, latestCenterRef.current);
    });
    window.setTimeout(() => {
      triggerGoogleMapResize(payload.map, payload.maps, latestCenterRef.current);
    }, 250);

    if (onGoogleApiLoaded) {
      onGoogleApiLoaded(payload);
    }
  };

  return (
    <div ref={containerRef} className={`nc-google-map-box ${className}`}>
      <GoogleMapReact
        {...restProps}
        defaultCenter={defaultCenter}
        yesIWantToUseGoogleMapApiInternals
        onGoogleApiLoaded={handleApiLoaded}
      />
    </div>
  );
};

export default GoogleMapContainer;
