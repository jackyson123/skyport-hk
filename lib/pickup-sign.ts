import type { Flight } from "./types";

/**
 * 接機牌大字模式：純前端設定（姓名／稱呼＋航班編號）同抵港航班配對。
 * 航班狀態一律用現有 useFlights 數據，呢度唔會自己攞新數據源。
 */

export const PICKUP_STORAGE_KEY = "skyport-pickup-v1";

export const PICKUP_NAME_MAX = 40;
export const PICKUP_FLIGHT_MAX = 12;

export interface PickupSettings {
  /** 接邊個：姓名或者稱呼，例如「陳大文」／「婆婆」。 */
  name: string;
  /** 邊班機：使用者輸入嘅航班編號，例如「CX 888」。 */
  flightNo: string;
}

export const EMPTY_PICKUP_SETTINGS: PickupSettings = { name: "", flightNo: "" };

export function normalizePickupSettings(value: Partial<PickupSettings>): PickupSettings {
  return {
    name: (value.name ?? "").slice(0, PICKUP_NAME_MAX),
    flightNo: (value.flightNo ?? "").slice(0, PICKUP_FLIGHT_MAX),
  };
}

export function parsePickupSettings(raw: string | null | undefined): PickupSettings {
  if (!raw) return { ...EMPTY_PICKUP_SETTINGS };
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return { ...EMPTY_PICKUP_SETTINGS };
    const record = parsed as Record<string, unknown>;
    return normalizePickupSettings({
      name: typeof record.name === "string" ? record.name : "",
      flightNo: typeof record.flightNo === "string" ? record.flightNo : "",
    });
  } catch {
    return { ...EMPTY_PICKUP_SETTINGS };
  }
}

/** 航班編號比較用：大楷、去空格同連字號（「cx-888」同「CX 888」視為同一班）。 */
export function normalizeFlightNo(value: string): string {
  return value.toUpperCase().replace(/[\s-]/g, "");
}

/**
 * 喺今日抵港航班入面搵使用者輸入嗰班（主編號或聯號 codeshare 都得）。
 * 同一編號一日有多班時，揀時間最接近而家嗰班；搵唔到回 null，唔會作狀態。
 */
export function findPickupFlight(
  arrivals: Flight[],
  flightNo: string,
  nowMinutes?: number,
): Flight | null {
  const target = normalizeFlightNo(flightNo);
  if (!target) return null;
  const matches = arrivals.filter((flight) =>
    flight.numbers.some((number) => normalizeFlightNo(number.no) === target),
  );
  if (matches.length === 0) return null;
  if (matches.length === 1 || nowMinutes === undefined) return matches[0];
  return [...matches].sort(
    (a, b) =>
      Math.abs(a.scheduledMinutes - nowMinutes) - Math.abs(b.scheduledMinutes - nowMinutes),
  )[0];
}

/** 大字姓名字體大小（vw）：字愈少愈大，保證一屏睇得晒。 */
export function signNameFontVw(name: string): number {
  const length = [...name.trim()].length;
  if (length <= 2) return 30;
  if (length <= 4) return 24;
  if (length <= 6) return 18;
  if (length <= 10) return 13;
  return 10;
}
