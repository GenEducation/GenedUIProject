/**
 * Where each accepted picture stands on the Zoovi device, in the partner's words (backend `device-review` pictures), and what
 * to do about one that won't show there. Shared by the visual review's cards, its detail pane and its device-fix run.
 */
import type { DevicePictureItem } from "../../types/sources";

export type DevicePictureStatus = DevicePictureItem["status"];

export const DEVICE_STATUS: Record<DevicePictureStatus, { label: string; tone: string }> = {
  ready: { label: "On the device", tone: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  waiting: { label: "Being made for the device", tone: "bg-white text-[#1D6315]/60 border-[#1D6315]/10" },
  not_marked: { label: "Check for the device", tone: "bg-amber-50 text-amber-800 border-amber-200" },
  refused: { label: "Not on the device", tone: "bg-red-50 text-red-700 border-red-200" },
};

const PROBLEM: Record<string, string> = {
  text_too_small: "Its text is too small on the device. Adjust the crop tighter so the labels get bigger.",
  code_unavailable: "Its drawing could not be found, so it can't be made for the device.",
  image_unavailable: "Its image could not be found. Adjust the crop to cut it again.",
  render: "It could not be drawn at the device's size.",
};

/** Something the partner can do about it now. "Being made" is not: it turns ready by itself. */
export const needsFix = (p: DevicePictureItem) => p.status === "not_marked" || p.status === "refused";

/** One plain sentence on what makes the picture show on the device. */
export function pictureAdvice(p: DevicePictureItem): string {
  if (p.status === "not_marked")
    return "Look at it at the device's size below. If every label and number is still readable, mark it readable.";
  if (p.status === "waiting") return "It's being made for the device and updates by itself.";
  if (p.status === "ready") return "It shows on the Zoovi device.";
  return p.problems.map((c) => PROBLEM[c] ?? c).join(" ") || "It could not be made for the device.";
}
