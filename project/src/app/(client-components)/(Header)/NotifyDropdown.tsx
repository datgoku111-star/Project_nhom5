"use client";

import { Popover, Transition } from "@headlessui/react";
import { BellIcon } from "@heroicons/react/24/outline";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { FC, Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/lib/auth-context";
import {
  getNotificationReference,
  getSafeNotificationLink,
  type NotificationRecord,
} from "@/lib/notification-shared";
import {
  DEFAULT_LANGUAGE,
  isAppLanguage,
  toFormattingLocale,
} from "@/lib/locale";

interface Props {
  className?: string;
}

interface NotificationsResponse {
  notifications: NotificationRecord[];
  unreadCount: number;
}

interface NotificationStoreState {
  userId: string | null;
  notifications: NotificationRecord[];
  unreadCount: number;
  isLoading: boolean;
  error: string;
  lastFetchedAt: number;
}

const REFRESH_INTERVAL_MS = 30_000;
const DEDUPE_WINDOW_MS = 2_000;

// Shared store so multiple responsive header mounts (MainNav1/MainNav2 render
// separate desktop/tablet/mobile NotifyDropdown nodes) only trigger one fetch,
// one polling timer, and one focus listener, while staying in sync.
let sharedState: NotificationStoreState = {
  userId: null,
  notifications: [],
  unreadCount: 0,
  isLoading: false,
  error: "",
  lastFetchedAt: 0,
};
let inFlightFetch: Promise<void> | null = null;
let inFlightUserId: string | null = null;
let sharedIntervalId: number | null = null;
let sharedFocusHandler: (() => void) | null = null;
let activeSubscribers = 0;
const subscribers = new Set<(state: NotificationStoreState) => void>();

function notifySubscribers() {
  subscribers.forEach((listener) => listener(sharedState));
}

function setSharedState(partial: Partial<NotificationStoreState>) {
  sharedState = { ...sharedState, ...partial };
  notifySubscribers();
}

function resetSharedState(userId: string | null = null) {
  inFlightFetch = null;
  inFlightUserId = null;
  sharedState = {
    userId,
    notifications: [],
    unreadCount: 0,
    isLoading: false,
    error: "",
    lastFetchedAt: 0,
  };
  notifySubscribers();
}

function fetchSharedNotifications(
  userId: string,
  options: { showLoading?: boolean; force?: boolean } = {}
): Promise<void> {
  const { showLoading = false, force = false } = options;
  if (!userId) {
    resetSharedState(null);
    return Promise.resolve();
  }

  if (sharedState.userId !== userId) {
    sharedState = {
      userId,
      notifications: [],
      unreadCount: 0,
      isLoading: false,
      error: "",
      lastFetchedAt: 0,
    };
  }

  if (inFlightFetch && inFlightUserId === userId) {
    return inFlightFetch;
  }

  if (
    !force &&
    sharedState.lastFetchedAt > 0 &&
    Date.now() - sharedState.lastFetchedAt < DEDUPE_WINDOW_MS
  ) {
    return Promise.resolve();
  }

  if (showLoading && sharedState.notifications.length === 0) {
    setSharedState({ isLoading: true });
  }

  inFlightUserId = userId;
  const requestPromise = (async () => {
    try {
      const response = await fetch("/api/notifications", {
        cache: "no-store",
        credentials: "same-origin",
      });
      if (sharedState.userId !== userId) return;
      if (!response.ok) throw new Error("notification-load-failed");

      const data = (await response.json()) as NotificationsResponse;
      setSharedState({
        notifications: data.notifications || [],
        unreadCount: data.unreadCount || 0,
        error: "",
        lastFetchedAt: Date.now(),
        isLoading: false,
      });
    } catch {
      if (sharedState.userId !== userId) return;
      setSharedState({
        error: "notificationLoadError",
        isLoading: false,
        lastFetchedAt: Date.now(),
      });
    } finally {
      if (inFlightUserId === userId) {
        inFlightFetch = null;
        inFlightUserId = null;
      }
    }
  })();

  inFlightFetch = requestPromise;
  return requestPromise;
}

function stopSharedPolling() {
  if (typeof window === "undefined") return;
  if (sharedIntervalId !== null) {
    window.clearInterval(sharedIntervalId);
    sharedIntervalId = null;
  }
  if (sharedFocusHandler) {
    window.removeEventListener("focus", sharedFocusHandler);
    sharedFocusHandler = null;
  }
}

function ensureSharedPolling() {
  if (typeof window === "undefined") return;
  if (sharedIntervalId !== null) return;

  const refresh = () => {
    if (sharedState.userId) {
      void fetchSharedNotifications(sharedState.userId, { showLoading: false });
    }
  };
  sharedFocusHandler = refresh;
  sharedIntervalId = window.setInterval(refresh, REFRESH_INTERVAL_MS);
  window.addEventListener("focus", refresh);
}

const NotifyDropdown: FC<Props> = ({ className = "" }) => {
  const router = useRouter();
  const { user } = useAuth();
  const { t, i18n } = useTranslation();
  const [storeState, setStoreState] = useState<NotificationStoreState>(
    () =>
      user?.id && sharedState.userId === user.id
        ? sharedState
        : {
            userId: user?.id || null,
            notifications: [],
            unreadCount: 0,
            isLoading: false,
            error: "",
            lastFetchedAt: 0,
          }
  );
  const [isMarkingAll, setIsMarkingAll] = useState(false);

  const { notifications, unreadCount, isLoading, error } = storeState;

  const activeLanguage = isAppLanguage(i18n.language)
    ? i18n.language
    : DEFAULT_LANGUAGE;
  const dateFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat(toFormattingLocale(activeLanguage), {
        dateStyle: "medium",
        timeStyle: "short",
      }),
    [activeLanguage]
  );

  const loadNotifications = useCallback(
    async (showLoading = false, force = false) => {
      if (!user?.id) {
        resetSharedState(null);
        return;
      }
      await fetchSharedNotifications(user.id, { showLoading, force });
    },
    [user?.id]
  );

  useEffect(() => {
    const listener = (next: NotificationStoreState) => setStoreState(next);
    subscribers.add(listener);
    activeSubscribers += 1;

    if (!user?.id) {
      if (sharedState.userId !== null || sharedState.notifications.length > 0) {
        resetSharedState(null);
      } else {
        setStoreState(sharedState);
      }
    } else {
      setStoreState(
        sharedState.userId === user.id
          ? sharedState
          : {
              userId: user.id,
              notifications: [],
              unreadCount: 0,
              isLoading: false,
              error: "",
              lastFetchedAt: 0,
            }
      );
      ensureSharedPolling();
      void fetchSharedNotifications(user.id, { showLoading: true });
    }

    return () => {
      subscribers.delete(listener);
      activeSubscribers = Math.max(0, activeSubscribers - 1);
      if (activeSubscribers === 0) {
        stopSharedPolling();
      }
    };
  }, [user?.id]);

  const markAllAsRead = async () => {
    if (unreadCount === 0 || isMarkingAll) return;
    setIsMarkingAll(true);
    try {
      const response = await fetch("/api/notifications/read-all", {
        method: "PATCH",
        credentials: "same-origin",
      });
      if (!response.ok) throw new Error("notification-update-failed");

      setSharedState({
        notifications: sharedState.notifications.map((notification) => ({
          ...notification,
          is_read: true,
        })),
        unreadCount: 0,
        error: "",
      });
    } catch {
      setSharedState({ error: "notificationUpdateError" });
    } finally {
      setIsMarkingAll(false);
    }
  };

  const openNotification = async (
    notification: NotificationRecord,
    close: () => void
  ) => {
    if (!notification.is_read) {
      try {
        const response = await fetch(
          `/api/notifications/${encodeURIComponent(notification.id)}/read`,
          { method: "PATCH", credentials: "same-origin" }
        );
        if (!response.ok) throw new Error("notification-update-failed");

        setSharedState({
          notifications: sharedState.notifications.map((item) =>
            item.id === notification.id ? { ...item, is_read: true } : item
          ),
          unreadCount: Math.max(0, sharedState.unreadCount - 1),
        });
      } catch {
        setSharedState({ error: "notificationUpdateError" });
        return;
      }
    }

    close();
    router.push(getSafeNotificationLink(notification.link) as Route);
  };

  return (
    <Popover className={`relative flex ${className}`}>
      {({ open, close }) => (
        <>
          <Popover.Button
            onClick={() => void loadNotifications(false)}
            aria-label={t("notificationBellLabel")}
            className={`${
              open ? "" : "text-opacity-90"
            } group self-center w-10 h-10 sm:w-12 sm:h-12 hover:bg-gray-100 dark:hover:bg-neutral-800 rounded-full inline-flex items-center justify-center text-base font-medium hover:text-opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 relative`}
          >
            {unreadCount > 0 ? (
              <span
                aria-label={t("notificationUnreadCount", { count: unreadCount })}
                className="absolute right-0.5 top-0.5 min-w-[1.25rem] h-5 px-1 rounded-full bg-blue-600 text-[10px] leading-5 font-semibold text-white text-center"
              >
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            ) : null}
            <BellIcon className="h-6 w-6" aria-hidden="true" />
          </Popover.Button>

          <Transition
            as={Fragment}
            enter="transition ease-out duration-200"
            enterFrom="opacity-0 translate-y-1"
            enterTo="opacity-100 translate-y-0"
            leave="transition ease-in duration-150"
            leaveFrom="opacity-100 translate-y-0"
            leaveTo="opacity-0 translate-y-1"
          >
            <Popover.Panel className="absolute z-50 w-[min(20rem,calc(100vw-1.5rem))] sm:w-96 top-full mt-2 -right-11 sm:right-0">
              <div className="overflow-hidden rounded-2xl bg-white dark:bg-neutral-800 shadow-lg ring-1 ring-black ring-opacity-5">
                <div className="flex items-center justify-between gap-3 border-b border-neutral-200 dark:border-neutral-700 px-5 py-4">
                  <h3 className="text-lg font-semibold">
                    {t("notificationCenterTitle")}
                  </h3>
                  {unreadCount > 0 ? (
                    <button
                      type="button"
                      onClick={() => void markAllAsRead()}
                      disabled={isMarkingAll}
                      className="text-xs font-medium text-primary-6000 hover:text-primary-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {t("notificationMarkAllRead")}
                    </button>
                  ) : null}
                </div>

                <div className="max-h-[26rem] overflow-y-auto p-3">
                  {isLoading && notifications.length === 0 ? (
                    <p className="px-3 py-8 text-center text-sm text-neutral-500 dark:text-neutral-400">
                      {t("notificationLoading")}
                    </p>
                  ) : notifications.length === 0 ? (
                    <p className="px-3 py-8 text-center text-sm text-neutral-500 dark:text-neutral-400">
                      {t(error || "notificationEmpty")}
                    </p>
                  ) : (
                    <div className="space-y-1">
                      {error ? (
                        <p className="px-3 py-2 text-xs text-red-600 dark:text-red-400">
                          {t(error)}
                        </p>
                      ) : null}
                      {notifications.map((notification) => {
                        const reference = getNotificationReference(notification.link);
                        return (
                          <button
                            type="button"
                            key={notification.id}
                            onClick={() => void openNotification(notification, close)}
                            className="relative flex w-full gap-3 rounded-xl p-3 pr-7 text-left transition-colors hover:bg-neutral-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 dark:hover:bg-neutral-700"
                          >
                            <span className="mt-0.5 flex h-9 w-9 flex-none items-center justify-center rounded-full bg-blue-50 text-blue-600 dark:bg-blue-900/40 dark:text-blue-300">
                              <BellIcon className="h-5 w-5" aria-hidden="true" />
                            </span>
                            <span className="min-w-0 space-y-1">
                              <span className="block text-sm font-medium text-neutral-900 dark:text-neutral-100">
                                {t(notification.title, {
                                  defaultValue: notification.title,
                                  reference,
                                })}
                              </span>
                              <span className="block text-xs sm:text-sm text-neutral-500 dark:text-neutral-400">
                                {t(notification.message, {
                                  defaultValue: notification.message,
                                  reference,
                                })}
                              </span>
                              <span className="block text-xs text-neutral-400">
                                {dateFormatter.format(new Date(notification.created_at))}
                              </span>
                            </span>
                            {!notification.is_read ? (
                              <span className="absolute right-3 top-1/2 h-2 w-2 -translate-y-1/2 rounded-full bg-blue-500" />
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </Popover.Panel>
          </Transition>
        </>
      )}
    </Popover>
  );
};

export default NotifyDropdown;
