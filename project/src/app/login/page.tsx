"use client";

import React, { useState, Suspense } from "react";
import googleSvg from "@/images/Google.svg";
import Input from "@/shared/Input";
import ButtonPrimary from "@/shared/ButtonPrimary";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import { supabaseBrowser } from "@/lib/supabase";
import { useAuth } from "@/lib/auth-context";
import { Route } from "@/routers/types";

const loginSocials = [
  {
    nameKey: "loginSocialGoogle",
    href: "#",
    icon: googleSvg,
  },
];

function getSafeLoginRedirectUrl(role: string, rawCallbackUrl: string): string {
  if (role === "ADMIN") return "/admin/dashboard";
  if (role === "RECEPTIONIST") return "/dashboard/receptionist";
  if (role === "HOUSEKEEPING") return "/housekeeping";
  if (role === "KITCHEN") return "/orders";

  if (typeof window !== "undefined") {
    try {
      const parsed = new URL(rawCallbackUrl, window.location.origin);
      if (parsed.origin === window.location.origin) {
        const path = `${parsed.pathname}${parsed.search}${parsed.hash}`;
        if (path === "/dashboard" || path === "/dashboard/") {
          return "/bookings";
        }
        if (!path.startsWith("/login") && !path.startsWith("/hsrm-login")) {
          return path;
        }
      }
    } catch {
      // Fallback below
    }
  }
  if (rawCallbackUrl === "/dashboard" || rawCallbackUrl === "/dashboard/") {
    return "/bookings";
  }
  return rawCallbackUrl.startsWith("/") &&
    !rawCallbackUrl.startsWith("/login") &&
    !rawCallbackUrl.startsWith("/hsrm-login")
    ? rawCallbackUrl
    : "/";
}

