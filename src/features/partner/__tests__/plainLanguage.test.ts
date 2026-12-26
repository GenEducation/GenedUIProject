import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Partner screens say Zoovi and plain words. This test reads the words partners see in the source (JSX text,
 * user-facing attributes and copy fields) and fails on the company name, internal service names and pipeline terms.
 */

const ROOT = join(__dirname, "..");
const DIRS = ["components", "utils"];

const BANNED: RegExp[] = [
  /\bGenEd\b/,
  /\bCore['’]s\b/,
  /\bregistry\b/i,
  /\bingest(ion|ed|ions)?\b/i,
  /\bcurriculum\b/i,
  /\bpipeline\b/i,
  /\b(the|this|last) run\b/i,
  /\brun details\b/i,
  /\bAI requests\b/i,
  /\bserver['’]s\b/i,
  /\bbackend\b/i,
  /blocking publishing/i,
];

/** Screens outside the chapter flow keep their own words. */
const OUT_OF_SCOPE = /Student|Enrollment|PendingRequests/;

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === "__tests__" ? [] : files(path);
    return /\.(tsx|ts)$/.test(name) && !/\.test\./.test(name) ? [path] : [];
  });
}

/** Comments are for developers; drop them before looking for what the partner reads. */
const stripComments = (src: string) =>
  src
    .replace(/\{\s*\/\*[\s\S]*?\*\/\s*\}/g, "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:"'`])\/\/.*$/gm, "$1");

/** Generics, comparisons and expressions also sit between angle brackets: not words anyone reads. */
const looksLikeCode = (s: string) => /^[()!;,.:?[]|===|!==|&&|\|\||=>|;\s*$|\w\(|\b[a-z]\w*\.[a-z_]\w*/.test(s);

function shownStrings(src: string): string[] {
  const out: string[] = [];
  // Text between a tag and the next tag or expression (`<h4>The run {cond && …}`) is still text.
  const jsxText = />([^<>{}]*[A-Za-z][^<>{}]*)[<{]/g;
  const attr = /\b(?:aria-label|title|label|placeholder|alt)=(?:"([^"]+)"|\{`([^`]+)`\})/g;
  const copyField = /\b(?:title|body|button|label|hint|text|note|message):\s*["`]([^"`]+)["`]/g;
  for (const re of [jsxText, attr, copyField])
    for (const m of src.matchAll(re)) {
      const s = (m[1] ?? m[2] ?? "").replace(/\$\{[^}]*\}/g, " ").replace(/\$\{.*$/, " ").trim();
      if (s && !looksLikeCode(s)) out.push(s);
    }
  return out;
}

describe("partner screens speak Zoovi and plain words", () => {
  const sources = DIRS.flatMap((d) => files(join(ROOT, d))).filter((p) => !OUT_OF_SCOPE.test(p));

  it("finds the partner screens to check", () => {
    expect(sources.length).toBeGreaterThan(20);
  });

  it("never shows the company name, internal services or pipeline terms", () => {
    const offences: string[] = [];
    for (const path of sources)
      for (const s of shownStrings(stripComments(readFileSync(path, "utf8")))) {
        const hit = BANNED.find((re) => re.test(s));
        if (hit) offences.push(`${relative(ROOT, path)}: "${s}"`);
      }
    expect(offences).toEqual([]);
  });
});
