import { redirect } from "next/navigation";

interface HSRMLoginRedirectProps {
  searchParams?: {
    callbackUrl?: string | string[];
  };
}

/**
 * Legacy login route kept for backwards compatibility; redirects to the unified /login page.
 */
export default function HSRMLoginPage({ searchParams }: HSRMLoginRedirectProps) {
  const rawCallback = searchParams?.callbackUrl;
  const callbackUrl = Array.isArray(rawCallback) ? rawCallback[0] : rawCallback;

  if (callbackUrl && callbackUrl.trim()) {
    redirect(`/login?callbackUrl=${encodeURIComponent(callbackUrl.trim())}`);
  }

  redirect("/login");
}
