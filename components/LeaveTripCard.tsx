"use client";

import { useEffect, useMemo, useState } from "react";

import { formatDateZh, hktDate } from "@/lib/hkt";
import {
  LEAVE_TRIP_REMINDERS,
  LEAVE_TRIP_STORAGE_KEY,
  isValidDateString,
  leaveTripStatus,
  parseLeaveTripSettings,
} from "@/lib/leave-trip";

/**
 * 連休出發日提示卡：揀出發日 → 顯示距離幾多日同一般機場提醒。
 * 設定只存 localStorage（skyport-leave-trip-v1），唔儲證件／訂位資料。
 * 唔影響接機牌大字模式同其他功能。
 */
export function LeaveTripCard() {
  const [departureDate, setDepartureDate] = useState("");
  const [input, setInput] = useState("");
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const settings = parseLeaveTripSettings(
        window.localStorage.getItem(LEAVE_TRIP_STORAGE_KEY),
      );
      setDepartureDate(settings.departureDate);
      setInput(settings.departureDate);
    } catch {
      // localStorage 唔可用時照常顯示，未設定狀態。
    }
    setLoaded(true);
  }, []);

  const today = hktDate();
  const status = useMemo(
    () => leaveTripStatus(departureDate, today),
    [departureDate, today],
  );

  function persist(date: string) {
    setDepartureDate(date);
    try {
      window.localStorage.setItem(
        LEAVE_TRIP_STORAGE_KEY,
        JSON.stringify({ departureDate: date }),
      );
    } catch {
      // 儲存失敗唔影響今次顯示。
    }
  }

  function save() {
    if (!input) {
      setError("請先揀出發日期。");
      return;
    }
    if (!isValidDateString(input)) {
      setError("日期唔正確，請重新揀一個出發日。");
      return;
    }
    setError("");
    persist(input);
  }

  function clear() {
    setInput("");
    setError("");
    persist("");
  }

  return (
    <section className="rounded-[14px] border border-line bg-white px-4 py-4 shadow-card sm:px-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <div className="text-[8.5px] font-semibold uppercase tracking-[0.26em] text-muted">
            Long Weekend Departure
          </div>
          <h2 className="mt-1 text-[18px] font-bold tracking-tight text-navy">
            🧳 連休出發日提示卡
          </h2>
          <p className="mt-1 text-[11px] text-muted">
            橋假連休出發前，睇住倒數同一般提醒。日期只留喺呢部裝置，唔儲證件或訂位資料。
          </p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label className="text-[12px] font-semibold text-navy" htmlFor="leave-trip-date">
          連休出發日
        </label>
        <input
          id="leave-trip-date"
          type="date"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          className="min-h-[48px] rounded-xl border border-line px-3 py-2 text-[15px] text-navy"
        />
        <button
          type="button"
          onClick={save}
          className="min-h-[48px] rounded-full bg-navy px-5 py-2 text-[14px] font-semibold text-white transition-opacity hover:opacity-90"
        >
          儲存出發日
        </button>
        {departureDate && (
          <button
            type="button"
            onClick={clear}
            className="min-h-[48px] rounded-full border border-line px-4 py-2 text-[14px] font-medium text-navy transition-colors hover:bg-[#F7F8FA]"
          >
            清除
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-2 text-[13px] font-semibold text-[#C2410C]">
          {error}
        </p>
      )}

      {loaded && status.kind === "unset" && !error && (
        <p className="mt-3 text-[13px] text-muted">
          未設定出發日。揀好連休第一日，呢度會幫你倒數。
        </p>
      )}

      {loaded && status.kind === "invalid" && (
        <p role="alert" className="mt-3 text-[13px] font-semibold text-[#C2410C]">
          {status.message}
        </p>
      )}

      {loaded && status.kind === "past" && (
        <p className="mt-3 text-[14px] text-navy">
          出發日 {formatDateZh(departureDate)} 已過咗 {status.daysAgo} 日。
          可以改揀下一個連休出發日，或者清除設定。
        </p>
      )}

      {loaded && (status.kind === "today" || status.kind === "upcoming") && (
        <div className="mt-3 rounded-xl bg-[#F7F8FA] px-4 py-3">
          <p className="text-[16px] font-bold text-navy">
            {status.kind === "today"
              ? `今日 ${formatDateZh(departureDate)} 就出發，祝旅途愉快！✈️`
              : `出發日 ${formatDateZh(departureDate)}，距離出發仲有 ${status.daysLeft} 日。`}
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-[13px] leading-relaxed text-navy/80">
            {LEAVE_TRIP_REMINDERS.map((reminder) => (
              <li key={reminder}>{reminder}</li>
            ))}
          </ul>
          <p className="mt-2 text-[10px] text-muted">
            以上係一般提醒；航班、閘口同手續安排以航空公司同機場即時公佈為準。
          </p>
        </div>
      )}
    </section>
  );
}
