import { spriteKeyframes, spritePosition, spriteSize } from "../spriteGrid";

describe("spriteGrid", () => {
  const grid = { frames: 20, cols: 5 }; // 5 x 4

  it("sizes the background so one cell fills the box", () => {
    expect(spriteSize(grid)).toBe("500% 400%");
    expect(spriteSize({ frames: 20 })).toBe("2000% 100%"); // a strip
  });

  it("positions each frame by column and row", () => {
    expect(spritePosition(grid, 0)).toBe("0% 0%");
    expect(spritePosition(grid, 4)).toBe("100% 0%");
    expect(spritePosition(grid, 5)).toBe("0% 33.33333333333333%");
    expect(spritePosition(grid, 19)).toBe("100% 100%");
    // a short last row: 22 frames in 11 x 2
    expect(spritePosition({ frames: 22, cols: 11 }, 21)).toBe("100% 100%");
    // 26 frames in 9 x 3: the last frame sits mid-row
    expect(spritePosition({ frames: 26, cols: 9 }, 25)).toBe("87.5% 100%");
  });

  it("steps through every frame once, each for an equal share, holding the last", () => {
    const k = spriteKeyframes({ frames: 4, cols: 2 });
    expect(k.map((f) => f.offset)).toEqual([0, 0.25, 0.5, 0.75, 1]);
    expect(k.map((f) => f.backgroundPosition)).toEqual(["0% 0%", "100% 0%", "0% 100%", "100% 100%", "100% 100%"]);
    expect(k.slice(0, -1).every((f) => f.easing === "step-end")).toBe(true);
  });
});
