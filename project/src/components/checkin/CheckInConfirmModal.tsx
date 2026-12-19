"use client";

import React, { Fragment } from "react";
import { Dialog, Transition } from "@headlessui/react";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  LogIn,
  LogOut,
  X,
} from "lucide-react";
import { useTranslation } from "react-i18next";

export type CheckInConfirmKind = "checkin" | "checkout" | "walkin";

interface SummaryRow {
  label: string;
  value: string;
  emphasis?: "normal" | "positive" | "warning" | "danger";
}

interface CheckInConfirmModalProps {
  isOpen: boolean;
  kind: CheckInConfirmKind | null;
  title: string;
  description: string;
  rows: SummaryRow[];
  confirmLabel: string;
  isSubmitting: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function CheckInConfirmModal({
  isOpen,
  kind,
  title,
  description,
  rows,
  confirmLabel,
  isSubmitting,
  onClose,
  onConfirm,
}: CheckInConfirmModalProps) {
  const { t } = useTranslation();

  const handleClose = () => {
    if (!isSubmitting) onClose();
  };

  const iconStyle =
    kind === "checkout"
      ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300"
      : kind === "walkin"
      ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300"
      : "bg-primary-100 text-primary-700 dark:bg-primary-900/30 dark:text-primary-300";

  const confirmBtnStyle =
    kind === "checkout"
      ? "bg-amber-600 hover:bg-amber-700"
      : kind === "walkin"
      ? "bg-green-600 hover:bg-green-700"
      : "bg-primary-6000 hover:bg-primary-700";

  return (
    <Transition appear show={isOpen && Boolean(kind)} as={Fragment}>
      <Dialog
        as="div"
        className="fixed inset-0 z-50 overflow-y-auto"
        onClose={handleClose}
      >
        <div className="min-h-screen px-4 text-center">
          <Transition.Child
            as={Fragment}
            enter="ease-out duration-200"
            enterFrom="opacity-0"
            enterTo="opacity-100"
            leave="ease-in duration-150"
            leaveFrom="opacity-100"
            leaveTo="opacity-0"
          >
            <Dialog.Overlay className="fixed inset-0 bg-black/50 backdrop-blur-sm" />
          </Transition.Child>

          <span
            className="inline-block h-screen align-middle"
            aria-hidden="true"
          >
            &#8203;
          </span>

          <Transition.Child
            as={Fragment}
            enter="ease-out duration-200"
            enterFrom="opacity-0 scale-95"
            enterTo="opacity-100 scale-100"
            leave="ease-in duration-150"
            leaveFrom="opacity-100 scale-100"
            leaveTo="opacity-0 scale-95"
          >
            <div className="inline-block w-full max-w-md p-6 my-8 overflow-hidden text-left align-middle transition-all transform bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 shadow-2xl rounded-3xl">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${iconStyle}`}
                  >
                    {kind === "checkout" ? (
                      <LogOut className="w-5 h-5" />
                    ) : kind === "walkin" ? (
                      <CheckCircle2 className="w-5 h-5" />
                    ) : (
                      <LogIn className="w-5 h-5" />
                    )}
                  </div>
                  <Dialog.Title
                    as="h3"
                    className="text-lg font-extrabold text-neutral-900 dark:text-white"
                  >
                    {title}
                  </Dialog.Title>
                </div>
                <button
                  type="button"
                  onClick={handleClose}
                  disabled={isSubmitting}
                  aria-label={t("adminPaymentsCancel")}
                  className="p-1.5 rounded-xl text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 dark:hover:text-neutral-200 dark:hover:bg-neutral-700 transition-colors disabled:opacity-50"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <p className="mt-3 text-sm text-neutral-600 dark:text-neutral-300">
                {description}
              </p>

              {rows.length > 0 && (
                <div className="mt-4 rounded-2xl bg-neutral-50 dark:bg-neutral-900/60 border border-neutral-200 dark:border-neutral-700 p-4 space-y-2 text-xs">
                  {rows.map((row) => (
                    <div
                      key={row.label}
                      className="flex items-center justify-between gap-3"
                    >
                      <span className="text-neutral-500 dark:text-neutral-400">
                        {row.label}
                      </span>
                      <span
                        className={`font-bold text-right break-words ${
                          row.emphasis === "positive"
                            ? "text-emerald-700 dark:text-emerald-400"
                            : row.emphasis === "warning"
                            ? "text-amber-700 dark:text-amber-400"
                            : row.emphasis === "danger"
                            ? "text-red-700 dark:text-red-400"
                            : "text-neutral-900 dark:text-white"
                        }`}
                      >
                        {row.value}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {rows.some((r) => r.emphasis === "warning") && (
                <div className="mt-3 rounded-2xl p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/50 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{t("checkinConfirmReviewNote")}</span>
                </div>
              )}

              <div className="mt-6 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
                <button
                  type="button"
                  onClick={handleClose}
                  disabled={isSubmitting}
                  className="px-4 py-2.5 text-sm font-semibold rounded-xl border border-neutral-300 dark:border-neutral-600 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-700 transition-colors disabled:opacity-50"
                >
                  {t("adminPaymentsCancel")}
                </button>
                <button
                  type="button"
                  onClick={onConfirm}
                  disabled={isSubmitting}
                  className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-bold text-white rounded-xl transition-colors shadow-sm disabled:opacity-60 disabled:cursor-not-allowed ${confirmBtnStyle}`}
                >
                  {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  {isSubmitting ? t("adminPaymentsSubmitting") : confirmLabel}
                </button>
              </div>
            </div>
          </Transition.Child>
        </div>
      </Dialog>
    </Transition>
  );
}
