import { describe, expect, it } from "vitest";
import {
  PICKUP_STORAGE_KEY,
  findPickupFlight,
  normalizeFlightNo,
  parsePickupSettings,
  signNameFontVw,
} from "../pickup-sign";
import type { Flight } from "../types";

function arrival(overrides: Partial<Flight>): Flight {
  return {
    id: "arrivals:CX888:10:30",
    direction: "arrivals",
    time: "10:30",
    scheduledMinutes: 630,
    numbers: [{ no: "CX 888", airline: "CPA" }],
    primaryNumber: "CX 888",
    airline: null,
    place: { code: "YVR", cityZh: "溫哥華", cityEn: "Vancouver", nameZh: "溫哥華國際機場", region: "" },
    terminal: "1",
    aisle: "",
    gate: "",
    baggage: "5",
    hall: "A",
    stand: "",
    statusText: "已著陸",
    statusCode: "landed",
    statusLabelZh: "已著陸",
    statusLabelEn: "LANDED",
    tone: "green",
    expectedTime: null,
    delayMinutes: null,
    ...overrides,
  };
}

describe("pickup settings storage", () => {
  it("uses a versioned localStorage key", () => {
    expect(PICKUP_STORAGE_KEY).toBe("skyport-pickup-v1");
  });

  it("round-trips name and flight number", () => {
    const raw = JSON.stringify({ name: "陳大文", flightNo: "CX 888" });
    expect(parsePickupSettings(raw)).toEqual({ name: "陳大文", flightNo: "CX 888" });
  });

  it("falls back to empty settings for missing or broken data", () => {
    expect(parsePickupSettings(null)).toEqual({ name: "", flightNo: "" });
    expect(parsePickupSettings("not json")).toEqual({ name: "", flightNo: "" });
    expect(parsePickupSettings(JSON.stringify({ name: 42 }))).toEqual({ name: "", flightNo: "" });
  });

  it("caps overly long values", () => {
    const parsed = parsePickupSettings(
      JSON.stringify({ name: "長".repeat(60), flightNo: "CX8888888888888" }),
    );
    expect([...parsed.name]).toHaveLength(40);
    expect(parsed.flightNo).toHaveLength(12);
  });
});

describe("findPickupFlight", () => {
  const morning = arrival({});
  const evening = arrival({
    id: "arrivals:CX888:21:45",
    time: "21:45",
    scheduledMinutes: 1305,
  });
  const codeshare = arrival({
    id: "arrivals:HX123:12:00",
    time: "12:00",
    scheduledMinutes: 720,
    numbers: [
      { no: "HX 123", airline: "CRK" },
      { no: "HU 8123", airline: "CHH" },
    ],
    primaryNumber: "HX 123",
  });
  const arrivals = [morning, codeshare, evening];

  it("matches regardless of case, spaces and hyphens", () => {
    expect(normalizeFlightNo(" cx-888 ")).toBe("CX888");
    expect(findPickupFlight(arrivals, "cx888")?.primaryNumber).toBe("CX 888");
  });

  it("matches codeshare numbers too", () => {
    expect(findPickupFlight(arrivals, "HU8123")?.primaryNumber).toBe("HX 123");
  });

  it("picks the departure closest to now when a number flies twice a day", () => {
    expect(findPickupFlight(arrivals, "CX 888", 600)?.time).toBe("10:30");
    expect(findPickupFlight(arrivals, "CX 888", 1200)?.time).toBe("21:45");
  });

  it("returns null for blank or unknown flight numbers", () => {
    expect(findPickupFlight(arrivals, "")).toBeNull();
    expect(findPickupFlight(arrivals, "ZZ 999")).toBeNull();
  });
});

describe("signNameFontVw", () => {
  it("shrinks as the name gets longer", () => {
    expect(signNameFontVw("婆婆")).toBe(30);
    expect(signNameFontVw("陳大文先生")).toBe(18);
    expect(signNameFontVw("Alexander Chan")).toBe(10);
    expect(signNameFontVw("陳")).toBeGreaterThan(signNameFontVw("陳大文先生太太"));
  });
});
