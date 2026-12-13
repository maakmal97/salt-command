/* test/maker-accept-again.mjs: Salt Admin's Accept again, driven in the actual owner script. An agreed order whose pending
   row he rejected reads its preview when it is opened (his decision 6 of 11 Oct 2026: there is no Preview button) and then offers
   Accept again, in place of Ready, the handover, cash, claims and Amend, as the Desk's own card does; the preview sends nothing and the
   accept sends only the preview's digest; a row of the list reads nothing; a done order whose pending row he rejected keeps its card
   with the same control.
   Partner-six item 1 (14 Dec 2026): a row offered again that the Desk asks a reason for (409, outside: a partner's order for a friend under a friend price
   risen since, its rejected row keeping none) draws the placed card's one ask (makerAskWhy): the Desk's sentence, a Reason line and Let it stand; a reason the
   vault holds sends nothing; Let it stand reads again with the reason, a failed read is read again with it, and Agree again sends the digest and that reason.
   Mutations: test/maker-accept-again.mutations.json. Every code, name and order id is invented. */
import { webcrypto } from "node:crypto";
import { cardOf } from "./maker-act.mjs";
import { JSDOM } from "jsdom";
import { landingPage } from "../stmt/page.js";

export async function run({ ok }) {
  const posts = [], fails = { n: 0 };
  const FRD = "20261006090006-frd", WHY = "Price held for his friend this week";
  const SAY = "RM 210 under their friend price of RM 1350 at 12.5 unit. Give a reason and it stands as a one-off.";
  const orderOf = (id, status, patch = {}) => ({ id, u: "abcd-efgh", product: "salt", qty: 3, total: 285, delivery: 15, status, mode: "collect", history: [], ...patch });
  const reviewBody = { ok: true, drafts: [], orders: [
    orderOf("20261006090001-aga", "acknowledged", { again: ["ack"] }),
    orderOf("20261006090002-ack", "acknowledged"),
    orderOf("20261006090003-don", "done", { again: ["ack"] }),
    orderOf("20261006090004-whl", "acknowledged", { again: ["ack", "move"], againWhole: true }),
    orderOf("20261006090005-row", "acknowledged", { again: ["ack", "move"] }),
    orderOf(FRD, "acknowledged", { again: ["ack"], qty: 12.5, total: 1140, delivery: 0 })] };
  /* the owner seam (window.__owner, as test/price-band-oneoff.mjs), so the vault can be opened before a reason is sent */
  const browser = new JSDOM(landingPage("", "fixture", { master: "local-master", accounts: [] }).replace("  function fmtWhen(v){", "  window.__owner=function(s){return eval(s);};\n  function fmtWhen(v){"), {
    url: "https://counter.fixture.test/all", runScripts: "dangerously", pretendToBeVisual: true,
    beforeParse(window) {
      Object.defineProperty(window, "crypto", { value: { getRandomValues: (a) => webcrypto.getRandomValues(a), randomUUID: () => webcrypto.randomUUID(), subtle: webcrypto.subtle } });
      window.TextEncoder = TextEncoder; window.TextDecoder = TextDecoder;
      window.scrollTo = () => {};
      window.fetch = async (path, init) => {
        if (init && init.method === "POST" && String(path).startsWith("/all/maker/orders/")) {
          posts.push({ path: String(path), body: JSON.parse(init.body) });
          if (String(path) === "/all/maker/orders/" + FRD + "/preview") {
            const body = JSON.parse(init.body);
            if (fails.n > 0) { fails.n--; return Response.json({ ok: false, error: "The Desk is not answering." }, { status: 503 }); }
            if (!body.oneOff) return Response.json({ ok: false, error: SAY, outside: { side: "under", by: 210, floor: 1350, ceiling: null }, held: { rm: 1350, mark: "friend", under: true } }, { status: 409 });
            return Response.json({ ok: true, again: true, hash: "h-" + posts.length, total: 1140, delivery: 0, row: { qty: 12.5, total: 1140, oneOff: { why: body.oneOff, side: "under", by: 210 } },
              flags: ["One-off: RM 210 under their friend price, his reason: " + body.oneOff + "."] });
          }
          if (String(path).endsWith("/preview")) return Response.json({ ok: true, again: true, hash: "h-" + posts.length, total: 285, delivery: 15 });
          return Response.json({ ok: true });
        }
        if (path === "/all/maker/review") return Response.json(reviewBody);
        if (path === "/all/maker/claims") return Response.json({ ok: true, claims: [] });
        if (path === "/all/maker/threads") return Response.json({ ok: true, threads: [] });
        if (path === "/all/maker/bulletin") return Response.json({ ok: true, bulletin: { lines: [] } });
        if (path === "/all/maker/inputs") return Response.json({ ok: true, catalog: { products: [], parties: [], loans: [], rewards: [], ledger: [] } });
        if (path === "/all/maker/hours") return Response.json({ ok: true, config: null, status: {} });
        return Response.json({ ok: true, accounts: [] });
      };
    }
  });
  try {
    const doc = browser.window.document;
    const until = async (predicate) => {
      for (let i = 0; i < 200 && !predicate(); i++) await new Promise((resolve) => setTimeout(resolve, 10));
      return !!predicate();
    };
    const card = (id) => cardOf(doc, id);
    const button = (id, text) => card(id) && [...card(id).querySelectorAll("button")].find((b) => b.textContent === text);
    const texts = (id) => card(id) ? [...card(id).querySelectorAll("button")].map((b) => b.textContent) : [];
    doc.querySelector('[data-act="nav.orders"]').click();
    await until(() => doc.querySelector('[data-act="order.open"]'));
    ok(posts.length === 0, "Listing the orders reads no preview: a row has none.");
    await until(() => button("20261006090002-ack", "Ready to collect"));
    const ack = texts("20261006090002-ack");
    ok(posts.length === 0, "and an order with nothing rejected reads none when it is opened.");

    await until(() => button("20261006090001-aga", "Check and agree again"));
    const aga = texts("20261006090001-aga");
    ok(aga.includes("Check and agree again") && !aga.some((t) => /Preview/.test(t))
      && !aga.some((t) => /^Ready to|^Handed over|^Record|^Change the order/.test(t))
      && !ack.includes("Check and agree again"),
      "An agreed order whose pending row he rejected reads its preview when opened, with no Preview button, and offers Accept again in place of Ready, the handover, cash, claims and Amend; another does not: " + JSON.stringify(aga));

    button("20261006090001-aga", "Check and agree again").click();
    await until(() => posts.length >= 2);
    ok(posts.length === 2 && posts[0].path === "/all/maker/orders/20261006090001-aga/preview" && JSON.stringify(posts[0].body) === "{}"
      && posts[1].path === "/all/maker/orders/20261006090001-aga/accept" && JSON.stringify(posts[1].body) === JSON.stringify({ hash: "h-1" }),
      "Opening it sent one preview with nothing priced, and Accept again sends only the preview's digest: " + JSON.stringify(posts));

    await until(() => button("20261006090003-don", "Check and agree again"));
    ok(!!button("20261006090003-don", "Check and agree again"),
      "A done order whose pending row he rejected keeps its card with Accept again, read when it is opened.");

    /* Not needed: one covering the whole order only where the order has no row; per stage beside the stage's own Send again where it has one; never beside a pending row alone */
    await until(() => button("20261006090004-whl", "Not needed"));
    const nn = (id) => texts(id).filter((t) => t === "Not needed").length;
    ok(nn("20261006090004-whl") === 1 && !!button("20261006090004-whl", "Not needed") && nn("20261006090001-aga") === 0 && nn("20261006090003-don") === 0 && nn("20261006090002-ack") === 0,
      "Not needed shows once on an order with no row, and on an order with only its pending row rejected shows none: " + JSON.stringify([nn("20261006090004-whl"), nn("20261006090001-aga"), nn("20261006090003-don")]));
    ok(nn("20261006090005-row") === 1 && card("20261006090005-row").querySelector('[data-act="order.again-drop-move"]') && !card("20261006090005-row").querySelector('[data-act="order.again-drop"]'),
      "an order with a row names the one stage it covers, the handover, and offers no whole-order Not needed");

    /* partner-six item 1: THE AGAIN ROAD ASKED A REASON. Opened, it reads with nothing priced; the Desk asks (409, outside) */
    const win = browser.window, fire = (node, type) => node.dispatchEvent(new win.Event(type, { bubbles: true }));
    const of = (kind) => posts.filter((p) => p.path === "/all/maker/orders/" + FRD + "/" + kind).map((p) => p.body);
    const line = () => card(FRD) && card(FRD).querySelector('[data-act="order.one-off-reason"]');
    const go = () => card(FRD) && card(FRD).querySelector('[data-act="order.one-off"]');
    const held = () => { const n = card(FRD) && card(FRD).querySelector("[data-one-off-held]"); return n && !n.hidden ? n.textContent : ""; };
    await until(() => line() && go());
    const r0 = line(), g0 = go();
    ok(!!r0 && !!g0 && of("preview").length === 1 && JSON.stringify(of("preview")[0]) === "{}" && card(FRD).textContent.includes(SAY)
      && r0.required === true && r0.maxLength === 120 && g0.textContent === "Let it stand" && g0.disabled === true && !button(FRD, "Check and agree again"),
      "a row offered again that the Desk asks a reason for, its preview sent with nothing priced, shows the Desk's sentence, a Reason line and Let it stand, greyed until a reason is typed, and no Accept again: "
        + JSON.stringify({ line: !!r0, go: g0 && [g0.textContent, g0.disabled], previews: of("preview"), said: !!card(FRD) && card(FRD).textContent.includes(SAY) }));
    /* a reason the vault holds sends nothing: with the vault shut it waits, and a name in it is refused, each said under Let it stand */
    /* a reason that went when it should have waited reads the figures and the Reason line goes: said as such, so the check is red with why rather than stopped */
    const stand = async (text) => { const r = line(); if (!r) return "no Reason line"; r.value = text; fire(r, "input"); go().click(); await new Promise((resolve) => setTimeout(resolve, 30)); return held(); };
    const shut = await stand(WHY);
    win.__owner("makerVault={base:null,names:{'VQ8-ZZZ':'Quorbin Ylt Maxe (Tarn Vell)'},places:{},slip:null}");
    const named = await stand("Quorbin asked for it");
    ok(shut === "Open the vault to check the words." && named === "A name or place from your vault is in the reason." && of("preview").length === 1 && of("accept").length === 0,
      "a reason the vault holds sends nothing: shut, it waits; a name in it is refused; each said under Let it stand: " + JSON.stringify({ shut, named, previews: of("preview").length }));
    /* Let it stand reads again with the reason; a read that fails is read again with it */
    fails.n = 1;
    await stand(WHY);
    await until(() => button(FRD, "Read the figures again"));
    const failed = of("preview").length === 2 && JSON.stringify(of("preview")[1]) === JSON.stringify({ oneOff: WHY });
    if (button(FRD, "Read the figures again")) button(FRD, "Read the figures again").click();
    await until(() => button(FRD, "Check and agree again"));
    ok(failed && of("preview").length === 3 && JSON.stringify(of("preview")[2]) === JSON.stringify({ oneOff: WHY }) && !!button(FRD, "Check and agree again")
      && card(FRD).textContent.includes("One-off: RM 210 under their friend price, his reason: " + WHY + "."),
      "Let it stand reads the figures again with the reason, a read that failed is read again with it, and the reading says the one-off: " + JSON.stringify(of("preview")));
    const lastRead = posts.length;   /* the stub's digest is h-<posts sent>, and the last thing sent was that read */
    if (button(FRD, "Check and agree again")) button(FRD, "Check and agree again").click();
    await until(() => of("accept").length > 0);
    ok(of("accept").length === 1 && JSON.stringify(of("accept")[0]) === JSON.stringify({ hash: "h-" + lastRead, oneOff: WHY }),
      "Agree again sends the digest those figures gave and the reason they were read with: " + JSON.stringify({ accept: of("accept"), lastRead }));
  } finally { browser.window.close(); }
}
