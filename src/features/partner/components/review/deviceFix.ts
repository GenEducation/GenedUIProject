/**
 * The device side of the review, worked out so the partner never has to: which of Zoovi's questions fit the Zoovi device,
 * which ones keep the chapter off it, and in one plain sentence what would make each one fit. Pure: built from the bank
 * package, so it can be tested without rendering anything.
 *
 * Fixing starts once a question is accepted: a draft might still be rejected, so it is never something to fix. "Needed" means
 * the question's concept can't yet be finished on the device with what is accepted (its accepted pool is not `resilient`),
 * so fixing it moves the chapter towards device-ready. "Optional" means the concept is already device-ready and a fix only
 * adds a spare. Only needed fixes are ever warned about.
 */
import { DEVICE_PROFILE, refusalText } from "../DeviceFit";
import { LENGTH_REFUSALS, deviceFormat, limitsFor } from "../DeviceQuestionEditor";
import type { BankNode, BankPackage, BankQuestion, DeviceLimits } from "../../types/sources";

export { LENGTH_REFUSALS };

export type DeviceFit = "fits" | "app_only" | "unknown";

/** Whether the device can show the question; "unknown" for an older backend, or an activity (which never goes there). */
export function fitOf(q: BankQuestion): DeviceFit {
  const fit = q.device?.[DEVICE_PROFILE];
  if (!fit || fit.refusal === "activity" || q.question.body.answer_kind === "activity") return "unknown";
  return fit.eligible ? "fits" : "app_only";
}

export const refusalOf = (q: BankQuestion): string | null => q.device?.[DEVICE_PROFILE]?.refusal ?? null;

/** A length refusal: the backend can suggest a shorter version, so the fix is one click. */
export const isLengthFix = (q: BankQuestion) => LENGTH_REFUSALS.has(refusalOf(q) ?? "");

/**
 * Does the question's concept still need it to be finishable on the device? Judged on accepted questions only (what learners
 * get); an older backend without that pool falls back to the pool with drafts. No pool at all: yes.
 */
export function isNeeded(q: BankQuestion, node: BankNode | null | undefined): boolean {
  const concept = node?.concepts.find((c) => c.concept_key === q.concept_key);
  const pool =
    concept?.pool_accepted !== undefined ? concept.pool_accepted?.[DEVICE_PROFILE] : concept?.pool?.[DEVICE_PROFILE];
  return !pool || pool.alternate !== "resilient";
}

export interface DeviceFix {
  q: BankQuestion;
  sectionKey: string;
  needed: boolean;
}

/**
 * Every accepted question the device refuses, needed ones first, in step order. Drafts are left out until accepted, and so
 * is a question the partner chose to keep app-only this session: it was a decision, not something left to do.
 */
export function deviceFixes(pkg: BankPackage | null, keptAppOnly: ReadonlySet<string> = new Set()): DeviceFix[] {
  if (!pkg) return [];
  const order = new Map(pkg.nodes.map((n, i) => [n.section_key, i]));
  const nodes = new Map(pkg.nodes.map((n) => [n.section_key, n]));
  return pkg.questions
    .filter((q) => q.state === "accepted" && fitOf(q) === "app_only" && !keptAppOnly.has(q.question_id))
    .map((q) => ({ q, sectionKey: q.section_key, needed: isNeeded(q, nodes.get(q.section_key)) }))
    .sort(
      (a, b) =>
        Number(b.needed) - Number(a.needed) ||
        (order.get(a.sectionKey) ?? 0) - (order.get(b.sectionKey) ?? 0),
    );
}

/** Drafts in the order the partner meets them: what fits the device first, then what shows in the app only. */
export function orderForDevice<T extends { q: BankQuestion }>(items: T[]): T[] {
  const rank = (q: BankQuestion) => (fitOf(q) === "app_only" ? 1 : 0);
  // Stable: the backend's own order holds inside each band.
  return items.map((item, i) => ({ item, i })).sort((a, b) => rank(a.item.q) - rank(b.item.q) || a.i - b.i).map((x) => x.item);
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The device's limit of one kind for this question's answer type (`max_options`, `max_entries`, `max_blanks`, ...). */
function formatLimit(q: BankQuestion, limits: DeviceLimits | undefined, key: string): number | undefined {
  const format = deviceFormat(q);
  return format ? limits?.formats[format]?.[key] : undefined;
}

export interface Advice {
  /** One sentence: what to change so the device can show it. */
  text: string;
  /** How the fix is made: a suggested shorter version, an edit of the question, or a new question from Zoovi. */
  how: "shorten" | "edit" | "replace";
}

/** What would make the question fit, in plain words, with the numbers filled in. */
export function refusalAdvice(q: BankQuestion, limits?: DeviceLimits): Advice {
  const code = refusalOf(q);
  const body = q.question.body;
  const { stem, entry } = limitsFor(q, limits);
  const options = body.options ?? [];
  switch (code) {
    case "stem_too_long":
      return {
        how: "shorten",
        text: stem
          ? `The question text is ${body.prompt.length} characters; the device shows up to ${stem}.`
          : "The question text is too long for the device.",
      };
    case "entry_too_long": {
      if (!options.length)
        return {
          how: "replace",
          text: "An answer entry is too long for the device, and it is part of how the question is marked. Ask Zoovi for a device-ready one.",
        };
      const longest = Math.max(...options.map((o) => o.length));
      return {
        how: "shorten",
        text: entry
          ? `A choice is ${longest} characters; the device shows up to ${entry} per choice.`
          : "A choice is too long for the device.",
      };
    }
    case "too_many_options": {
      const max = formatLimit(q, limits, "max_options") ?? 6;
      const extra = Math.max(options.length - max, 1);
      return { how: "edit", text: `Remove ${plural(extra, "choice")}: the device shows at most ${max}.` };
    }
    case "too_many_entries": {
      const max = formatLimit(q, limits, "max_entries") ?? 4;
      return { how: "edit", text: `Keep at most ${plural(max, "pair")}: the device can't show more.` };
    }
    case "too_many_blanks": {
      const max = formatLimit(q, limits, "max_blanks") ?? 2;
      return { how: "edit", text: `Keep at most ${plural(max, "blank")}: the device can't show more.` };
    }
    case "not_ascii":
      return { how: "edit", text: "Write the symbols the device can't show in plain characters." };
    case "figure_linked":
    case "figure_not_allowed":
    case "figure_unavailable":
      return {
        how: "replace",
        text: "It needs a picture the device can't show. Ask Zoovi for a version that works without it.",
      };
    default:
      return {
        how: "replace",
        text: `The device can't show it: ${refusalText(code, limits)}. Ask Zoovi for a device-ready one.`,
      };
  }
}
