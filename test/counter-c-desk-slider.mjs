/* test/counter-c-desk-slider.mjs: THE PARTS STRIP ON THE DESK (Counter Batch C, P10, item 21; his word of 20 Oct 2026), RE-AIMED 17 Dec 2026
 * WITH THE MOVE TO AMBIENT, THE DESK (K2; his A1 to A12, "Accept all", and his answer A of 18 Nov 2026).
 *
 * Every strip of two to six parts on the Desk was salt-ds's sliding segmented control (.salt-segment, --n and --i, a thumb that slid), and the
 * rail carried a Look switch of two. The rail and its switch are gone; a place's parts are now Ambient's underlined tabs across the content,
 * amb-segment amb-segment--tabs, each part an amb-segment__opt with aria-pressed on the one shown. Every check reads the Desk opened in jsdom
 * (tools/payload.mjs openMaster) or the stylesheet it serves; each was proved red by its own mutation (test/counter-c-desk-slider.mutations.json,
 * tools/section.mjs).
 *   1  every destination of two parts or more draws its strip as Ambient's tab segment, a named group of one button a part, the lead pressed
 *   2  a tap on another part presses it and only it, and a tap back moves the press back
 *   3  no Look switch is drawn (retired with Night and Tide)
 *   4  Ambient's option is 44px (--amb-tap) in the stylesheet the Desk serves, and no layer of the Desk lowers it on a part
 *   5  nothing of salt-ds's slider is left on the strip: no salt-segment class, no --n or --i */
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const REPO = join(dirname(fileURLToPath(import.meta.url)), "..");

export async function run({ ok, master }) {
  master = master || process.env.SALT_MASTER || join(REPO, "master", "salt_command.html");
  const { openMaster } = await import("../tools/payload.mjs");
  const { w } = await openMaster(master, { fresh: true });
  const d = w.document;
  const views = w.eval("VIEWS.map(v=>({id:v.id,name:v.name,parts:[v.lead].concat(v.parts)}))");
  const strip = (id) => d.querySelector("#sec-" + id + " .dparts");
  const read = (nav) => {
    const b = [...nav.querySelectorAll("button")];
    return { cls: nav.classList.contains("amb-segment") && nav.classList.contains("amb-segment--tabs"), role: nav.getAttribute("role"), name: nav.getAttribute("aria-label"),
      pressed: b.map((x, i) => (x.getAttribute("aria-pressed") === "true" ? i : -1)).filter((i) => i >= 0), opts: b.every((x) => x.classList.contains("amb-segment__opt") && x.type === "button"),
      parts: b.map((x) => x.dataset.s), salt: nav.classList.contains("salt-segment") || !!nav.style.getPropertyValue("--n") || !!nav.style.getPropertyValue("--i") };
  };

  /* ---- 1 and 5 ---- */
  const seen = [];
  for (const v of views.filter((x) => x.parts.length > 1)) {
    w.eval("switchTab(" + JSON.stringify(v.id) + ")");
    const nav = strip(v.id), r = nav ? read(nav) : null;
    seen.push([v.id, r]);
  }
  ok(seen.length >= 4 && seen.every(([id, r]) => { const v = views.find((x) => x.id === id); return r && r.cls && r.opts && r.role === "group" && r.name === v.name
      && JSON.stringify(r.parts) === JSON.stringify(v.parts) && JSON.stringify(r.pressed) === "[0]"; }) && seen.some(([, r]) => r.parts.length === 3),
    "every destination of two parts or more draws Ambient's tab segment, a group named for the place, a button a part, the lead pressed: " + JSON.stringify(seen));
  ok(seen.every(([, r]) => r && !r.salt), "and nothing of salt-ds's slider is left on a strip (no salt-segment, no --n or --i): " + JSON.stringify(seen.filter(([, r]) => !r || r.salt).map(([id]) => id)));

  /* ---- 2 ---- */
  w.eval("switchTab('stock')");
  strip("stock").querySelector('[data-s="sourcing"]').click();
  const after = read(strip("stock"));
  ok(JSON.stringify(after.pressed) === "[2]" && d.querySelector('#sec-stock .vpart').dataset.tab === "sourcing",
    "a tap on Sourcing presses it alone and shows it: " + JSON.stringify(after));
  strip("stock").querySelector('[data-s="forward"]').click();
  const back = read(strip("stock"));
  ok(JSON.stringify(back.pressed) === "[1]" && d.querySelector('#sec-stock .vpart').dataset.tab === "forward", "and a tap on Next 30 days moves the press to it: " + JSON.stringify(back));

  /* ---- 3 ---- */
  ok(!d.querySelector(".look-switch, [data-look]"), "no Look switch is drawn: Night and Tide went with the move to Ambient");
  w.close();

  /* ---- 4 ---- */
  const html = readFileSync(master, "utf8").replace(/\r\n/g, "\n");
  const opt = /\n\.amb-segment__opt \{[^}]*\}/.exec(html);
  /* Ambient's own stylesheet is Ambient's to keep (its pressed tab's underline is a 2px ::after); the layers of the Desk are read without it */
  const own = html.replace(/\/\* ==== DESIGN ambient:[\s\S]*?\/\* ==== END DESIGN ambient ==== \*\//, "");
  const lower = [...own.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]*(?:\.dpart|\.dparts|\.amb-segment__opt)[^{}]*)\{([^}]*)\}/g)]
    .filter((m) => /min-height\s*:\s*(?!\s)(?!44px|var\(--tap\)|var\(--amb-tap\))/.test(m[2]) || /(?:^|;)\s*height\s*:/.test(m[2]));
  ok(opt && /min-height:\s*var\(--amb-tap\)/.test(opt[0]) && lower.length === 0,
    "each part is 44px tall (--amb-tap) in the stylesheet the Desk serves, and no layer lowers it: " + JSON.stringify(lower.map((m) => m[0].slice(0, 120))));
}
