/* test/ordersync.mjs: ONE OBJECT M2, SECOND VERSION (docs/plan-one-object.html D3). THE ORDER CODE IN src/ob/ IS
 * stmt'S, BYTE FOR BYTE.
 *
 * tools/ordersync.mjs carries stmt/orderbook.js and every sibling it imports, static or dynamic, to the end, into src/ob/ under a
 * generated banner, since src/ may not import stmt/. These checks read that the repo's copies are exactly that set and those bytes,
 * that the set is found by following imports (a sibling reached only through another, and one reached by import(), are carried; an
 * unrelated file is not), that one changed byte of stmt/orderbook.js fails --check by name and the sync puts it right, that a copy
 * the book no longer imports is named and removed, that an import leaving the folder is refused, and that only src/book.js imports
 * src/ob/, and only its orderbook.js (One Object M3). Every check was proved red by its own mutation (test/ordersync.mutations.json). The made-up
 * files are invented. */
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync, readdirSync, existsSync, copyFileSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const J = JSON.stringify;

export async function run({ ok }) {
  const S = await import("../tools/ordersync.mjs");
  const put = (root, rel, text) => { mkdirSync(dirname(join(root, rel)), { recursive: true }); writeFileSync(join(root, rel), text); };
  const jsIn = (dir) => (existsSync(dir) ? readdirSync(dir).filter((n) => n.endsWith(".js")).sort() : []);
  const tmp = mkdtempSync(join(tmpdir(), "ordersync-"));
  try {
    /* O1. THE REPO'S COPIES ARE THE SET THE BOOK REACHES, EACH stmt'S FILE UNDER THE BANNER */
    {
      const set = S.closure(), have = jsIn(join(REPO, "src", "ob")), drift = S.drift();
      const bytes = set.every((n) => readFileSync(join(REPO, "src", "ob", n), "utf8") === S.banner(n) + readFileSync(join(REPO, "stmt", n), "utf8"));
      ok(set[0] !== undefined && set.includes("orderbook.js") && J(have) === J(set) && !drift.length && bytes,
        "One Object M2 O1: src/ob/ holds exactly the files stmt/orderbook.js reaches, each stmt's own under the banner (run node tools/ordersync.mjs --sync if this fails): " + J({ files: set.length, extra: have.filter((n) => !set.includes(n)), missing: set.filter((n) => !have.includes(n)), drift: drift.slice(0, 3) }));
    }

    /* O2. THE SET IS FOUND BY FOLLOWING IMPORTS: on an invented stmt/, a sibling reached only through another and one reached by import()
       are carried, an unrelated file is not; the sync writes each under its banner and --check then finds nothing */
    {
      const r = join(tmp, "o2");
      put(r, "stmt/orderbook.js", "import { a } from \"./a.js\";\nexport const late = () => import(\"./late.js\");\n");
      put(r, "stmt/a.js", "import \"./b.js\";\nexport const a = 1;\n");
      put(r, "stmt/b.js", "export const b = 2;\n");
      put(r, "stmt/late.js", "export const l = 3;\n");
      put(r, "stmt/other.js", "export const o = 4;\n");
      const set = S.closure(r), before = S.drift(r);
      S.sync(r);
      const after = S.drift(r), have = jsIn(join(r, "src", "ob"));
      const banners = have.every((n) => {
        const got = readFileSync(join(r, "src", "ob", n), "utf8");
        return got === S.banner(n) + readFileSync(join(r, "stmt", n), "utf8") && got.startsWith("/* GENERATED FROM stmt/" + n + " BY tools/ordersync.mjs --sync.");
      });
      ok(J(set) === J(["a.js", "b.js", "late.js", "orderbook.js"]) && before.length === 4 && before.every((x) => / is missing$/.test(x)) && !after.length && J(have) === J(set) && banners,
        "One Object M2 O2: the set is every file reached by import, static or dynamic, to the end, and nothing else; the sync writes each under its banner: " + J({ set, before, after, have }));
    }

    /* O3. ONE CHANGED BYTE OF stmt/orderbook.js FAILS --check BY NAME, the copy and the tool laid out as the repo lays them, and the sync
       puts it right: the plan's proof of the copy */
    {
      const r = join(tmp, "o3");
      for (const n of S.closure()) { put(r, "stmt/" + n, readFileSync(join(REPO, "stmt", n), "utf8")); put(r, "src/ob/" + n, readFileSync(join(REPO, "src", "ob", n), "utf8")); }
      mkdirSync(join(r, "tools"), { recursive: true });
      copyFileSync(join(REPO, "tools", "ordersync.mjs"), join(r, "tools", "ordersync.mjs"));
      const cli = () => spawnSync(process.execPath, [join(r, "tools", "ordersync.mjs"), "--check"], { encoding: "utf8" });
      const clean = cli();
      const p = join(r, "stmt", "orderbook.js"), text = readFileSync(p, "utf8"), at = text.indexOf("RING_MS"), c = text[at];
      writeFileSync(p, text.slice(0, at) + (c === "R" ? "Q" : "R") + text.slice(at + 1));
      const flipped = cli(), d = S.drift(r);
      S.sync(r);
      const fixed = cli();
      ok(clean.status === 0 && flipped.status === 1 && /src\/ob\/orderbook\.js is not stmt\/orderbook\.js/.test(flipped.stderr) && J(d) === J(["src/ob/orderbook.js is not stmt/orderbook.js"]) && fixed.status === 0,
        "One Object M2 O3: one changed byte of stmt/orderbook.js, same length, fails --check naming that file and no other, and the sync puts it right: " + J({ clean: clean.status, flipped: flipped.status, d, fixed: fixed.status, err: (flipped.stderr || "").slice(0, 160) }));
    }

    /* O4. A COPY THE BOOK NO LONGER IMPORTS IS NAMED, AND THE SYNC REMOVES IT */
    {
      const r = join(tmp, "o4");
      put(r, "stmt/orderbook.js", "export const x = 1;\n");
      S.sync(r);
      put(r, "src/ob/stale.js", "export const gone = 1;\n");
      const d = S.drift(r);
      S.sync(r);
      ok(J(d) === J(["src/ob/stale.js is no file the order book imports"]) && J(jsIn(join(r, "src", "ob"))) === J(["orderbook.js"]) && !S.drift(r).length,
        "One Object M2 O4: a copy of a file the book no longer imports is named, and the sync removes it: " + J({ d, after: jsIn(join(r, "src", "ob")) }));
    }

    /* O5. AN IMPORT THAT LEAVES THE FOLDER IS REFUSED, never followed: stmt/ may import only a sibling */
    {
      const r = join(tmp, "o5");
      put(r, "stmt/orderbook.js", "import { y } from \"../src/y.js\";\n");
      put(r, "src/y.js", "export const y = 1;\n");
      let err = "";
      try { S.closure(r); } catch (e) { err = e.message; }
      ok(/imports \.\.\/src\/y\.js, which is no sibling/.test(err), "One Object M2 O5: an import that leaves stmt/ is refused, never followed: " + J(err));
      /* and a name holding a backslash, which Windows reads as a folder, is no sibling either; and a sibling that is not there is named */
      const r2 = join(tmp, "o5b"), r3 = join(tmp, "o5c");
      put(r2, "stmt/orderbook.js", "import { y } from \"./a\\b.js\";\n");
      put(r3, "stmt/orderbook.js", "import { y } from \"./gone.js\";\n");
      let slash = "", gone = "";
      try { S.closure(r2); } catch (e) { slash = e.message; }
      try { S.closure(r3); } catch (e) { gone = e.message; }
      ok(/imports \.\/a\\b\.js, which is no sibling/.test(slash) && /^stmt\/gone\.js is imported by the order book and cannot be read: ENOENT$/.test(gone),
        "One Object M2 O5: a name with a backslash is no sibling, and a sibling that is not there is named, not thrown raw: " + J([slash, gone]));
    }

    /* O7. THE STYLESHEET'S SYNC CARRIES ITS FILE ON INTO src/ob/: stmt/statement-css.js is one the book reaches, and ambient-ds's propagate
       runs tools/stmt-style.mjs --sync then the build, so a change of the site layer reaches the copy in the same step. Laid out as the repo
       lays it (design/, the three tools and the lock, stmt/ and src/ob/), one rule added to design/site.css */
    {
      const r = join(tmp, "o7");
      for (const n of S.closure()) { put(r, "stmt/" + n, readFileSync(join(REPO, "stmt", n), "utf8")); put(r, "src/ob/" + n, readFileSync(join(REPO, "src", "ob", n), "utf8")); }
      for (const f of ["stmt-style.mjs", "ambientsync.mjs", "ordersync.mjs", "ambient.lock.json"]) put(r, "tools/" + f, readFileSync(join(REPO, "tools", f), "utf8"));
      const walk = (rel) => { for (const e of readdirSync(join(REPO, rel), { withFileTypes: true })) { const x = rel + "/" + e.name; if (e.isDirectory()) walk(x); else put(r, x, readFileSync(join(REPO, x))); } };
      walk("design");
      put(r, "design/site.css", readFileSync(join(r, "design", "site.css"), "utf8") + "\n.zz-o7-probe { opacity: 1; }\n");
      const was = S.drift(r).length, run7 = spawnSync(process.execPath, [join(r, "tools", "stmt-style.mjs"), "--sync"], { encoding: "utf8" });
      const d7 = S.drift(r), carried = readFileSync(join(r, "src", "ob", "statement-css.js"), "utf8").includes("zz-o7-probe");
      ok(was === 0 && run7.status === 0 && !d7.length && carried,
        "One Object M2 O7: a change of the site layer synced by tools/stmt-style.mjs --sync reaches src/ob/statement-css.js in the same step, leaving no drift: " + J({ was, status: run7.status, drift: d7, carried, err: (run7.stderr || "").slice(0, 160) }));
    }

    /* O6. ONE DOOR INTO THE COPIES (which retired M2's "nothing imports them yet"): src/book.js alone imports the order book, and only its
       orderbook.js, so it reaches the Desk through the Book's class and through nothing else of src/. The marks and the words a live statement is
       drawn with are src/stmt-live.js's, and nothing else of the copies is (docs/plan-statement-on-read.md) */
    {
      const users = jsIn(join(REPO, "src")).filter((n) => /["']\.\/ob\//.test(readFileSync(join(REPO, "src", n), "utf8")));
      const named = Object.fromEntries(users.map((n) => [n, [...readFileSync(join(REPO, "src", n), "utf8").matchAll(/["'](\.\/ob\/[^"']+)["']/g)].map((m) => m[1])]));
      ok(J(named) === J({ "book.js": ["./ob/orderbook.js"], "stmt-live.js": ["./ob/marks.js", "./ob/words.js"] }),
        "One Object M3 O6: src/book.js alone imports the order book from src/ob/, and src/stmt-live.js the marks and the words: " + J(named));
    }
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}
