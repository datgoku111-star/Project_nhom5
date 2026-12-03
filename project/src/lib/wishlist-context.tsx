"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/lib/auth-context";
import {
  isValidUuid,
  WishlistItemType,
  WishlistListResponse,
  WishlistRecord,
  WishlistToggleResponse,
} from "@/types/wishlist";

export interface WishlistToggleResult {
  ok: boolean;
  liked?: boolean;
  unauthorized?: boolean;
  error?: string;
}

export interface WishlistRemoveResult {
  ok: boolean;
  unauthorized?: boolean;
  error?: string;
}

interface ToastState {
  id: number;
  type: "success" | "error" | "info";
  message: string;
}

interface WishlistContextType {
  items: WishlistRecord[];
  isLoading: boolean;
  error: string | null;
  isWishlisted: (itemType: WishlistItemType, itemId: string) => boolean;
  getWishlistRecord: (
    itemType: WishlistItemType,
    itemId: string
  ) => WishlistRecord | undefined;
  isPending: (itemType: WishlistItemType, itemId: string) => boolean;
  toggleWishlist: (
    itemType: WishlistItemType,
    itemId: string
  ) => Promise<WishlistToggleResult>;
  removeWishlistById: (wishlistId: string) => Promise<WishlistRemoveResult>;
  refreshWishlist: () => Promise<void>;
}

const makeKey = (itemType: WishlistItemType, itemId: string) =>
  `${itemType}:${itemId}`;

const WishlistContext = createContext<WishlistContextType>({
  items: [],
  isLoading: false,
  error: null,
  isWishlisted: () => false,
  getWishlistRecord: () => undefined,
  isPending: () => false,
  toggleWishlist: async () => ({ ok: false }),
  removeWishlistById: async () => ({ ok: false }),
  refreshWishlist: async () => {},
});