const LoginPageContent = () => {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, isLoading, login, clearUser } = useAuth();
  const isRedirectingRef = React.useRef(false);

  const callbackUrl = searchParams?.get("callbackUrl") || "/";

  // Redirect if already logged in and server auth cookie is valid (prevents redirect loop)
  React.useEffect(() => {
    if (isLoading || loading || googleLoading || isRedirectingRef.current || !user) return;
    let cancelled = false;

    const verifyAndRedirect = async () => {
      try {
        let cookieValid = false;
        const meRes = await fetch("/api/auth/me", {
          cache: "no-store",
          credentials: "same-origin",
        });
        if (meRes.ok) {
          cookieValid = true;
        } else {
          const {
            data: { session },
          } = await supabaseBrowser.auth.getSession();
          if (session) {
            const syncRes = await fetch("/api/auth/session", {
              method: "POST",
              credentials: "same-origin",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ session }),
            });
            cookieValid = syncRes.ok;
          }
        }

        if (!cancelled && cookieValid) {
          isRedirectingRef.current = true;
          const targetUrl = getSafeLoginRedirectUrl(user.role, callbackUrl);
          window.location.replace(targetUrl);
          return;
        }

        if (!cancelled && !cookieValid) {
          clearUser();
        }
      } catch (err) {
        if (!cancelled && !isRedirectingRef.current) {
          console.error("Verify existing session error:", err);
        }
      }
    };

    verifyAndRedirect();
    return () => {
      cancelled = true;
    };
  }, [user, isLoading, loading, googleLoading, callbackUrl, clearUser]);

  const handleGoogleLogin = async () => {
    setError("");
    setGoogleLoading(true);
    try {
      const redirectUrl = `${window.location.origin}/auth/callback${
        callbackUrl && callbackUrl !== "/" ? `?next=${encodeURIComponent(callbackUrl)}` : ""
      }`;
      const { error: signInError } = await supabaseBrowser.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: redirectUrl,
        },
      });
      if (signInError) {
        throw signInError;
      }
    } catch (err: any) {
      console.error("Google sign in error:", err);
      let errMsg = err.message || t("authGoogleFailed");
      if (errMsg.includes("Failed to fetch") || errMsg.includes("fetch failed")) {
        errMsg = t("authSupabaseConnectError");
      }
      setError(errMsg);
      setGoogleLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    const normalizedEmail = email.trim().toLowerCase();

    try {
      // 1. Try Supabase Auth first
      let sbData = null;
      let loginError = null;
      
      try {
        const { data, error } = await supabaseBrowser.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });
        sbData = data;
        loginError = error;
      } catch (sbException: any) {
        console.warn("Supabase auth threw exception, trying local fallback:", sbException);
        loginError = { message: sbException.message || "Failed to fetch" };
      }

      if (loginError) {
        // 2. If Supabase Auth fails, try local DB authentication API
        let res;
        try {
          res = await fetch("/api/auth/login", {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: normalizedEmail, password }),
          });
        } catch (fetchErr: any) {
          throw new Error("Failed to connect to authentication server. Your Supabase project might be paused or deleted. Please check your Supabase Dashboard or verify NEXT_PUBLIC_SUPABASE_URL in .env.local.");
        }

        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.error || loginError.message || t("loginErrorInvalid"));
        }

        // Confirm the auth cookie is persisted before navigating away.
        const verifyRes = await fetch("/api/auth/me", {
          cache: "no-store",
          credentials: "same-origin",
        });
        if (!verifyRes.ok) {
          const verifyErr = await verifyRes.json().catch(() => ({}));
          throw new Error(verifyErr?.error || t("loginErrorInvalid"));
        }

        // Clear any leftover Supabase session locally before redirecting.
        isRedirectingRef.current = true;
        login(data.user, "local");
        await supabaseBrowser.auth.signOut({ scope: "local" }).catch(() => {});
        const targetUrl = getSafeLoginRedirectUrl(data.user.role, callbackUrl);
        window.location.replace(targetUrl);
        return;
      }

      // Successful Supabase login - Sync session to cookie first to prevent race conditions on redirect
      let resolvedRole = sbData?.user?.user_metadata?.role || "CUSTOMER";
      const {
        data: { session },
      } = await supabaseBrowser.auth.getSession();
      if (!session) {
        throw new Error(t("loginErrorInvalid"));
      }

      const syncRes = await fetch("/api/auth/session", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session }),
      });

      const syncData = await syncRes.json().catch(() => ({}));
      if (!syncRes.ok) {
        throw new Error(syncData?.error || t("loginErrorInvalid"));
      }

      if (syncData?.user) {
        resolvedRole = syncData.user.role || resolvedRole;
        isRedirectingRef.current = true;
        login(syncData.user, "supabase");
      }

      // Confirm the server cookie is readable before navigating.
      const verifyRes = await fetch("/api/auth/me", {
        cache: "no-store",
        credentials: "same-origin",
      });
      if (!verifyRes.ok) {
        isRedirectingRef.current = false;
        const verifyErr = await verifyRes.json().catch(() => ({}));
        throw new Error(verifyErr?.error || t("loginErrorInvalid"));
      }

      isRedirectingRef.current = true;
      window.location.replace(getSafeLoginRedirectUrl(resolvedRole, callbackUrl));
    } catch (err: any) {
      isRedirectingRef.current = false;
      console.error("Login failed:", err);
      let errMsg = err.message || t("loginErrorInvalid");
      if (errMsg.includes("Failed to fetch") || errMsg.includes("fetch failed") || errMsg.includes("fetch")) {
        errMsg = t("authSupabaseFetchError");
      }
      setError(errMsg);
    } finally {
      if (!isRedirectingRef.current) {
        setLoading(false);
      }
    }
  };

  return (
    <div className={`nc-PageLogin`}>
      <div className="container mb-24 lg:mb-32">
        <h2 suppressHydrationWarning className="my-20 flex items-center text-3xl leading-[115%] md:text-5xl md:leading-[115%] font-semibold text-neutral-900 dark:text-neutral-100 justify-center">
          {t("Login")}
        </h2>
        <div className="max-w-md mx-auto space-y-6">
          <div className="grid gap-3">
            {loginSocials.map((item, index) => (
              <button
                key={index}
                type="button"
                onClick={handleGoogleLogin}
                disabled={loading || googleLoading}
                className="flex w-full items-center rounded-lg bg-primary-50 dark:bg-neutral-800 px-4 py-3 transform transition-transform sm:px-6 hover:translate-y-[-2px] disabled:opacity-70 disabled:cursor-not-allowed cursor-pointer"
              >
                <Image
                  className="flex-shrink-0"
                  src={item.icon}
                  alt={t(item.nameKey)}
                />
                <h3 suppressHydrationWarning className="flex-grow text-center text-sm font-medium text-neutral-700 dark:text-neutral-300 sm:text-sm">
                  {googleLoading ? t("authGoogleRedirecting") : t(item.nameKey)}
                </h3>
              </button>
            ))}
          </div>
          {/* OR */}
          <div className="relative text-center">
            <span suppressHydrationWarning className="relative z-10 inline-block px-4 font-medium text-sm bg-white dark:text-neutral-400 dark:bg-neutral-900">
              {t("loginOr")}
            </span>
            <div className="absolute left-0 w-full top-1/2 transform -translate-y-1/2 border border-neutral-100 dark:border-neutral-800"></div>
          </div>
          {/* FORM */}
          <form className="grid grid-cols-1 gap-6" onSubmit={handleSubmit}>
            {error && (
              <div className="p-3 bg-red-100 text-red-800 rounded-lg text-sm dark:bg-red-950/35 dark:text-red-300">
                {error}
              </div>
            )}
            <label className="block">
              <span suppressHydrationWarning className="text-neutral-800 dark:text-neutral-200">
                {t("loginEmailAddress")}
              </span>
              <Input
                type="email"
                placeholder={t("loginEmailPlaceholder")}
                className="mt-1"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </label>
            <label className="block">
              <span suppressHydrationWarning className="flex justify-between items-center text-neutral-800 dark:text-neutral-200">
                {t("loginPassword")}
                <Link href="/forgot-password" className="text-sm underline font-medium">
                  {t("loginForgotPassword")}
                </Link>
              </span>
              <Input
                type="password"
                className="mt-1"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </label>
            <ButtonPrimary type="submit" loading={loading} disabled={loading}>
              {t("loginContinue")}
            </ButtonPrimary>
          </form>

          {/* ==== */}
          <span suppressHydrationWarning className="block text-center text-neutral-700 dark:text-neutral-300">
            {t("loginNewUser")} {` `}
            <Link href="/signup" className="font-semibold underline">
              {t("loginCreateAccount")}
            </Link>
          </span>
        </div>
      </div>
    </div>
  );
};

export default function PageLogin() {
  const { t } = useTranslation();
  return (
    <Suspense
      fallback={
        <div className="container py-20 text-center">{t("authLoginLoading")}</div>
      }
    >
      <LoginPageContent />
    </Suspense>
  );
}
