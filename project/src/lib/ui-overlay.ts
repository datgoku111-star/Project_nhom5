"use client";

import { useEffect, useState } from "react";

const OVERLAY_EVENT = "app:ui-overlay-change";
const activeOverlays = new Set<string>();

/**
 * Registers or removes a full-screen overlay identifier so persistent chrome
 * (such as FooterNav or ChatboxAI) can hide while modals/drawers are open.
 */
export function setOverlayOpen(id: string, isOpen: boolean): void {
  if (typeof window === "undefined") return;

  const hadId = activeOverlays.has(id);
  if (isOpen && !hadId) {
    activeOverlays.add(id);
    window.dispatchEvent(new CustomEvent(OVERLAY_EVENT));
  } else if (!isOpen && hadId) {
    activeOverlays.delete(id);
    window.dispatchEvent(new CustomEvent(OVERLAY_EVENT));
  }
}

export function isAnyOverlayOpen(): boolean {
  return activeOverlays.size > 0;
}

/**
 * Tracks whether a given overlay ID is currently registered as open.
 */
export function useRegisterOverlay(id: string, isOpen: boolean): void {
  useEffect(() => {
    setOverlayOpen(id, isOpen);
    return () => {
      setOverlayOpen(id, false);
    };
  }, [id, isOpen]);
}

/**
 * Returns true whenever any full-screen overlay (drawer, photo tour, map) is open.
 */
export function useAnyOverlayOpen(): boolean {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const sync = () => setOpen(isAnyOverlayOpen());
    sync();
    window.addEventListener(OVERLAY_EVENT, sync);
    return () => window.removeEventListener(OVERLAY_EVENT, sync);
  }, []);

  return open;
}
