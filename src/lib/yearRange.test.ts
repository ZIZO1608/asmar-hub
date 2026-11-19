import { describe, it, expect } from "vitest";
import { isValidYearRange } from "./data";
describe("year range", () => {
  it("accepts end equal to start", () => expect(isValidYearRange(2016, 2016)).toBe(true));
  it("accepts end after start", () => expect(isValidYearRange(2016, 2019)).toBe(true));
  it("rejects end before start", () => expect(isValidYearRange(2020, 2019)).toBe(false));
});
