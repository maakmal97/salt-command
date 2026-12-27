/* A SCRIPT SHIPPED INSIDE A TEMPLATE LITERAL CARRIES NO LONE BACKSLASH (CLAUDE.md, Statements site: stmt/page.js CLIENT_JS, stmt/owner.js
 * and the send sheet in tools/stmt-send.mjs ship inside template literals). The literal eats a lone one, so a regex's `\/` is served as `/`, which makes
 * Salt Admin's line after a resend a comment (the status is set to what loadMaker answered, nothing), and a `\s` is served as `s`, so a quote tile's
 * figure loses its unit and a customer's order row keeps the space after its state's word. Every backslash in those literals is a pair (served as one) or
 * a `\u` escape of four hex digits (served as the character); code inside a `${...}` is plain JavaScript and is not read. The served script is also
 * read for those three lines. Its mutations: ./template-escapes.mutations.json.
 * Each literal that ships a script is named by its opener, never found by counting backticks (a comment's backticks
 * can pair by luck), and the test shims, the Counter's shell and both service workers are read too. */
import { readFileSync } from "node:fs";

const text = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const J = JSON.stringify;

/* the literal's own text from just after an opening backtick: its parts outside every ${...}, up to the closing backtick */
function literal(s, from) {
  let out = "", i = from;
  while (i < s.length) {
    const c = s[i];
    if (c === "\\") { out += s.slice(i, i + 2); i += 2; continue; }
    if (c === "`") return { body: out, end: i };
    if (c === "$" && s[i + 1] === "{") {
      let depth = 1; i += 2;
      while (i < s.length && depth) { if (s[i] === "{") depth++; else if (s[i] === "}") depth--; i++; }
      out += "\u0000"; continue;
    }
    out += c; i++;
  }
  throw new Error("a template literal with no closing backtick");
}
/* every backslash in a literal's text that is neither a pair nor a \u escape */
function lone(body) {
  const bad = [];
  for (const m of body.matchAll(/\\\\|\\u[0-9a-fA-F]{4}|\\([\s\S])/g)) if (m[1] !== undefined) bad.push(m[0]);
  return bad;
}
/* the literal that follows its opener, which ends in its backtick */
function named(s, opener) { const at = s.indexOf(opener); return at < 0 ? null : literal(s, at + opener.length); }

export async function run({ ok }) {
  const read = [["stmt/owner.js", "export const OWNER_JS = `"], ["stmt/page.js", "const TEST_SHIM = `"], ["stmt/page.js", "const TEST_DOOR = `"],
    ["stmt/page.js", "const CLIENT_JS = `"], ["stmt/testsurface.js", "const SHELL_JS = `"], ["stmt/sw.js", "export function swScript() {\n  return `"],
    ["stmt/admin-sw.js", "export function adminSwScript() {\n  return `"], ["tools/stmt-send.mjs", "const LAYER = `"], ["tools/stmt-send.mjs", "const JS = `"]];
  for (const [file, opener] of read) {
    const l = named(text(file), opener), bad = l ? lone(l.body) : [];
    ok(!!l && l.body.length > 200 && bad.length === 0,
      "template escapes: " + file + " " + J(opener.split("\n").pop()) + " carries no lone backslash, only pairs and \\u escapes: " + J({ found: !!l, bad: bad.slice(0, 5) }));
  }
  const { OWNER_JS } = await import("../stmt/owner.js");
  const client = (await import("../stmt/page.js")).landingPage("", "escape-nonce", { master: "fixture-master", accounts: [] });
  ok(OWNER_JS.includes("/[/]inputs[/](targets|plan)$/.test(resent)?'Saved.'") && !OWNER_JS.includes("=//inputs/(targets|plan)$/"),
    "template escapes: the line after a resend is served as code, not as a comment");
  ok(client.includes(".replace(/^[,.\\s]+/,'')") && !client.includes(".replace(/^[,.s]+/,'')"),
    "template escapes: a customer's order row drops the space after its state's word, and never an s");
}
