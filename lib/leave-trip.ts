/**
 * 連休出發日提示卡：純前端設定（出發日期）同倒數計算。
 *
 * 只儲日期，唔儲證件號碼、航班訂位編號或者任何個人資料。
 * 提示內容係一般提醒，唔寫未核實嘅機場程序／時間數字。
 */

export const LEAVE_TRIP_STORAGE_KEY = "skyport-leave-trip-v1";

export interface LeaveTripSettings {
  /** 連休出發日，YYYY-MM-DD；未設定係空字串。 */
  departureDate: string;
}

export const EMPTY_LEAVE_TRIP_SETTINGS: LeaveTripSettings = { departureDate: "" };

/** 驗證 YYYY-MM-DD 係真實存在嘅日期（例如 2026-02-30 唔合格）。 */
export function isValidDateString(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function parseLeaveTripSettings(raw: string | null | undefined): LeaveTripSettings {
  if (!raw) return { ...EMPTY_LEAVE_TRIP_SETTINGS };
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return { ...EMPTY_LEAVE_TRIP_SETTINGS };
    const record = parsed as Record<string, unknown>;
    const departureDate =
      typeof record.departureDate === "string" && isValidDateString(record.departureDate)
        ? record.departureDate
        : "";
    return { departureDate };
  } catch {
    return { ...EMPTY_LEAVE_TRIP_SETTINGS };
  }
}

export type LeaveTripStatus =
  | { kind: "unset" }
  | { kind: "invalid"; message: string }
  | { kind: "past"; daysAgo: number }
  | { kind: "today" }
  | { kind: "upcoming"; daysLeft: number };

/**
 * 計出發日狀態。today 用 YYYY-MM-DD（香港日期）傳入，方便測試。
 * 空白 → unset；格式錯／唔存在 → invalid；過去 → past。
 */
export function leaveTripStatus(departureDate: string, today: string): LeaveTripStatus {
  if (!departureDate) return { kind: "unset" };
  if (!isValidDateString(departureDate) || !isValidDateString(today)) {
    return { kind: "invalid", message: "日期唔正確，請重新揀一個出發日。" };
  }
  const diffDays = Math.round(
    (Date.parse(departureDate + "T00:00:00Z") - Date.parse(today + "T00:00:00Z")) / 86400000,
  );
  if (diffDays < 0) return { kind: "past", daysAgo: -diffDays };
  if (diffDays === 0) return { kind: "today" };
  return { kind: "upcoming", daysLeft: diffDays };
}

/** 出發前一般提醒（唔寫具體程序時間，避免未核實數字）。 */
export const LEAVE_TRIP_REMINDERS: string[] = [
  "提早到機場，預留交通同辦理手續時間，唔好預到啱啱好。",
  "帶齊旅遊證件，檢查有效期同目的地入境要求。",
  "行李重量同手提行李限制跟航空公司公佈，提早秤好。",
  "去機場交通預留塞車／班次延誤時間，連休日子通常較繁忙。",
  "航班時間同閘口以航空公司同機場即時公佈為準。",
];
