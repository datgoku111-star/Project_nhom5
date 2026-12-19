"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { HeartIcon, ChevronRightIcon } from "@heroicons/react/24/outline";
import Label from "@/components/Label";
import ButtonPrimary from "@/shared/ButtonPrimary";
import Input from "@/shared/Input";
import Select from "@/shared/Select";
import Textarea from "@/shared/Textarea";
import { useAuth } from "@/lib/auth-context";
import { supabaseBrowser } from "@/lib/supabase";
import { useTranslation } from "react-i18next";
import { Route } from "@/routers/types";

export interface AccountPageProps {}

interface AccountProfile {
  full_name: string;
  gender: string;
  username: string;
  email: string;
  date_of_birth: string;
  address: string;
  phone: string;
  about: string;
}

const EMPTY_PROFILE: AccountProfile = {
  full_name: "",
  gender: "",
  username: "",
  email: "",
  date_of_birth: "",
  address: "",
  phone: "",
  about: "",
};

const AccountPage = () => {
  const { t } = useTranslation();
  const { user, isLoading, updateUser: updateAuthUser } = useAuth();
  const [profile, setProfile] = useState<AccountProfile>(EMPTY_PROFILE);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    if (isLoading) return;

    let cancelled = false;
    const loadProfile = async () => {
      const { data } = await supabaseBrowser.auth.getUser();
      if (cancelled) return;

      const metadata = data.user?.user_metadata || {};
      setProfile({
        full_name: user?.full_name || metadata.full_name || "",
        gender: metadata.gender || "",
        username: metadata.username || "",
        email: user?.email || data.user?.email || "",
        date_of_birth: metadata.date_of_birth || "",
        address: metadata.address || "",
        phone: user?.phone || metadata.phone || "",
        about: metadata.about || "",
      });
    };

    void loadProfile();
    return () => {
      cancelled = true;
    };
  }, [isLoading, user]);

  const updateProfileField = (field: keyof AccountProfile, value: string) => {
    setProfile((current) => ({ ...current, [field]: value }));
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaveError("");
    setSaveSuccess(false);

    if (!user) {
      setSaveError(t("accountPageSessionExpired"));
      return;
    }

    const fullName = profile.full_name.trim();
    const phone = profile.phone.trim();
    if (!fullName) {
      setSaveError(t("accountPageNameRequired"));
      return;
    }

    setIsSaving(true);
    let coreProfileSaved = false;
    try {
      const { data: authData } = await supabaseBrowser.auth.getUser();

      const response = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ full_name: fullName, phone }),
      });
      if (!response.ok) {
        throw new Error("Could not update the account record");
      }
      coreProfileSaved = true;

      if (authData.user) {
        const { error: metadataError } = await supabaseBrowser.auth.updateUser({
          data: {
            ...authData.user.user_metadata,
            full_name: fullName,
            gender: profile.gender,
            username: profile.username.trim(),
            date_of_birth: profile.date_of_birth,
            address: profile.address.trim(),
            phone,
            about: profile.about.trim(),
          },
        });
        if (metadataError) {
          updateAuthUser({ full_name: fullName, phone });
          setSaveError(t("accountPagePartialSaveError"));
          return;
        }
      } else {
        const hasExtendedDetails = [
          profile.gender,
          profile.username,
          profile.date_of_birth,
          profile.address,
          profile.about,
        ].some((value) => value.trim());

        if (hasExtendedDetails) {
          updateAuthUser({ full_name: fullName, phone });
          setSaveError(t("accountPageExtendedFieldsRequireSupabase"));
          return;
        }
      }

      updateAuthUser({ full_name: fullName, phone });
      setSaveSuccess(true);
    } catch (error) {
      console.error("Account profile update failed:", error);
      setSaveError(
        t(coreProfileSaved ? "accountPagePartialSaveError" : "accountPageSaveError")
      );
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return <div className="py-10">{t("loading")}</div>;
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* HEADING */}
      <h2 className="text-2xl sm:text-3xl font-semibold">{t("accountPageTitle")}</h2>
      <div className="w-14 border-b border-neutral-200 dark:border-neutral-700"></div>
      {user?.role === "CUSTOMER" && (
        <Link
          href={"/account-savelists" as Route}
          className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 hover:border-primary-400 dark:hover:border-primary-500 transition-colors max-w-3xl"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <HeartIcon className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                {t("accountMenuWishlist")}
              </p>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate">
                {t("accountWishlistLinkDesc", {
                  defaultValue: "View your saved stays, experiences, and cars",
                })}
              </p>
            </div>
          </div>
          <ChevronRightIcon className="w-5 h-5 text-neutral-400 shrink-0" />
        </Link>
      )}
      <form onSubmit={handleSubmit} className="flex flex-col md:flex-row">
        <div className="flex-shrink-0 flex items-start">
          <div className="relative rounded-full overflow-hidden flex">
            <div
              className="w-32 h-32 rounded-full bg-neutral-200 dark:bg-neutral-700"
              aria-hidden="true"
            />
            <div className="absolute inset-0 bg-black bg-opacity-60 flex flex-col items-center justify-center text-neutral-50 cursor-pointer">
              <svg
                width="30"
                height="30"
                viewBox="0 0 30 30"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M17.5 5H7.5C6.83696 5 6.20107 5.26339 5.73223 5.73223C5.26339 6.20107 5 6.83696 5 7.5V20M5 20V22.5C5 23.163 5.26339 23.7989 5.73223 24.2678C6.20107 24.7366 6.83696 25 7.5 25H22.5C23.163 25 23.7989 24.7366 24.2678 24.2678C24.7366 23.7989 25 23.163 25 22.5V17.5M5 20L10.7325 14.2675C11.2013 13.7988 11.8371 13.5355 12.5 13.5355C13.1629 13.5355 13.7987 13.7988 14.2675 14.2675L17.5 17.5M25 12.5V17.5M25 17.5L23.0175 15.5175C22.5487 15.0488 21.9129 14.7855 21.25 14.7855C20.5871 14.7855 19.9513 15.0488 19.4825 15.5175L17.5 17.5M17.5 17.5L20 20M22.5 5H27.5M25 2.5V7.5M17.5 10H17.5125"
                  stroke="currentColor"
                  strokeWidth={1.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>

              <span className="mt-1 text-xs">{t("accountPageChangeImage")}</span>
            </div>
            <input
              type="file"
              className="absolute inset-0 opacity-0 cursor-pointer"
            />
          </div>
        </div>
        <div className="flex-grow mt-10 md:mt-0 md:pl-16 max-w-3xl space-y-6">
          {saveError && (
            <div role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
              {saveError}
            </div>
          )}
          {saveSuccess && (
            <div role="status" className="rounded-lg bg-green-50 px-4 py-3 text-sm text-green-700">
              {t("accountPageSaveSuccess")}
            </div>
          )}
          <div>
            <Label>{t("accountPageName")}</Label>
            <Input
              className="mt-1.5"
              value={profile.full_name}
              maxLength={255}
              required
              onChange={(event) => updateProfileField("full_name", event.target.value)}
            />
          </div>
          {/* ---- */}
          <div>
            <Label>{t("accountPageGender")}</Label>
            <Select
              className="mt-1.5"
              value={profile.gender}
              onChange={(event) => updateProfileField("gender", event.target.value)}
            >
              <option value=""></option>
              <option value="Male">{t("accountPageGenderMale")}</option>
              <option value="Female">{t("accountPageGenderFemale")}</option>
              <option value="Other">{t("accountPageGenderOther")}</option>
            </Select>
          </div>
          {/* ---- */}
          <div>
            <Label>{t("accountPageUsername")}</Label>
            <Input
              className="mt-1.5"
              value={profile.username}
              onChange={(event) => updateProfileField("username", event.target.value)}
            />
          </div>
          {/* ---- */}
          <div>
            <Label>{t("accountPageEmail")}</Label>
            <Input className="mt-1.5" value={profile.email} readOnly />
          </div>
          {/* ---- */}
          <div className="max-w-lg">
            <Label>{t("accountPageDateOfBirth")}</Label>
            <Input
              className="mt-1.5"
              type="date"
              value={profile.date_of_birth}
              onChange={(event) => updateProfileField("date_of_birth", event.target.value)}
            />
          </div>
          {/* ---- */}
          <div>
            <Label>{t("accountPageAddress")}</Label>
            <Input
              className="mt-1.5"
              value={profile.address}
              onChange={(event) => updateProfileField("address", event.target.value)}
            />
          </div>
          {/* ---- */}
          <div>
            <Label>{t("accountPagePhone")}</Label>
            <Input
              className="mt-1.5"
              type="tel"
              maxLength={20}
              value={profile.phone}
              onChange={(event) => updateProfileField("phone", event.target.value)}
            />
          </div>
          {/* ---- */}
          <div>
            <Label>{t("accountPageAbout")}</Label>
            <Textarea
              className="mt-1.5"
              value={profile.about}
              onChange={(event) => updateProfileField("about", event.target.value)}
            />
          </div>
          <div className="pt-2">
            <ButtonPrimary type="submit" loading={isSaving} disabled={isSaving}>
              {t("accountPageUpdate")}
            </ButtonPrimary>
          </div>
        </div>
      </form>
    </div>
  );
};

export default AccountPage;
