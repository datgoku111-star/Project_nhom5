"use client";

import React, {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Tab } from "@headlessui/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import CarCard from "@/components/CarCard";
import ExperiencesCard from "@/components/ExperiencesCard";
import StayCard from "@/components/StayCard";
import placeholderLargeImg from "@/images/placeholder-large.png";
import { useAuth } from "@/lib/auth-context";
import { useWishlist } from "@/lib/wishlist-context";
import {
  categorizeSavelistItems,
  getTabErrorState,
  mapCarDetailToCardData,
  mapExperienceDetailToCardData,
  mapStayDetailToCardData,
  synchronizeSavelistItems,
} from "@/lib/wishlist-savelists-mapper";
import { Route } from "@/routers/types";
import ButtonPrimary from "@/shared/ButtonPrimary";
import ButtonSecondary from "@/shared/ButtonSecondary";
import {
  WishlistCarDetail,
  WishlistExperienceDetail,
  WishlistItemType,
  WishlistItemWithDetails,
  WishlistListResponse,
  WishlistStayDetail,
} from "@/types/wishlist";

const LOGIN_CALLBACK_URL = "/login?callbackUrl=%2Faccount-savelists";

const AccountSavelists = () => {
  const { t } = useTranslation();
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();
  const {
    items: contextItems,
    isLoading: contextLoading,
    error: contextError,
    isPending,
    removeWishlistById,
  } = useWishlist();

  const [hydratedItems, setHydratedItems] = useState<WishlistItemWithDetails[]>(
    []
  );
  const [detailsError, setDetailsError] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [baselineContextIds, setBaselineContextIds] =
    useState<Set<string> | null>(null);

  const fetchRequestIdRef = useRef<number>(0);
  const activeUserIdRef = useRef<string | null>(null);

  const loadSavelists = useCallback(
    async (userId: string, signal?: AbortSignal) => {
      const requestId = ++fetchRequestIdRef.current;
      const isStale = () =>
        fetchRequestIdRef.current !== requestId ||
        activeUserIdRef.current !== userId ||
        Boolean(signal?.aborted);

      setIsLoading(true);
      setFetchError(null);

      try {
        const res = await fetch("/api/wishlists?includeDetails=true", {
          method: "GET",
          credentials: "same-origin",
          signal,
        });

        if (isStale()) {
          return;
        }

        if (res.status === 401) {
          router.push(LOGIN_CALLBACK_URL as Route);
          return;
        }

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          if (isStale()) return;
          setFetchError(
            errData?.error ||
              t("savelistsErrorDesc", {
                defaultValue:
                  "An error occurred while fetching your wishlist. Please try again.",
              })
          );
          return;
        }

        const data: WishlistListResponse = await res.json();
        if (isStale()) {
          return;
        }

        setHydratedItems(Array.isArray(data.items) ? data.items : []);
        setDetailsError(Boolean(data.detailsError));
        setBaselineContextIds(null);
      } catch (err: any) {
        if (err?.name === "AbortError" || isStale()) {
          return;
        }
        setFetchError(
          t("savelistsErrorDesc", {
            defaultValue:
              "An error occurred while fetching your wishlist. Please try again.",
          })
        );
      } finally {
        if (!isStale()) {
          setIsLoading(false);
        }
      }
    },
    [router, t]
  );

  useEffect(() => {
    if (authLoading) {
      return;
    }

    if (!user?.id) {
      activeUserIdRef.current = null;
      fetchRequestIdRef.current += 1;
      setHydratedItems([]);
      setDetailsError(false);
      setFetchError(null);
      setBaselineContextIds(null);
      setIsLoading(false);
      router.push(LOGIN_CALLBACK_URL as Route);
      return;
    }

    if (user.role !== "CUSTOMER") {
      activeUserIdRef.current = null;
      fetchRequestIdRef.current += 1;
      setHydratedItems([]);
      setDetailsError(false);
      setFetchError(null);
      setBaselineContextIds(null);
      setIsLoading(false);
      router.replace("/account" as Route);
      return;
    }

    const userId = user.id;
    activeUserIdRef.current = userId;
    setHydratedItems([]);
    setDetailsError(false);
    setFetchError(null);
    setBaselineContextIds(null);

    const controller = new AbortController();
    loadSavelists(userId, controller.signal);

    return () => {
      fetchRequestIdRef.current += 1;
      controller.abort();
    };
  }, [authLoading, user?.id, user?.role, loadSavelists, router]);

  // Capture baseline context IDs only after WishlistContext has finished loading cleanly
  useEffect(() => {
    if (
      authLoading ||
      !user?.id ||
      contextLoading ||
      contextError !== null ||
      isLoading ||
      fetchError !== null ||
      baselineContextIds !== null
    ) {
      return;
    }
    setBaselineContextIds(new Set(contextItems.map((item) => item.id)));
  }, [
    authLoading,
    user?.id,
    contextLoading,
    contextError,
    isLoading,
    fetchError,
    baselineContextIds,
    contextItems,
  ]);

  const contextReady =
    !authLoading &&
    Boolean(user?.id) &&
    !contextLoading &&
    contextError === null;

  const visibleItems = useMemo(
    () =>
      synchronizeSavelistItems({
        hydratedItems,
        contextItems,
        contextReady,
        baselineContextIds,
      }),
    [hydratedItems, contextItems, contextReady, baselineContextIds]
  );

  const categorized = useMemo(
    () => categorizeSavelistItems(visibleItems),
    [visibleItems]
  );

  const handleRetry = () => {
    if (user?.id) {
      activeUserIdRef.current = user.id;
      loadSavelists(user.id);
    }
  };

  const handleRemoveItem = async (item: WishlistItemWithDetails) => {
    if (isPending(item.item_type, item.item_id)) {
      return;
    }
    const result = await removeWishlistById(item.id);
    if (result.unauthorized) {
      router.push(LOGIN_CALLBACK_URL as Route);
      return;
    }
    if (result.ok) {
      setHydratedItems((prev) => prev.filter((entry) => entry.id !== item.id));
    }
  };

  const tabs: Array<{
    type: WishlistItemType;
    label: string;
    items: WishlistItemWithDetails[];
    emptyText: string;
    exploreLabel: string;
    exploreHref: Route;
  }> = [
    {
      type: "stay",
      label: t("savelistsTabStay", { defaultValue: "Stays" }),
      items: categorized.stay,
      emptyText: t("savelistsEmptyStay", {
        defaultValue: "No saved stays yet.",
      }),
      exploreLabel: t("savelistsExploreStays", {
        defaultValue: "Explore stays",
      }),
      exploreHref: "/listing-stay-map" as Route,
    },
    {
      type: "experience",
      label: t("savelistsTabExperience", { defaultValue: "Experiences" }),
      items: categorized.experience,
      emptyText: t("savelistsEmptyExperience", {
        defaultValue: "No saved experiences yet.",
      }),
      exploreLabel: t("savelistsExploreExperiences", {
        defaultValue: "Explore experiences",
      }),
      exploreHref: "/listing-experiences" as Route,
    },
    {
      type: "car",
      label: t("savelistsTabCar", { defaultValue: "Cars" }),
      items: categorized.car,
      emptyText: t("savelistsEmptyCar", {
        defaultValue: "No saved cars yet.",
      }),
      exploreLabel: t("savelistsExploreCars", {
        defaultValue: "Explore cars",
      }),
      exploreHref: "/listing-car" as Route,
    },
  ];

  const renderRemoveAction = (item: WishlistItemWithDetails) => {
    const removing = isPending(item.item_type, item.item_id);
    return (
      <div className="mt-2 flex justify-end">
        <button
          type="button"
          disabled={removing}
          onClick={() => handleRemoveItem(item)}
          className={`text-xs font-medium px-3 py-1.5 rounded-full border transition-colors ${
            removing
              ? "opacity-60 cursor-wait border-neutral-200 dark:border-neutral-700 text-neutral-400"
              : "border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 hover:bg-red-50 hover:text-red-600 hover:border-red-200 dark:hover:bg-red-900/30 dark:hover:text-red-300"
          }`}
        >
          {removing
            ? t("savelistsRemovingButton", { defaultValue: "Removing..." })
            : t("savelistsRemoveButton", { defaultValue: "Remove" })}
        </button>
      </div>
    );
  };

  const renderUnavailableCard = (item: WishlistItemWithDetails) => {
    const removing = isPending(item.item_type, item.item_id);
    return (
      <div
        key={item.id}
        className="flex flex-col justify-between rounded-2xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 p-5 space-y-4"
      >
        <div className="space-y-2">
          <span className="inline-block px-2.5 py-1 text-xs font-semibold uppercase rounded-full bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300">
            {item.item_type}
          </span>
          <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
            {t("savelistsUnavailableItemTitle", {
              defaultValue: "Item no longer available",
            })}
          </h3>
          <p className="text-sm text-neutral-500 dark:text-neutral-400">
            {t("savelistsUnavailableItemDesc", {
              defaultValue:
                "This saved item was removed or is no longer available in the catalog.",
            })}
          </p>
        </div>
        <ButtonSecondary
          type="button"
          disabled={removing}
          onClick={() => handleRemoveItem(item)}
          className="w-full justify-center !py-2.5 text-sm"
        >
          {removing
            ? t("savelistsRemovingButton", { defaultValue: "Removing..." })
            : t("savelistsRemoveButton", { defaultValue: "Remove" })}
        </ButtonSecondary>
      </div>
    );
  };

  const renderTabItem = (item: WishlistItemWithDetails) => {
    if (item.detailStatus === "error") {
      return null;
    }

    if (item.detailStatus === "not_found" || !item.details) {
      return renderUnavailableCard(item);
    }

    if (item.item_type === "stay") {
      const cardData = mapStayDetailToCardData(
        item.details as WishlistStayDetail,
        placeholderLargeImg,
        t("savelistsCategoryStay", { defaultValue: "Stay" })
      );
      return (
        <div key={item.id} className="flex flex-col">
          <StayCard data={cardData} />
          {renderRemoveAction(item)}
        </div>
      );
    }

    if (item.item_type === "experience") {
      const cardData = mapExperienceDetailToCardData(
        item.details as WishlistExperienceDetail,
        placeholderLargeImg,
        t("savelistsCategoryExperience", { defaultValue: "Experience" })
      );
      return (
        <div key={item.id} className="flex flex-col">
          <ExperiencesCard data={cardData} />
          {renderRemoveAction(item)}
        </div>
      );
    }

    const cardData = mapCarDetailToCardData(
      item.details as WishlistCarDetail,
      placeholderLargeImg
    );
    return (
      <div key={item.id} className="flex flex-col">
        <CarCard data={cardData} />
        {renderRemoveAction(item)}
      </div>
    );
  };

  const renderLoadingState = () => (
    <div className="space-y-6" role="status" aria-live="polite">
      <p className="text-sm text-neutral-500 dark:text-neutral-400">
        {t("savelistsLoading", { defaultValue: "Loading your saved items..." })}
      </p>
      <div className="grid grid-cols-1 gap-6 md:gap-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="h-72 rounded-2xl bg-neutral-200 dark:bg-neutral-800 animate-pulse"
          />
        ))}
      </div>
    </div>
  );

  const renderErrorState = (title: string, desc: string) => (
    <div
      role="alert"
      className="rounded-2xl border border-red-200 dark:border-red-800 bg-red-50/70 dark:bg-red-900/20 p-6 sm:p-8 text-center space-y-4"
    >
      <h3 className="text-lg font-semibold text-red-800 dark:text-red-200">
        {title}
      </h3>
      <p className="text-sm text-red-700 dark:text-red-300 max-w-md mx-auto">
        {desc}
      </p>
      <div>
        <ButtonPrimary type="button" onClick={handleRetry}>
          {t("savelistsRetry", { defaultValue: "Try again" })}
        </ButtonPrimary>
      </div>
    </div>
  );

  const renderContent = () => {
    if (authLoading || isLoading) {
      return renderLoadingState();
    }

    if (fetchError) {
      return renderErrorState(
        t("savelistsErrorTitle", {
          defaultValue: "Could not load your save lists",
        }),
        fetchError
      );
    }

    if (visibleItems.length === 0 && !detailsError) {
      return (
        <div className="rounded-2xl border border-dashed border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900/60 p-8 sm:p-12 text-center space-y-4">
          <h3 className="text-xl font-semibold text-neutral-900 dark:text-neutral-100">
            {t("savelistsEmptyAllTitle", {
              defaultValue: "Your save list is empty",
            })}
          </h3>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 max-w-md mx-auto">
            {t("savelistsEmptyAllDesc", {
              defaultValue:
                "Tap the heart icon on any stay, experience, or car to save it here for later.",
            })}
          </p>
          <div className="pt-2 flex flex-wrap justify-center gap-3">
            <Link href={"/listing-stay-map" as Route}>
              <ButtonPrimary type="button">
                {t("savelistsExploreStays", { defaultValue: "Explore stays" })}
              </ButtonPrimary>
            </Link>
            <Link href={"/listing-experiences" as Route}>
              <ButtonSecondary type="button">
                {t("savelistsExploreExperiences", {
                  defaultValue: "Explore experiences",
                })}
              </ButtonSecondary>
            </Link>
            <Link href={"/listing-car" as Route}>
              <ButtonSecondary type="button">
                {t("savelistsExploreCars", { defaultValue: "Explore cars" })}
              </ButtonSecondary>
            </Link>
          </div>
        </div>
      );
    }

    return (
      <Tab.Group>
        <Tab.List className="flex flex-wrap sm:flex-nowrap items-center gap-2">
          {tabs.map((tab) => (
            <Tab key={tab.type} as={Fragment}>
              {({ selected }) => (
                <button
                  type="button"
                  className={`flex-shrink-0 inline-flex items-center justify-center whitespace-nowrap !leading-none font-medium px-3 py-2 text-[13px] sm:text-base sm:px-5 sm:py-2.5 rounded-full focus:outline-none transition-colors ${
                    selected
                      ? "bg-secondary-900 text-secondary-50"
                      : "text-neutral-600 dark:text-neutral-300 bg-neutral-100/80 dark:bg-neutral-800/80 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-200/70 dark:hover:bg-neutral-700"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`ml-1.5 inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 text-[11px] sm:text-xs font-semibold tabular-nums rounded-full ${
                      selected
                        ? "bg-white/20 text-secondary-50"
                        : "bg-white dark:bg-neutral-700 text-neutral-700 dark:text-neutral-200"
                    }`}
                  >
                    {tab.items.length}
                  </span>
                </button>
              )}
            </Tab>
          ))}
        </Tab.List>

        <Tab.Panels>
          {tabs.map((tab) => {
            const tabError = getTabErrorState(tab.items, detailsError);
            const renderableItems = tab.items.filter(
              (item) => item.detailStatus !== "error"
            );

            return (
              <Tab.Panel key={tab.type} className="mt-8 space-y-6">
                {tabError.hasError &&
                  renderErrorState(
                    t("savelistsErrorTitle", {
                      defaultValue: "Could not load your save lists",
                    }),
                    t("savelistsDetailsPartialError", {
                      defaultValue:
                        "Some item details could not be loaded due to a database error. Please retry.",
                    })
                  )}

                {!tabError.allErrored && renderableItems.length === 0 && !tabError.hasError ? (
                  <div className="rounded-2xl border border-dashed border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900/60 p-8 text-center space-y-4">
                    <p className="text-neutral-600 dark:text-neutral-300">
                      {tab.emptyText}
                    </p>
                    <div>
                      <Link href={tab.exploreHref}>
                        <ButtonSecondary type="button">
                          {tab.exploreLabel}
                        </ButtonSecondary>
                      </Link>
                    </div>
                  </div>
                ) : (
                  renderableItems.length > 0 && (
                    <div className="grid grid-cols-1 gap-6 md:gap-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                      {renderableItems.map((item) => renderTabItem(item))}
                    </div>
                  )
                )}
              </Tab.Panel>
            );
          })}
        </Tab.Panels>
      </Tab.Group>
    );
  };

  if (!authLoading && user && user.role !== "CUSTOMER") {
    return null;
  }

  return (
    <div className="space-y-5 sm:space-y-8">
      <div>
        <h2 className="text-2xl sm:text-3xl font-semibold">
          {t("savelistsTitle", { defaultValue: "Save lists" })}
        </h2>
        <p className="mt-1.5 text-sm text-neutral-500 dark:text-neutral-400">
          {t("savelistsSubtitle", {
            defaultValue:
              "Manage your saved stays, experiences, and car rentals.",
          })}
        </p>
      </div>
      <div className="w-14 border-b border-neutral-200 dark:border-neutral-700" />
      {renderContent()}
    </div>
  );
};

export default AccountSavelists;
