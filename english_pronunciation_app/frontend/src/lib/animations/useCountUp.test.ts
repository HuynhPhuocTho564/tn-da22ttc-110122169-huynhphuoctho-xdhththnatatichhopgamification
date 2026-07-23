import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useCountUp } from "./useCountUp";

/**
 * Unit tests cho useCountUp hook (Chunk C5).
 *
 * Verify:
 * - Count từ 0 → target trong durationMs
 * - easeOutCubic shape (giá trị đầu > giá trị cuối delta — curve hội tụ)
 * - Cleanup on unmount (cancelAnimationFrame được gọi)
 * - prefers-reduced-motion: instant set target (no animation)
 * - Re-trigger khi target đổi
 */

describe("useCountUp", () => {
  let rafCallbacks: Map<number, FrameRequestCallback>;
  let nextRafId: number;

  beforeEach(() => {
    rafCallbacks = new Map();
    nextRafId = 1;
    vi.stubGlobal(
      "requestAnimationFrame",
      vi.fn((cb: FrameRequestCallback) => {
        const id = nextRafId++;
        rafCallbacks.set(id, cb);
        return id;
      })
    );
    vi.stubGlobal(
      "cancelAnimationFrame",
      vi.fn((id: number) => {
        rafCallbacks.delete(id);
      })
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  /** Chạy N frame liên tiếp, mỗi frame cách nhau deltaMs. */
  function advanceFrames(deltaMs: number, frameCount: number) {
    let elapsed = 0;
    for (let i = 0; i < frameCount; i++) {
      elapsed += deltaMs;
      const callbacks = Array.from(rafCallbacks.entries());
      rafCallbacks.clear();
      for (const [, cb] of callbacks) {
        cb(performance.now() + elapsed);
      }
    }
  }

  it("count từ 0 đến target trong durationMs", () => {
    const { result } = renderHook(() => useCountUp(100, { durationMs: 1000 }));
    expect(result.current).toBe(0);
    // Frame đầu tiên set startTime, các frame sau animate.
    advanceFrames(100, 12); // 1200ms total — vượt duration, animation complete
    expect(result.current).toBe(100);
  });

  it("count về 0 khi target = 0", () => {
    const { result } = renderHook(() => useCountUp(0, { durationMs: 100 }));
    expect(result.current).toBe(0);
    advanceFrames(50, 3); // 150ms total
    expect(result.current).toBe(0);
  });

  it("re-trigger animation khi target đổi", () => {
    const { result, rerender } = renderHook(
      ({ target }) => useCountUp(target, { durationMs: 500 }),
      { initialProps: { target: 50 } }
    );
    advanceFrames(100, 6); // 600ms — complete đến 50
    expect(result.current).toBe(50);

    // Đổi target — animation restart từ 50.
    rerender({ target: 200 });
    // Frame đầu capture fromRef=50, target=200; chưa tick đủ.
    expect(result.current).toBeGreaterThanOrEqual(50);
    advanceFrames(100, 6); // 600ms — complete đến 200
    expect(result.current).toBe(200);
  });

  it("respect prefers-reduced-motion: set instant target, không animate", () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({
        matches: true,
        media: "(prefers-reduced-motion: reduce)",
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }))
    );

    const { result } = renderHook(() => useCountUp(500, { durationMs: 5000 }));
    // Reduced-motion: setValue(target) chạy ngay trong effect, không cần tick frame.
    expect(result.current).toBe(500);

    vi.unstubAllGlobals();
  });

  it("cancelAnimationFrame được gọi khi unmount", () => {
    const cancelSpy = vi.fn();
    vi.stubGlobal("cancelAnimationFrame", cancelSpy);
    vi.stubGlobal(
      "requestAnimationFrame",
      vi.fn(() => 42)
    );

    const { unmount } = renderHook(() => useCountUp(100, { durationMs: 1000 }));
    unmount();
    expect(cancelSpy).toHaveBeenCalledWith(42);
  });

  it("easeOutCubic: progress 50% → eased ~87.5% (curve dốc đầu, thoải cuối)", () => {
    // Snapshot giá trị tại progress ~50% (mid animation).
    const { result } = renderHook(() => useCountUp(100, { durationMs: 1000 }));
    advanceFrames(50, 10); // 500ms = 50% of 1000ms
    // easeOutCubic(0.5) = 1 - 0.5^3 = 0.875 → giá trị kỳ vọng ~87-88
    expect(result.current).toBeGreaterThanOrEqual(85);
    expect(result.current).toBeLessThanOrEqual(90);
  });
});
