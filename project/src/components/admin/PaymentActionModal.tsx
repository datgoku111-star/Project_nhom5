"use client";

import React, { Fragment } from "react";
import { Dialog, Transition } from "@headlessui/react";
import { AlertTriangle, CheckCircle2, Loader2, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { PaymentAction } from "@/lib/admin-payments";

interface PaymentActionModalProps {
  isOpen: boolean;
  action: PaymentAction | null;
  guestName: string;
  amountLabel?: string;
  referenceLabel?: string;
  isService?: boolean;
  isSubmitting: boolean;
  errorMessage?: string | null;
  onClose: () => void;
  onConfirm: () => void;
}

export function PaymentActionModal({
  isOpen,
  action,
  guestName,
  amountLabel,
  referenceLabel,
  isService = false,
  isSubmitting,
  errorMessage,
  onClose,
  onConfirm,
}: PaymentActionModalProps) {
  const { t } = useTranslation();
  const isApprove = action === "approve";

  const handleClose = () => {
    if (!isSubmitting) {
      onClose();
    }
  };

  return (
    <Transition appear show={isOpen && Boolean(action)} as={Fragment}>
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
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                      isApprove
                        ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300"
                        : "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300"
                    }`}
                  >
                    {isApprove ? (
                      <CheckCircle2 className="w-6 h-6" />
                    ) : (
                      <AlertTriangle className="w-6 h-6" />
                    )}
                  </div>
                  <Dialog.Title
                    as="h3"
                    className="text-lg font-extrabold text-neutral-900 dark:text-white"
                  >
                    {isApprove
                      ? t("adminPaymentsModalApproveHeading")
                      : t("adminPaymentsModalRejectHeading")}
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

              <div className="mt-4 space-y-3 text-sm text-neutral-600 dark:text-neutral-300">
                <p>
                  {isApprove
                    ? t("adminPaymentsConfirmApprove", { name: guestName })
                    : t("adminPaymentsConfirmReject", { name: guestName })}
                </p>

                {(amountLabel || referenceLabel) && (
                  <div className="rounded-2xl bg-neutral-50 dark:bg-neutral-900/60 border border-neutral-200 dark:border-neutral-700 p-3.5 space-y-1.5 text-xs">
                    {amountLabel && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-neutral-500 dark:text-neutral-400">
                          {t("adminPaymentsDetailTransferAmount")}
                        </span>
                        <span className="font-bold text-neutral-900 dark:text-white">
                          {amountLabel}
                        </span>
                      </div>
                    )}
                    {referenceLabel && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-neutral-500 dark:text-neutral-400 shrink-0">
                          {t("adminPaymentsDetailTransactionRef")}
                        </span>
                        <span className="font-mono font-semibold text-neutral-800 dark:text-neutral-200 break-all text-right">
                          {referenceLabel}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                <div
                  className={`rounded-2xl p-3 text-xs font-medium ${
                    isApprove
                      ? "bg-green-50 text-green-800 border border-green-200 dark:bg-green-900/20 dark:text-green-300 dark:border-green-800/50"
                      : "bg-red-50 text-red-800 border border-red-200 dark:bg-red-900/20 dark:text-red-300 dark:border-red-800/50"
                  }`}
                >
                  {isApprove
                    ? isService
                      ? t("adminPaymentsModalApproveServiceHint")
                      : t("adminPaymentsModalApproveRoomHint")
                    : isService
                    ? t("adminPaymentsModalRejectServiceHint")
                    : t("adminPaymentsModalRejectRoomHint")}
                </div>

                {errorMessage && (
                  <div
                    role="alert"
                    className="rounded-2xl p-3 text-xs font-semibold bg-red-50 text-red-700 border border-red-200 dark:bg-red-900/30 dark:text-red-300 dark:border-red-800"
                  >
                    {errorMessage}
                  </div>
                )}
              </div>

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
                  className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-bold text-white rounded-xl transition-colors shadow-sm disabled:opacity-60 disabled:cursor-not-allowed ${
                    isApprove
                      ? "bg-green-600 hover:bg-green-700"
                      : "bg-red-600 hover:bg-red-700"
                  }`}
                >
                  {isSubmitting && (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  )}
                  {isSubmitting
                    ? t("adminPaymentsSubmitting")
                    : isApprove
                    ? t("adminPaymentsApprove")
                    : t("adminPaymentsReject")}
                </button>
              </div>
            </div>
          </Transition.Child>
        </div>
      </Dialog>
    </Transition>
  );
}
