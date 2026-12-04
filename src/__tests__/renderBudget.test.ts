import path from "node:path";
import { pathToFileURL } from "node:url";

/** The render budget (scripts/check-render-budget.mjs): `npm run check:renders` prints the per-page table. */
type Budget = { errors: string[]; warnings: string[] };
type Mod = { checkRenderBudget: () => Budget; imageSize: (b: Buffer) => { width: number; height: number } | null };

const load = () =>
  import(/* @vite-ignore */ pathToFileURL(path.resolve(__dirname, "../../scripts/check-render-budget.mjs")).href) as Promise<Mod>;

describe("render budget", () => {
  it("has no image over 4096 px a side, none over 32 MB unpacked, and every page within its budget", async () => {
    const { checkRenderBudget } = await load();
    expect(checkRenderBudget().errors).toEqual([]);
  });

  it("reads WebP (lossy, lossless, extended) and PNG sizes from their headers", async () => {
    const { imageSize } = await load();
    const vp8x = Buffer.alloc(30);
    vp8x.write("RIFF", 0, "ascii");
    vp8x.write("WEBP", 8, "ascii");
    vp8x.write("VP8X", 12, "ascii");
    vp8x.writeUIntLE(4000 - 1, 24, 3);
    vp8x.writeUIntLE(1440 - 1, 27, 3);
    expect(imageSize(vp8x)).toEqual({ width: 4000, height: 1440 });

    const vp8l = Buffer.alloc(30);
    vp8l.write("RIFF", 0, "ascii");
    vp8l.write("WEBP", 8, "ascii");
    vp8l.write("VP8L", 12, "ascii");
    vp8l.writeUInt32LE((360 - 1) | ((720 - 1) << 14), 21);
    expect(imageSize(vp8l)).toEqual({ width: 360, height: 720 });

    const vp8 = Buffer.alloc(30);
    vp8.write("RIFF", 0, "ascii");
    vp8.write("WEBP", 8, "ascii");
    vp8.write("VP8 ", 12, "ascii");
    vp8.writeUInt16LE(1600, 26);
    vp8.writeUInt16LE(1000, 28);
    expect(imageSize(vp8)).toEqual({ width: 1600, height: 1000 });

    const png = Buffer.alloc(24);
    png.writeUInt32BE(0x89504e47, 0);
    png.writeUInt32BE(800, 16);
    png.writeUInt32BE(360, 20);
    expect(imageSize(png)).toEqual({ width: 800, height: 360 });
  });
});
