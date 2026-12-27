/* test/book-close.mjs: tools/book-close.mjs, the chain's road to take a book out of the live Book, the other half of tools/book-open.mjs.
   A made-up book, sugar, is opened on git's own book, then closed: git's book comes back exactly, its settled loan in kind gone with it. Anything that
   holds money, is still open or is left behind refuses. Its mutations: ./book-close.mutations.json. The plan step's close_book is run in test/day-export.mjs. */
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { LIVE_BOOK } from "./frozen.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");

export async function run({ ok }) {
  const T = await import("../tools/book-close.mjs"), O = await import("../tools/book-open.mjs"), J = JSON.stringify, copy = (v) => JSON.parse(J(v));
  const git = JSON.parse(readFileSync(LIVE_BOOK, "utf8"));
  const was = O.take(git, "flour"), reg = { id: "sugar", at: git.PROD_ORDER.length, maps: copy(was.maps) };
  Object.assign(reg.maps.PRODUCTS, { id: "sugar", name: "Sugar", accent: "var(--salt-product-sugar)" });
  const lent = (over) => ({ rid: "l99001", party: "CZ0-XX", product: "sugar", direction: "in", form: "salt", date: "2026-12-01", valueKg: 5, valueRM: null, status: "settled", settledOn: "2026-12-02", repaid: [{ date: "2026-12-02", kg: 5 }], ...over });
  const withLoan = (over) => { const b = O.put(copy(git), copy(reg)).book; b.loans = b.loans.concat([lent(over)]); return b; };
  const no = (b, id = "sugar") => { try { T.close(b, id); return ""; } catch (e) { return String(e.message); } };

  const b = withLoan(), before = J(b), r = T.close(b, "sugar");
  ok(!r.held && J(r.loans) === '["l99001"]' && O.differs(r.book, git).length === 0 && J(r.book.PROD_ORDER) === J(git.PROD_ORDER) && J(b) === before,
    "C1 a book opened and lent in kind, then closed, leaves git's book exactly as it was, and the book handed in untouched: " + J([r.loans, O.differs(r.book, git)]));
  const again = T.close(git, "sugar");
  ok(again.held === true && again.book === git, "C2 a book the Book does not hold is held: nothing to write, so a second dispatch imports nothing");

  const loans = { open: { status: "open" }, short: { repaid: [{ date: "2026-12-02", kg: 4 }] }, money: { valueRM: 100 }, paid: { repaid: [{ date: "2026-12-02", kg: 5, rm: 40 }] } };
  const said = Object.fromEntries(Object.entries(loans).map(([k, v]) => [k, no(withLoan(v))]));
  ok(Object.values(said).every((x) => x === "l99001 is a loan of sugar that is open or has money on it"), "C3 a loan still open, not wholly returned, or with money on either side refuses, by its rid alone: " + J(said));

  const elsewhere = withLoan(); elsewhere.STRAY = { x: [{ product: "sugar" }] };
  const orphan = copy(git); orphan.loans = orphan.loans.concat([lent()]);
  ok(no(elsewhere) === "sugar still stands in STRAY" && no(orphan) === "sugar is not a product, and still stands in loans",
    "C4 a book left standing anywhere else refuses, by the key it stands in: " + J([no(elsewhere), no(orphan)]));
  ok([no(git, "salt"), no(git, "Flour"), no(git, "a b"), no(git, ""), no({}, "sugar")].every(Boolean), "C5 salt, an id that is not a plain lower-case word, and what is no book are refused");

  /* the tool as the chain runs it, on a book file of its own */
  const dir = mkdtempSync(join(tmpdir(), "bookclose-")), file = join(dir, "book.json");
  try {
    const cli = (book, args) => { writeFileSync(file, J(book)); const c = spawnSync(process.execPath, [join(REPO, "tools", "book-close.mjs"), ...args], { cwd: REPO, encoding: "utf8", env: { ...process.env, SALT_BOOK: file } });
      return { code: c.status, out: (c.stdout + c.stderr).trim(), kept: readFileSync(file, "utf8") === J(book) }; };
    const dry = cli(b, ["--dry", "sugar"]), held = cli(git, ["--apply", "sugar"]), use = cli(b, ["--apply"]);
    const sold = withLoan(); sold.sales = sold.sales.concat([{ rid: "s99001", customer: "CZ0-XX", product: "sugar", date: "2026-12-02", qty: 1, total: 777, cash: 0 }]);
    const counted = withLoan(); counted.COUNTS = (counted.COUNTS || []).concat([{ product: "sugar", date: "2026-12-02", qty: 3 }]);
    const s = cli(sold, ["--apply", "sugar"]), c = cli(counted, ["--apply", "sugar"]);
    ok(dry.code === 0 && dry.kept && /\nwould close sugar and its settled loans l99001$/.test(dry.out) && held.code === 0 && held.kept && /^held: the Book holds no sugar/.test(held.out) && use.code === 2,
      "C6 a dry run and a book that is not there write nothing: " + J([dry, held, use.code]));
    ok([s, c].every((x) => x.code === 1 && x.kept && /^REFUSED: sugar has 1 /.test(x.out) && !/777/.test(x.out)), "C7 a sale or a count of it refuses, writes nothing and says no figure: " + J([s, c]));
  } finally { rmSync(dir, { recursive: true, force: true }); }

  /* the chain's step: after the export and its base check, the gate and the Book's view before the import, the import before the one commit */
  const wf = readFileSync(join(REPO, ".github", "workflows", "cloud-commit.yml"), "utf8"), steps = wf.split(/\n(?=      - name: )/);
  const named = (n) => steps.findIndex((x) => x.startsWith("      - name: " + n + "\n")), exp = named("Export the Book to git (the day's record)"), at = named("Close the book on the live Book"), dep = named("Deploy the statements site");
  const st = steps[at] || "", order = ["book-open.mjs --check-base", 'book-close.mjs --apply "$CLOSE_BOOK"', "node tools/ledger.mjs", "npm run build", "node tools/gate.mjs", 'book-open.mjs --check-still "$RUNNER_TEMP/exported-book.json"', "book-load.mjs --import", "git commit", "git push origin HEAD:master"].map((x) => st.indexOf(x));
  ok(exp >= 0 && at > exp && at < dep && order.every((x, i) => x > 0 && (!i || x > order[i - 1])) && /\n          set -euo pipefail\n/.test(st) && !/\n        continue-on-error/.test(st)
    && /\n        if: steps\.plan\.outputs\.export == '1' && inputs\.close_book != ''\n/.test(st) && !/\$\{\{ inputs\.close_book \}\}/.test(st.slice(st.indexOf("        run: |")))
    && /if \[ -n "\$\{CLOSE_BOOK:-\}" \]; then echo "The export is committed without the closed book, after the import\."; exit 0; fi\n          if \[ -n "\$\{FIX_BOOK/.test(steps[exp] || "")
    && /!inputs\.probe_key && !inputs\.close_book && !inputs\.export/.test(wf),
    "C8 the chain closes after the day's export and the base check, builds and gates before the import, commits once after it, and the early suite stands down for it: " + J({ exp, at, dep, order }));
}
