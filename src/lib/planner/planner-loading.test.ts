import { describe, expect, test } from "bun:test";
import {
  AMIS_TIP_ROTATION_MS,
  AMIS_TIPS,
  estimateGenerationSeconds,
  GENERATION_ESTIMATE_KEY,
  generationProgress,
  generationRemainingSeconds,
  nextAmisTip,
  parseGenerationDurations,
  recordGenerationDuration,
} from "./planner-loading";

function memoryStorage() {
  const values = new Map<string, string>();
  return {
    values,
    storage: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => {
        values.set(key, value);
      },
    },
  };
}

describe("AMIS tips rotation", () => {
  test("ships the GradeSim AMIS tips and never repeats the same tip twice", () => {
    expect(AMIS_TIP_ROTATION_MS).toBe(2000);
    expect(AMIS_TIPS.length).toBeGreaterThanOrEqual(25);
    expect(AMIS_TIPS[0]).toContain("Google Chrome");
    expect(nextAmisTip(-1, () => 0)).toEqual({
      index: 0,
      tip: AMIS_TIPS[0],
    });
    expect(nextAmisTip(0, () => 0).index).toBe(1);
    expect(nextAmisTip(AMIS_TIPS.length - 1, () => 0.999).index).toBe(0);
  });
});

describe("schedule generation time estimate", () => {
  test("uses recent successful durations and clamps outliers", () => {
    const { values, storage } = memoryStorage();
    expect(estimateGenerationSeconds(storage)).toBe(2);
    recordGenerationDuration(3000, storage);
    expect(
      parseGenerationDurations(values.get(GENERATION_ESTIMATE_KEY) ?? null),
    ).toEqual([3000]);
    expect(estimateGenerationSeconds(storage)).toBe(3);
    recordGenerationDuration(5000, storage);
    expect(estimateGenerationSeconds(storage)).toBe(4);
    const tiny = memoryStorage();
    recordGenerationDuration(250, tiny.storage);
    expect(estimateGenerationSeconds(tiny.storage)).toBe(1);
    const huge = memoryStorage();
    recordGenerationDuration(60000, huge.storage);
    expect(estimateGenerationSeconds(huge.storage)).toBe(20);
    expect(parseGenerationDurations("not json")).toEqual([]);
    expect(
      parseGenerationDurations(JSON.stringify([100, 3000, "bad", 999999])),
    ).toEqual([3000]);
  });

  test("keeps only the latest five durations", () => {
    const { values, storage } = memoryStorage();
    for (const ms of [1000, 2000, 3000, 4000, 5000, 6000]) {
      recordGenerationDuration(ms, storage);
    }
    expect(
      parseGenerationDurations(values.get(GENERATION_ESTIMATE_KEY) ?? null),
    ).toEqual([2000, 3000, 4000, 5000, 6000]);
  });
});

describe("estimated progress", () => {
  test("fills continuously to the estimate, then keeps advancing", () => {
    expect(generationProgress(0, 8)).toBe(0);
    expect(generationProgress(4000, 8)).toBe(44);
    expect(generationProgress(8000, 8)).toBe(88);
    const t1 = generationProgress(12000, 8);
    const t2 = generationProgress(16000, 8);
    expect(t1).toBeGreaterThan(88);
    expect(t2).toBeGreaterThan(t1);
    expect(generationProgress(120000, 8)).toBeLessThanOrEqual(99);
  });

  test("counts remaining seconds down to zero", () => {
    expect(generationRemainingSeconds(0, 8)).toBe(8);
    expect(generationRemainingSeconds(1000, 8)).toBe(7);
    expect(generationRemainingSeconds(8000, 8)).toBe(0);
    expect(generationRemainingSeconds(12000, 8)).toBe(0);
  });
});
