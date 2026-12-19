"use client";

import React from "react";
import { useTranslation } from "react-i18next";
import { DEFAULT_LANGUAGE, isAppLanguage, toFormattingLocale } from "@/lib/locale";
import { INCIDENT_HISTORY_ACTIONS } from "@/contains/incident";
import { getIncidentStatusLabel } from "@/utils/incident-helper";

interface HistoryUser {
  id?: string;
  full_name?: string;
  role?: string;
}

interface HistoryRecord {
  id: string;
  action: string;
  old_status: string | null;
  new_status: string | null;
  note: string | null;
  created_at: string;
  changed_by?: HistoryUser | null;
  is_internal?: boolean;
}

export default function IncidentTimeline({
  history,
  showVisibility = false,
}: {
  history: HistoryRecord[];
  showVisibility?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const language = isAppLanguage(i18n.resolvedLanguage) ? i18n.resolvedLanguage : DEFAULT_LANGUAGE;
  const formattingLocale = toFormattingLocale(language);

  if (!history || history.length === 0) {
    return (
      <p className="text-sm text-neutral-500 dark:text-neutral-400">
        {t("adminIncidentsNoHistory")}
      </p>
    );
  }

  return (
    <div className="flow-root">
      <ul role="list" className="-mb-8">
        {history.map((event, eventIdx) => {
          const isCreated = event.action === INCIDENT_HISTORY_ACTIONS.CREATED;
          const isNoteOnly =
            event.action === INCIDENT_HISTORY_ACTIONS.NOTE_ADDED ||
            event.action === INCIDENT_HISTORY_ACTIONS.INTERNAL_NOTE ||
            event.action === INCIDENT_HISTORY_ACTIONS.PUBLIC_NOTE;
          const isPublic =
            event.action === INCIDENT_HISTORY_ACTIONS.PUBLIC_NOTE ||
            event.action === INCIDENT_HISTORY_ACTIONS.STATUS_CHANGE_PUBLIC;

          return (
            <li key={event.id}>
              <div className="relative pb-8">
                {eventIdx !== history.length - 1 ? (
                  <span
                    className="absolute left-4 top-4 -ml-px h-full w-0.5 bg-neutral-200 dark:bg-neutral-700"
                    aria-hidden="true"
                  />
                ) : null}

                <div className="relative flex space-x-3">
                  <div>
                    <span
                      className={`h-8 w-8 rounded-full flex items-center justify-center ring-8 ring-white dark:ring-neutral-900 ${
                        isCreated
                          ? "bg-blue-600"
                          : isNoteOnly
                          ? "bg-amber-500"
                          : "bg-indigo-600"
                      }`}
                    >
                      <span className="text-white text-xs font-bold">
                        {isCreated ? "+" : isNoteOnly ? "✎" : "✓"}
                      </span>
                    </span>
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col sm:flex-row sm:justify-between gap-2 pt-1">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm text-neutral-600 dark:text-neutral-300">
                          {isCreated ? (
                            <>
                              {t("incTimelineCreated")}{" "}
                              <span className="font-semibold text-neutral-900 dark:text-white">
                                {getIncidentStatusLabel(event.new_status || "", t)}
                              </span>
                            </>
                          ) : isNoteOnly ? (
                            <span className="font-medium text-neutral-900 dark:text-white">
                              {isPublic ? t("incTimelinePublicReply") : t("incTimelineInternalNote")}
                            </span>
                          ) : (
                            <>
                              {t("incTimelineStatusChange")}{" "}
                              <span className="font-medium text-neutral-700 dark:text-neutral-200">
                                {getIncidentStatusLabel(event.old_status || "", t)}
                              </span>{" "}
                              {t("incTimelineTo")}{" "}
                              <span className="font-semibold text-neutral-900 dark:text-white">
                                {getIncidentStatusLabel(event.new_status || "", t)}
                              </span>
                            </>
                          )}
                        </p>

                        {showVisibility && !isCreated && (
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              isPublic
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800"
                                : "bg-neutral-100 text-neutral-600 border-neutral-200 dark:bg-neutral-800 dark:text-neutral-300 dark:border-neutral-700"
                            }`}
                          >
                            {isPublic ? t("incTimelinePublicBadge") : t("incTimelineInternalBadge")}
                          </span>
                        )}
                      </div>

                      {event.changed_by?.full_name && (
                        <p className="text-xs text-neutral-500 dark:text-neutral-400">
                          {t("incTimelineActor")}{" "}
                          <span className="font-semibold text-neutral-700 dark:text-neutral-200">
                            {event.changed_by.full_name}
                          </span>
                          {event.changed_by.role ? ` (${event.changed_by.role})` : ""}
                        </p>
                      )}

                      {event.note && (
                        <p className="mt-2 text-sm text-neutral-700 dark:text-neutral-300 bg-neutral-50 dark:bg-neutral-800/80 p-3 rounded-xl border border-neutral-200 dark:border-neutral-700">
                          {event.note}
                        </p>
                      )}
                    </div>
                    <div className="whitespace-nowrap text-xs text-neutral-500 dark:text-neutral-400 sm:text-right">
                      <time dateTime={event.created_at}>
                        {new Date(event.created_at).toLocaleString(formattingLocale)}
                      </time>
                    </div>
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
