"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  EMPTY_PICKUP_SETTINGS,
  PICKUP_FLIGHT_MAX,
  PICKUP_NAME_MAX,
  PICKUP_STORAGE_KEY,
  findPickupFlight,
  parsePickupSettings,
  signNameFontVw,
} from "@/lib/pickup-sign";
import type { PickupSettings } from "@/lib/pickup-sign";
import type { Flight } from "@/lib/types";
import { StatusBadge, StatusDot, toneTextColor } from "./StatusBadge";

interface PickupSignProps {
  /** 今日抵港航班，來自現有 useFlights 數據（每 30 秒自動更新）。 */
  arrivals: Flight[];
  nowMinutes: number;
  updatedLabel: string;
}

type WakeLockSentinelLike = { release: () => Promise<void> };

/**
 * 接機牌大字模式：入接邊個＋邊班機，一㩒全屏大字舉起做接機牌，
 * 同時顯示該抵港航班嘅即時狀態、行李帶同接機大堂。
 * 設定存 localStorage（skyport-pickup-v1），refresh 保留，可一鍵清除。
 */
export function PickupSign({ arrivals, nowMinutes, updatedLabel }: PickupSignProps) {
  const [settings, setSettings] = useState<PickupSettings>(EMPTY_PICKUP_SETTINGS);
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      setSettings(parsePickupSettings(window.localStorage.getItem(PICKUP_STORAGE_KEY)));
    } catch {
      setSettings(EMPTY_PICKUP_SETTINGS);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(PICKUP_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Storage can be unavailable in private mode; settings simply stay in memory.
    }
  }, [settings, ready]);

  const name = settings.name.trim();
  const flightNo = settings.flightNo.trim();
  const flight = useMemo(
    () => findPickupFlight(arrivals, flightNo, nowMinutes),
    [arrivals, flightNo, nowMinutes],
  );
  const canOpen = name.length > 0 || flightNo.length > 0;

  const clear = useCallback(() => {
    setSettings(EMPTY_PICKUP_SETTINGS);
    try {
      window.localStorage.removeItem(PICKUP_STORAGE_KEY);
    } catch {
      // Nothing else to do; the form is already cleared.
    }
  }, []);

  const openSign = useCallback(() => {
    setOpen(true);
  }, []);

  const closeSign = useCallback(() => {
    setOpen(false);
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => undefined);
    }
  }, []);

  // 全屏＋唔好熄芒：舉牌期間盡量保持畫面長亮（唔支援嘅瀏覽器就照常顯示 overlay）。
  useEffect(() => {
    if (!open) return;
    const overlay = overlayRef.current;
    if (overlay && typeof overlay.requestFullscreen === "function") {
      try {
        void Promise.resolve(overlay.requestFullscreen()).catch(() => undefined);
      } catch {
        // Fullscreen is a bonus; the fixed overlay already fills the screen.
      }
    }

    let wakeLock: WakeLockSentinelLike | null = null;
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: "screen") => Promise<WakeLockSentinelLike> };
    };
    nav.wakeLock
      ?.request("screen")
      .then((sentinel) => {
        wakeLock = sentinel;
      })
      .catch(() => undefined);

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeSign();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
      void wakeLock?.release().catch(() => undefined);
    };
  }, [open, closeSign]);

  const flightOptions = useMemo(() => {
    const seen = new Set<string>();
    return arrivals.filter((item) => {
      if (seen.has(item.primaryNumber)) return false;
      seen.add(item.primaryNumber);
      return true;
    });
  }, [arrivals]);

  const headline = name || flightNo.toUpperCase();

  return (
    <section
      id="pickup"
      aria-label="接機牌大字模式"
      className="scroll-mt-24 rounded-[14px] border border-line bg-white p-4 shadow-card sm:p-5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="flex items-baseline gap-2">
          <span className="text-[15px] font-bold text-navy">接機牌大字模式</span>
          <span className="text-[7.5px] font-semibold uppercase tracking-[0.22em] text-muted">
            PICK-UP SIGN
          </span>
        </h2>
        <span className="text-[9.5px] text-muted">入好名同航班，一㩒全屏大字舉起就得</span>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="text-[11px] font-semibold text-navy">接邊個（姓名／稱呼）</span>
          <input
            type="text"
            value={settings.name}
            maxLength={PICKUP_NAME_MAX}
            onChange={(event) => setSettings((current) => ({ ...current, name: event.target.value }))}
            placeholder="例如：陳大文／婆婆"
            autoComplete="off"
            className="mt-1.5 w-full rounded-xl border border-line bg-paper px-3.5 py-3 text-[16px] font-semibold text-navy outline-none transition-colors placeholder:font-normal placeholder:text-muted/70 focus:border-amber focus:bg-white"
          />
        </label>
        <label className="block">
          <span className="text-[11px] font-semibold text-navy">邊班機（抵港航班編號，可留空）</span>
          <input
            type="text"
            value={settings.flightNo}
            maxLength={PICKUP_FLIGHT_MAX}
            onChange={(event) =>
              setSettings((current) => ({ ...current, flightNo: event.target.value }))
            }
            placeholder="例如：CX 888"
            autoComplete="off"
            autoCapitalize="characters"
            list="pickup-arrivals"
            className="mt-1.5 w-full rounded-xl border border-line bg-paper px-3.5 py-3 font-mono text-[16px] font-semibold uppercase tracking-wide text-navy outline-none transition-colors placeholder:font-sans placeholder:font-normal placeholder:normal-case placeholder:text-muted/70 focus:border-amber focus:bg-white"
          />
          <datalist id="pickup-arrivals">
            {flightOptions.map((item) => (
              <option
                key={item.id}
                value={item.primaryNumber}
                label={`${item.time} ${item.place.cityZh}抵港`}
              />
            ))}
          </datalist>
        </label>
      </div>

      {flightNo && flight && (
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-paper px-3.5 py-2.5 text-[11px] text-navy">
          <span className="font-mono text-[13px] font-bold tracking-wide">{flight.primaryNumber}</span>
          <span className="text-muted">
            {flight.place.cityZh} {flight.place.code} · 預定 {flight.time} 抵港
          </span>
          <span className="rounded bg-white px-1.5 py-[2px] font-medium text-navy/75">
            行李 {flight.baggage || "—"}
          </span>
          <span className="rounded bg-white px-1.5 py-[2px] font-medium text-navy/75">
            接機大堂 {flight.hall || "—"}
          </span>
          <span className="ml-auto inline-flex rounded-lg bg-navy px-2.5 py-1.5">
            <StatusBadge flight={flight} size="compact" />
          </span>
        </div>
      )}
      {flightNo && !flight && (
        <p className="mt-3 rounded-xl bg-[#FDF7EA] px-3.5 py-2.5 text-[11px] text-[#8A6114]">
          今日抵港航班暫時搵唔到「{flightNo.toUpperCase()}」，接機牌照樣舉得，只係未有即時狀態顯示。
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={openSign}
          disabled={!canOpen}
          className="min-h-[52px] flex-1 rounded-xl bg-navy px-5 py-3 text-[16px] font-bold tracking-wide text-white shadow-card transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-35 sm:flex-none sm:px-8"
        >
          舉起接機牌
        </button>
        <button
          type="button"
          onClick={clear}
          disabled={!name && !flightNo}
          className="min-h-[52px] rounded-xl border border-line bg-white px-5 py-3 text-[13px] font-semibold text-navy transition-colors hover:bg-paper disabled:cursor-not-allowed disabled:opacity-35"
        >
          清除
        </button>
        <span className="text-[9.5px] leading-relaxed text-muted">
          {canOpen
            ? "設定會存喺呢部裝置，refresh 後保留。"
            : "入咗姓名或者航班編號就可以舉牌。"}
        </span>
      </div>

      {open && (
        <div
          ref={overlayRef}
          role="dialog"
          aria-modal="true"
          aria-label={`接機牌：${headline}`}
          className="fixed inset-0 z-50 flex flex-col bg-navy text-white"
        >
          <div className="flex items-center justify-between gap-3 px-4 pt-[max(1rem,env(safe-area-inset-top))] sm:px-6">
            <span className="text-[10px] font-semibold uppercase tracking-[0.3em] text-white/50">
              歡迎來到香港 · Welcome to Hong Kong
            </span>
            <button
              type="button"
              onClick={closeSign}
              className="min-h-[48px] shrink-0 rounded-full border border-white/30 px-5 py-2.5 text-[14px] font-bold text-white transition-colors hover:bg-white/10"
            >
              收起
            </button>
          </div>

          <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-4 text-center">
            <p
              className="max-w-full break-words font-bold leading-[1.15] tracking-wide"
              style={{ fontSize: `min(${signNameFontVw(headline)}vw, 44vh)` }}
            >
              {headline}
            </p>
            {name && flightNo && (
              <p className="mt-4 font-mono text-[clamp(20px,6vw,44px)] font-semibold tracking-[0.18em] text-amber">
                {(flight?.primaryNumber ?? flightNo).toUpperCase()}
              </p>
            )}
            {flight ? (
              <>
                <p
                  className={`mt-3 flex items-center gap-2.5 text-[clamp(16px,4.5vw,30px)] font-bold ${toneTextColor(flight.tone)}`}
                >
                  <StatusDot tone={flight.tone} />
                  {flight.statusCode === "expected" && flight.expectedTime
                    ? `${flight.statusLabelZh} ${flight.expectedTime}`
                    : flight.statusLabelZh}
                  <span className="text-[0.55em] font-semibold uppercase tracking-[0.2em] text-white/40">
                    {flight.statusLabelEn}
                  </span>
                </p>
                <p className="mt-2 text-[clamp(13px,3.5vw,20px)] text-white/70">
                  {flight.place.cityZh}抵港 · 預定 {flight.time} · 行李帶 {flight.baggage || "—"} ·
                  接機大堂 {flight.hall || "—"}
                </p>
              </>
            ) : (
              flightNo && (
                <p className="mt-3 text-[clamp(13px,3.5vw,18px)] text-[#F7B84B]">
                  今日抵港航班暫時搵唔到呢班機，未有即時狀態
                </p>
              )
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-[10px] text-white/40 sm:px-6">
            <span>建議打橫部手機舉起 · 航班狀態每 30 秒自動更新</span>
            <span className="tnum">資料更新 {updatedLabel} HKT</span>
          </div>
        </div>
      )}
    </section>
  );
}
