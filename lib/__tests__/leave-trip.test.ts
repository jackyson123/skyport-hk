import { describe, expect, it } from "vitest";
import {
  isValidDateString,
  leaveTripStatus,
  parseLeaveTripSettings,
} from "../leave-trip";

describe("isValidDateString", () => {
  it("accepts a real date", () => {
    expect(isValidDateString("2027-02-09")).toBe(true);
    expect(isValidDateString("2028-02-29")).toBe(true);
  });

  it("rejects non-existent dates and bad formats", () => {
    expect(isValidDateString("2026-02-30")).toBe(false);
    expect(isValidDateString("2027-02-29")).toBe(false);
    expect(isValidDateString("2027-13-01")).toBe(false);
    expect(isValidDateString("09/02/2027")).toBe(false);
    expect(isValidDateString("")).toBe(false);
  });
});

describe("parseLeaveTripSettings", () => {
  it("parses a stored departure date", () => {
    expect(parseLeaveTripSettings('{"departureDate":"2027-02-09"}')).toEqual({
      departureDate: "2027-02-09",
    });
  });

  it("falls back to empty on invalid or missing data", () => {
    expect(parseLeaveTripSettings(null)).toEqual({ departureDate: "" });
    expect(parseLeaveTripSettings("not json")).toEqual({ departureDate: "" });
    expect(parseLeaveTripSettings('{"departureDate":"2026-02-30"}')).toEqual({
      departureDate: "",
    });
    expect(parseLeaveTripSettings('{"departureDate":123}')).toEqual({
      departureDate: "",
    });
  });
});

describe("leaveTripStatus", () => {
  const today = "2026-12-29";

  it("reports unset and invalid", () => {
    expect(leaveTripStatus("", today)).toEqual({ kind: "unset" });
    expect(leaveTripStatus("2026-02-30", today).kind).toBe("invalid");
  });

  it("counts down to an upcoming departure", () => {
    expect(leaveTripStatus("2027-01-01", today)).toEqual({
      kind: "upcoming",
      daysLeft: 3,
    });
  });

  it("reports today and past departures", () => {
    expect(leaveTripStatus(today, today)).toEqual({ kind: "today" });
    expect(leaveTripStatus("2026-12-25", today)).toEqual({
      kind: "past",
      daysAgo: 4,
    });
  });
});