export const WishlistProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { user, isLoading: authLoading } = useAuth();
  const { t } = useTranslation();

  const [items, setItems] = useState<WishlistRecord[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingKeys, setPendingKeys] = useState<Record<string, boolean>>({});
  const [toast, setToast] = useState<ToastState | null>(null);

  // Maps active pending key -> unique operation ID so an old/stale request
  // from a previous session/account can never clear a newer request's lock.
  const pendingOwnersRef = useRef<Map<string, number>>(new Map());
  const operationIdRef = useRef<number>(0);

  // Monotonic counters to invalidate stale fetchWishlists and cross-session ops.
  const fetchRequestIdRef = useRef<number>(0);
  const authEpochRef = useRef<number>(0);
  const activeUserIdRef = useRef<string | null>(null);
  const authLoadingRef = useRef<boolean>(authLoading);
  authLoadingRef.current = authLoading;

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback(
    (type: ToastState["type"], message: string) => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
      setToast({ id: Date.now(), type, message });
      toastTimerRef.current = setTimeout(() => {
        setToast(null);
      }, 3000);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const fetchWishlists = useCallback(
    async (userId: string, requestEpoch: number, signal?: AbortSignal) => {
      const requestId = ++fetchRequestIdRef.current;
      const isStale = () =>
        authLoadingRef.current ||
        fetchRequestIdRef.current !== requestId ||
        authEpochRef.current !== requestEpoch ||
        activeUserIdRef.current !== userId ||
        Boolean(signal?.aborted);

      setIsLoading(true);
      setError(null);

      try {
        const res = await fetch("/api/wishlists", {
          method: "GET",
          credentials: "same-origin",
          signal,
        });

        if (isStale()) {
          return;
        }

        if (res.status === 401) {
          setItems([]);
          setError(
            t("wishlistLoadError", {
              defaultValue: "Could not load wishlist.",
            })
          );
          return;
        }

        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          if (isStale()) {
            return;
          }
          setError(
            data?.error ||
              t("wishlistLoadError", {
                defaultValue: "Could not load wishlist.",
              })
          );
          return;
        }

        const data: WishlistListResponse = await res.json();
        if (isStale()) {
          return;
        }
        setItems(Array.isArray(data.items) ? data.items : []);
      } catch (err: any) {
        if (err?.name === "AbortError" || isStale()) {
          return;
        }
        setError(
          t("wishlistLoadError", {
            defaultValue: "Could not load wishlist.",
          })
        );
      } finally {
        // Only the latest non-aborted request for the active session may clear loading
        if (!isStale()) {
          setIsLoading(false);
        }
      }
    },
    [t]
  );

  useEffect(() => {
    if (authLoading) {
      authEpochRef.current += 1;
      fetchRequestIdRef.current += 1;
      return;
    }

    // Advance epoch and invalidate any previous fetch/mutation operations
    const currentEpoch = ++authEpochRef.current;
    fetchRequestIdRef.current += 1;
    pendingOwnersRef.current.clear();
    setPendingKeys({});

    if (!user?.id) {
      activeUserIdRef.current = null;
      setItems([]);
      setError(null);
      setIsLoading(false);
      return;
    }

    const userId = user.id;
    activeUserIdRef.current = userId;
    setItems([]);
    setError(null);

    const controller = new AbortController();
    fetchWishlists(userId, currentEpoch, controller.signal);

    return () => {
      // Invalidate this effect's request before aborting (covers React Strict Mode)
      fetchRequestIdRef.current += 1;
      controller.abort();
    };
  }, [user?.id, authLoading, fetchWishlists]);

  const itemMap = useMemo(() => {
    const map = new Map<string, WishlistRecord>();
    for (const item of items) {
      map.set(makeKey(item.item_type, item.item_id), item);
    }
    return map;
  }, [items]);

  const isWishlisted = useCallback(
    (itemType: WishlistItemType, itemId: string) => {
      if (!itemId) return false;
      return itemMap.has(makeKey(itemType, itemId));
    },
    [itemMap]
  );

  const getWishlistRecord = useCallback(
    (itemType: WishlistItemType, itemId: string) => {
      if (!itemId) return undefined;
      return itemMap.get(makeKey(itemType, itemId));
    },
    [itemMap]
  );

  const isPending = useCallback(
    (itemType: WishlistItemType, itemId: string) => {
      if (!itemId) return false;
      return Boolean(pendingKeys[makeKey(itemType, itemId)]);
    },
    [pendingKeys]
  );

  const acquirePending = useCallback((key: string): number | null => {
    if (pendingOwnersRef.current.has(key)) {
      return null;
    }
    const opId = ++operationIdRef.current;
    pendingOwnersRef.current.set(key, opId);
    setPendingKeys((prev) => ({ ...prev, [key]: true }));
    return opId;
  }, []);

  const releasePending = useCallback((key: string, opId: number) => {
    if (pendingOwnersRef.current.get(key) !== opId) {
      return;
    }
    pendingOwnersRef.current.delete(key);
    setPendingKeys((prev) => {
      if (!(key in prev)) {
        return prev;
      }
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, []);

  const toggleWishlist = useCallback(
    async (
      itemType: WishlistItemType,
      itemId: string
    ): Promise<WishlistToggleResult> => {
      const normalizedId = String(itemId || "").trim();
      if (!normalizedId) {
        return { ok: false, error: "Invalid item ID" };
      }

      // Guard: Backend hydrates stay and experience items by UUID from Supabase.
      // Reject fallback/demo non-UUID IDs instead of saving unrecoverable rows.
      if (
        (itemType === "stay" || itemType === "experience") &&
        !isValidUuid(normalizedId)
      ) {
        const msg = t("wishlistUnavailableItem", {
          defaultValue: "This demo item cannot be saved to your wishlist.",
        });
        showToast("error", msg);
        return { ok: false, error: msg };
      }

      if (authLoading || authLoadingRef.current) {
        return { ok: false };
      }

      const requestEpoch = authEpochRef.current;
      const requestUserId = activeUserIdRef.current;
      if (!user?.id || !requestUserId || requestUserId !== user.id) {
        return { ok: false, unauthorized: true };
      }

      const key = makeKey(itemType, normalizedId);
      const opId = acquirePending(key);
      if (opId === null) {
        return { ok: false };
      }

      const isCurrentSession = () =>
        !authLoadingRef.current &&
        authEpochRef.current === requestEpoch &&
        activeUserIdRef.current === requestUserId;

      try {
        const res = await fetch("/api/wishlists", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({
            item_type: itemType,
            item_id: normalizedId,
          }),
        });

        if (!isCurrentSession()) {
          return { ok: false };
        }

        if (res.status === 401) {
          return { ok: false, unauthorized: true };
        }

        const data = (await res.json().catch(() => null)) as
          | (Partial<WishlistToggleResponse> & { error?: string })
          | null;

        if (!isCurrentSession()) {
          return { ok: false };
        }

        const fallbackError = t("wishlistActionError", {
          defaultValue: "Failed to update wishlist. Please try again.",
        });

        if (!res.ok || !data || typeof data !== "object") {
          const errMsg = data?.error || fallbackError;
          showToast("error", errMsg);
          return { ok: false, error: errMsg };
        }

        if (data.liked === true) {
          if (!data.item || typeof data.item !== "object") {
            showToast("error", fallbackError);
            return { ok: false, error: fallbackError };
          }

          const savedItem = data.item;
          setItems((prev) => {
            const exists = prev.some(
              (entry) =>
                entry.item_type === itemType && entry.item_id === normalizedId
            );
            if (exists) {
              return prev.map((entry) =>
                entry.item_type === itemType && entry.item_id === normalizedId
                  ? savedItem
                  : entry
              );
            }
            return [savedItem, ...prev];
          });
          showToast(
            "success",
            t("wishlistAddedSuccess", {
              defaultValue: "Saved to your wishlist.",
            })
          );
          return { ok: true, liked: true };
        }

        if (data.liked === false) {
          setItems((prev) =>
            prev.filter(
              (entry) =>
                !(entry.item_type === itemType && entry.item_id === normalizedId)
            )
          );
          showToast(
            "info",
            t("wishlistRemovedSuccess", {
              defaultValue: "Removed from your wishlist.",
            })
          );
          return { ok: true, liked: false };
        }

        // Invalid response shape: report error without mutating wishlist state
        showToast("error", fallbackError);
        return { ok: false, error: fallbackError };
      } catch {
        if (!isCurrentSession()) {
          return { ok: false };
        }
        const errMsg = t("wishlistActionError", {
          defaultValue: "Failed to update wishlist. Please try again.",
        });
        showToast("error", errMsg);
        return { ok: false, error: errMsg };
      } finally {
        releasePending(key, opId);
      }
    },
    [acquirePending, authLoading, releasePending, showToast, t, user?.id]
  );

  const removeWishlistById = useCallback(
    async (wishlistId: string): Promise<WishlistRemoveResult> => {
      if (authLoading || authLoadingRef.current) {
        return { ok: false };
      }

      const requestEpoch = authEpochRef.current;
      const requestUserId = activeUserIdRef.current;
      if (!user?.id || !requestUserId || requestUserId !== user.id) {
        return { ok: false, unauthorized: true };
      }

      const target = items.find((item) => item.id === wishlistId);
      const key = target
        ? makeKey(target.item_type, target.item_id)
        : `id:${wishlistId}`;

      const opId = acquirePending(key);
      if (opId === null) {
        return { ok: false };
      }

      const isCurrentSession = () =>
        !authLoadingRef.current &&
        authEpochRef.current === requestEpoch &&
        activeUserIdRef.current === requestUserId;

      try {
        const res = await fetch(
          `/api/wishlists/${encodeURIComponent(wishlistId)}`,
          {
            method: "DELETE",
            credentials: "same-origin",
          }
        );

        if (!isCurrentSession()) {
          return { ok: false };
        }

        if (res.status === 401) {
          return { ok: false, unauthorized: true };
        }

        const data = await res.json().catch(() => null);

        if (!isCurrentSession()) {
          return { ok: false };
        }

        if (!res.ok) {
          const errMsg =
            data?.error ||
            t("wishlistRemoveError", {
              defaultValue: "Could not remove item from wishlist.",
            });
          showToast("error", errMsg);
          return { ok: false, error: errMsg };
        }

        setItems((prev) => prev.filter((item) => item.id !== wishlistId));
        showToast(
          "info",
          t("wishlistRemovedSuccess", {
            defaultValue: "Removed from your wishlist.",
          })
        );
        return { ok: true };
      } catch {
        if (!isCurrentSession()) {
          return { ok: false };
        }
        const errMsg = t("wishlistRemoveError", {
          defaultValue: "Could not remove item from wishlist.",
        });
        showToast("error", errMsg);
        return { ok: false, error: errMsg };
      } finally {
        releasePending(key, opId);
      }
    },
    [acquirePending, authLoading, items, releasePending, showToast, t, user?.id]
  );

  const refreshWishlist = useCallback(async () => {
    if (
      !authLoading &&
      !authLoadingRef.current &&
      user?.id &&
      activeUserIdRef.current === user.id
    ) {
      await fetchWishlists(user.id, authEpochRef.current);
    }
  }, [authLoading, user?.id, fetchWishlists]);

  const value = useMemo<WishlistContextType>(
    () => ({
      items,
      isLoading,
      error,
      isWishlisted,
      getWishlistRecord,
      isPending,
      toggleWishlist,
      removeWishlistById,
      refreshWishlist,
    }),
    [
      items,
      isLoading,
      error,
      isWishlisted,
      getWishlistRecord,
      isPending,
      toggleWishlist,
      removeWishlistById,
      refreshWishlist,
    ]
  );

  return (
    <WishlistContext.Provider value={value}>
      {children}
      {toast && (
        <div
          role={toast.type === "error" ? "alert" : "status"}
          aria-live="polite"
          className={`fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-50 max-w-xs sm:max-w-sm px-4 py-3 rounded-xl shadow-lg text-sm font-medium transition-all border ${
            toast.type === "error"
              ? "bg-red-50 text-red-800 border-red-200 dark:bg-red-900/90 dark:text-red-100 dark:border-red-700"
              : toast.type === "success"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-900/90 dark:text-emerald-100 dark:border-emerald-700"
              : "bg-neutral-900 text-white border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100"
          }`}
        >
          {toast.message}
        </div>
      )}
    </WishlistContext.Provider>
  );
};

export const useWishlist = () => useContext(WishlistContext);
