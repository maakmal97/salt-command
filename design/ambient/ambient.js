/* ambient.js: the little behaviour the components need. One file, no dependency, served from the
 * app's own origin (script-src 'self'); it writes no style attribute and no markup. Everything is
 * delegated from the document, so parts drawn later work without being wired.
 *
 *   data-amb-open="id"      opens the <dialog class="amb-sheet"> with that id
 *   data-amb-close          closes the sheet it is in; a tap on the scrim closes one too
 *   data-amb-copy="value"   copies that value (or, left empty, the .amb-plate__value inside) and says so in the toast, the element
 *                           that carries data-amb-toast; left empty inside an .amb-secret, only while its data-state is "full"
 *     data-amb-label="Account number"  names what was copied, where no .amb-plate__label inside does
 *   .amb-segment__opt       presses itself and releases its neighbours, then fires amb:change (detail.value: its value, or
 *                           its data-value where it has none; a filter's choice the same)
 *     data-amb-mood="name"  ...and takes the shell to that mood
 *   .amb-more               opens and closes the drawer named by aria-controls; with data-amb-less="Less" it says that while open
 *   .amb-table__toggle      a group row's button: a tap, a click, Enter or Space turns its aria-expanded, and the stylesheet hides or draws the part's rows
 *   .amb-filter             its pill (.amb-filter__btn) opens and closes its menu; a choice (.amb-filter__opt) presses
 *                           itself and releases the others, fires amb:change, closes the menu and puts its word
 *                           (.amb-filter__word) in the pill (.amb-filter__value). Escape and a tap elsewhere close it
 *   .amb-filter-row         filters that combine: a pill set to anything but its first choice carries data-amb-set,
 *                           and the row's Clear (.amb-filter-row__clear) is aria-disabled while none is (both read again
 *                           whenever the app draws or takes away anything inside a filter or the row); Clear presses
 *                           every filter's first choice, fires one amb:change (detail.clear: true) and says so
 *     data-amb-narrows="id [id]"  on a .amb-filter-row, a Filter or a Filters (.amb-segment--wrap), 0.7.57: it narrows by itself the
 *                           tables (each <tbody>'s tr[data-amb-tags]) and lists (each li[data-amb-tags]) those ids name. A
 *                           choice's data-amb-tag is one token ("" for All), a line's data-amb-tags its tokens, and the filters
 *                           of a row combine (a line shows when it holds every pressed tag). A line the choices leave out takes
 *                           hidden; a <tbody> left with no line takes hidden, its group row with it; a table or list left with
 *                           nothing shows its [data-amb-none] line. Each choice's .amb-segment__count is how many lines it would
 *                           leave with the other filters as they stand, and one that would leave none is aria-disabled. Read on
 *                           load and on every choice and Clear, before amb:change fires, and again when the app presses a
 *                           choice itself (aria-pressed) or draws or takes away lines in what it narrows; it says "4 of 11
 *                           shown". It reads a table or list the app draws after the row, or draws again, as it arrives. A
 *                           table or list whose lines change is taken out of the page while they are written (not one that
 *                           holds the focus), each scrolled box round it kept where it was. Without the script every line shows
 *   .amb-explain            a head that explains itself: its word (.amb-explain__btn) shows its line (.amb-explain__line)
 *                           on a tap, a click or the focus a key brings, never on a hover; a second tap, Escape, a tap
 *                           elsewhere and the focus leaving shut it, and one line is open at a time. In a wide table's
 *                           frame (.amb-wide) a head under the pinned column or past the frame's end is scrolled
 *                           clear first, and the line is held to the frame's own box (it never spans the row)
 *   .amb-msg__text[aria-controls]  a line of a thread whose words are a button, 0.7.60: a tap, a click, Enter or Space turns its
 *                           aria-expanded and the hidden of the acts it names (.amb-msg__acts), shutting any other line of that
 *                           thread first, and fires amb:line (bubbles; detail.open), so an app that draws its lines again can open
 *                           the same line; Escape shuts an open line, before the sheet it stands in, and gives the focus back to
 *                           its words. One line of a thread is open at a time. A voice note's bar (.amb-msg__voice-bar[aria-controls],
 *                           0.7.73) opens its line's acts the same way; the circle beside it that plays it is the app's. So does the
 *                           button last in words that hold a link (.amb-msg__open[aria-controls], 0.7.81); the links are the browser's own
 *   .amb-menu-at            a control and the menu it opens, 0.7.68: a tap or a click on the button that names the menu (aria-controls)
 *                           turns its aria-expanded and the menu's hidden, under the button or over it where the room under is short
 *                           (data-amb-up), toward the start where it would leave the screen (data-amb-flip); an act or a choice in it
 *                           (.amb-menu__item) shuts it once the app has heard the click, and so do Escape (the focus back on the button)
 *                           and a tap elsewhere. One menu is open at a time
 *     .amb-msg__acts        a line's acts are such a menu (0.7.68), placed the same way as the line opens or is drawn open, from the line;
 *                           a tap anywhere but the line shuts it (an act in it is the app's to answer, and the app shuts the line)
 *   .amb-msg [data-amb-to]  a quote that names the line it answers, and the act "Go to quote" beside it, 0.7.65: a tap or a
 *                           click on either brings that line (the id named, an .amb-msg of the same thread, drawn) into view,
 *                           gives its words the focus, shuts the line it came from and marks the line it lands on is-flash for
 *                           1.2 s. Where that line is not there (trimmed, taken away), a tap on the quote opens the acts as before
 *   .amb-sort               a head that sorts: a tap, a click, Enter or Space sets its th's aria-sort (ascending first, descending
 *     data-amb-sort="key"   first with data-amb-sort-first="descending", then each tap turns it), takes aria-sort off every other
 *                           head of that table, fires amb:sort on the table (bubbles; detail.key, detail.order) and says "Sorted by
 *                           Name, ascending". The app sorts its rows; nothing here moves one, unless the table says so (below).
 *                           A key's focus in a wide table's frame brings a head under the pinned column or past the frame's end
 *                           clear, as it does a head that explains
 *     data-amb-sort="self"  on the <table>, 0.7.57: the table sorts its own lines before amb:sort fires, each run of lines in its
 *                           <tbody> within itself (a group row, a subtotal and a none row stay where they stand; the <tfoot> stays
 *                           put), stably. A cell's data-amb-key is its key where present; else under a th.is-num head the figure
 *                           in its words (RM, commas and a minus read: RM 1,250.00, -RM 250.00), else a <time datetime> (a day
 *                           sorts by its ISO date), else its words by locale (A3 before A12). A key written as a number is
 *                           compared as one (-3 before -2 before 9 before 30); a figure's k or m multiplies it (MYR 1.4m);
 *                           a cell with no key, or words with no letter or digit (a dash), sorts last
 *   .amb-segment--slide     keeps its pressed part in view, and the one the keyboard is on, and marks the ends that are cut (data-amb-cut)
 *   .amb-drop               shows a file being dragged over it, and hands the files its input accepts to that input
 *   .amb-handle             fires amb:move (detail.by: -1 or 1) on the up and down arrow keys; so does a
 *     data-amb-move="-1|1"  click on anything that carries this. The app does the moving.
 *   .amb-deck               a deck: the right and left arrow keys go to the next slide and the one before
 *   .amb-contents           a document's contents: a link takes the reader to its section, and the
 *                           link of the section on screen carries aria-current
 *   .amb-stepper            data-amb-step="-1|1" takes its field one step down or up, held between the
 *                           field's min and max; at either end that control carries aria-disabled. A disabled field holds the
 *                           stepper still and marks both; a read-only one is walked by its controls, and by its
 *                           arrow keys where it carries data-amb-values, never typed. The marks are the script's own, read from the
 *                           field each time: a page holds a stepper by disabling its field, never by marking a control. With
 *     data-amb-values="a b c" on the field, the steps walk that list (any figures, in order) instead: to the
 *                           next value above the figure, or the last below it, so a typed figure between two
 *                           stands and the next step lands on a value; the up and down arrow keys walk it too.
 *                           Either way the field then fires input, change and amb:change (detail.value)
 *     data-amb-unit="%"     on the field, with an .amb-stepper__value in the head above (0.7.43): says its figure with its
 *                           unit as it moves, a step, a typed figure or the page opening, in that output and in the field's
 *                           aria-valuetext, as a slider's is, signed when min is below nought (+10%, \u22125%, 0%); a unit
 *                           that is a word stands a space after the figure (12 bags), a figure in the thousands takes
 *                           its comma (+1,250 bags), and money is never a unit (its code stands in the label)
 *   .amb-date               a date field with a day either way and Today inside its right edge (0.7.58, G25): a step
 *                           (.amb-date__step, data-amb-day="-1|1") moves the field's day by one (from today where it is
 *                           empty, as the Desk's did); .amb-date__today sets the device's own day; held between min and max. Either fires
 *                           input and change and says the day. A disabled or read-only field does nothing; the picker
 *                           and the field's own keys are the browser's
 *   .amb-input--code        a one-time code: spaces and hyphens in what is typed or pasted are taken out
 *   .amb-slider__input      with data-amb-unit="%" (or any unit, empty for none), says its figure as it moves: the
 *                           field's .amb-slider__value and the input's aria-valuetext, signed when the range runs
 *                           below nought (+30%, \u221230%). Without data-amb-unit the app says the figure itself
 *   time[data-amb-age]      says how long ago its datetime was (just now, 5 min ago, 2 hours ago, 3 days ago), again every
 *                           30 s and whenever the page is shown again; data-amb-age="plain" says how long (14 min). With
 *     data-amb-stale="30"   from that many minutes on its words end ", may be out of date" and <html> carries data-amb-aged
 *   [data-amb-keep]         a <details id> or a sheet with an id stays as it was left, open or shut, with the page's scroll and the sheet's,
 *                           when the page loads again in this tab within 15 minutes (a reload, or a page that refreshes itself)
 *
 * Nothing here waits on a transition or an animation ending: reduced motion sets both durations
 * to nothing, and a timer of nothing still fires. */
(function () {
  "use strict";
  if (self.Ambient && self.Ambient.toast) return;   /* loaded twice, every tap would be heard twice */
  var root = document.documentElement;

  /** A duration token in milliseconds, as the page has it now (0 under reduced motion). */
  function ms(name) {
    var v = getComputedStyle(root).getPropertyValue(name).trim(), n = parseFloat(v) || 0;
    return /ms$/.test(v) ? n : n * 1000;
  }

  /* ---- said aloud: a region that is always in the page, so a screen reader hears what a toast
     shows. While a sheet is open the page behind it cannot be reached, so the region is the one
     inside that sheet. The toast itself is for the eye and is hidden from the reader. ---- */
  function region(host) {
    for (var i = 0; i < host.children.length; i++) if (host.children[i].hasAttribute("data-amb-live")) return host.children[i];
    var live = document.createElement("div");
    live.className = "amb-vh";
    live.setAttribute("data-amb-live", "");
    live.setAttribute("role", "status");
    host.appendChild(live);
    return live;
  }
  /* the sheet on top, when sheets are stacked: the ones under it cannot be reached. The focus can
     only be in the top one, whatever the order in the markup; with no focus to go by, the last open. */
  function host() {
    var at = document.activeElement && document.activeElement.closest ? document.activeElement.closest("dialog[open]") : null;
    if (at) return at;
    var open = document.querySelectorAll("dialog[open]");
    return open.length ? open[open.length - 1] : document.body;
  }
  /* a region falls silent: nothing waiting to be written, nothing left written */
  function hush(live) {
    clearTimeout(live.ambSay);
    clearTimeout(live.ambSaid);
    live.ambNext = "";
    live.textContent = "";
  }
  function say(text) {
    var live = region(host());
    hush(live);
    /* emptied, then written a moment later, so the same words said twice are heard twice */
    live.ambNext = text;
    live.ambSay = setTimeout(function () { live.ambNext = ""; live.textContent = text; }, 60);
    /* said once, then gone: nobody reading on to the end of the page meets an old confirmation */
    live.ambSaid = setTimeout(function () { live.textContent = ""; }, 6000);
  }
  if (document.body) region(document.body); else document.addEventListener("DOMContentLoaded", function () { region(document.body); });

  /* ---- toast ---- */
  function toast(text, el) {
    say(text);
    el = el || document.querySelector("[data-amb-toast]");
    if (!el) return;
    (el.querySelector(".amb-toast__text") || el).textContent = text;
    /* a popover is shown again so it lands above a sheet opened since */
    if (el.hasAttribute("popover") && el.showPopover) {
      try { el.hidePopover(); } catch (e) { /* it was not open */ }
      try { el.showPopover(); } catch (e) { /* stay in the page */ }
    }
    el.classList.add("is-on");
    clearTimeout(el.ambToast);
    el.ambToast = setTimeout(function () {
      el.classList.remove("is-on");
      setTimeout(function () {
        if (el.classList.contains("is-on") || !el.hidePopover) return;
        try { el.hidePopover(); } catch (e) { /* already gone */ }
      }, ms("--amb-dur"));
    }, 2400);
  }

  /* ---- copy ---- */
  function legacyCopy(text) {
    var into = host(), ta = document.createElement("textarea"), had = document.activeElement;
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.className = "amb-vh";
    into.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
    into.removeChild(ta);
    /* the textarea took the focus to be read from: give it back, so a keyboard keeps its place */
    if (had && had.focus) had.focus();
    return ok ? Promise.resolve() : Promise.reject(new Error("copy refused"));
  }
  function copy(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(function () { return legacyCopy(text); });
    }
    return legacyCopy(text);
  }

  /* ---- mood and theme ---- */
  function mood(name, el) {
    el = el || root;
    if (el.getAttribute("data-mood") === name) return;
    el.classList.add("amb-glide");
    el.setAttribute("data-mood", name);
    if (self.ambientHour) self.ambientHour();   // a shell taken off slate turns with the hour again; one put on slate stops
    clearTimeout(el.ambGlide);
    el.ambGlide = setTimeout(function () {
      el.classList.remove("amb-glide");
      if (self.ambientHour) self.ambientHour();   // again once the glide ends, so theme-color reads the new mood's base
    }, ms("--amb-dur") * 2 + 60);
  }
  /** "light", "dark", or nothing to follow the device. */
  function theme(name, el) {
    el = el || root;
    if (name) el.setAttribute("data-theme", name); else el.removeAttribute("data-theme");
  }

  /* ---- a sheet opens: on a tap on what names it, and at start-up for a sheet the page kept open (0.7.54) ---- */
  function openSheet(sheet) {
    if (!sheet || !sheet.showModal || sheet.open) return;
    sheet.showModal();
    region(sheet);
    keepSave();
  }

  /* ---- clicks ---- */
  /* where the press began: a selection dragged out of a sheet ends on the scrim, and is no tap on it */
  var down = { on: null, x: 0, y: 0 };
  /* a tap elsewhere shuts an open line or menu here, as the press begins: a touch in WebKit on words that do not act
     sends no click, so the click below never hears it (0.7.37) */
  document.addEventListener("pointerdown", function (e) {
    down = { on: e.target, x: e.clientX, y: e.clientY, at: Date.now() };
    var t = e.target && e.target.closest ? e.target : null;
    if (t) { shutFilters(t.closest(".amb-filter")); shutLines(t.closest(".amb-explain")); shutMenus(t.closest(".amb-menu-at"), t); shutMsgsBut(t.closest(".amb-msg"), t); }
  }, true);

  document.addEventListener("click", function (e) {
    var t = e.target && e.target.closest ? e.target : null, el;
    if (!t) return;
    shutFilters(t.closest(".amb-filter"));
    if ((el = t.closest(".amb-explain__btn"))) {
      var ebox = el.closest(".amb-explain"), eline = ebox && ebox.querySelector(".amb-explain__line");
      if (eline) { if (eline.hidden) lineOpen(el); else shutLine(ebox); }
      return;
    }
    if ((el = t.closest(".amb-sort"))) { sortBy(el); return; }
    if ((el = t.closest(".amb-menu-at > [aria-controls]"))) { menuTurn(el); return; }
    if ((el = t.closest(".amb-menu-at > .amb-menu .amb-menu__item"))) { var mbox = el.closest(".amb-menu-at"); menuShut(mbox, mbox.contains(document.activeElement)); }
    if ((el = t.closest(".amb-msg [data-amb-to]")) && msgTo(el)) return;
    if ((el = t.closest(MSG_WORDS))) { msgActs(el); return; }

    if ((el = t.closest("[data-amb-open]"))) {
      openSheet(document.getElementById(el.getAttribute("data-amb-open")));
      return;
    }
    if ((el = t.closest("[data-amb-close]"))) {
      var inside = el.closest("dialog");
      if (inside) inside.close();
      return;
    }
    /* the scrim belongs to the dialog element, so a tap outside its box lands on the dialog itself */
    if (t.nodeName === "DIALOG" && t.classList.contains("amb-sheet")) {
      var r = t.getBoundingClientRect(), out = function (x, y) { return x < r.left || x > r.right || y < r.top || y > r.bottom; };
      if (out(e.clientX, e.clientY) && (down.on !== t ? !down.on : out(down.x, down.y))) t.close();
      return;
    }
    /* a contents link: to its section, in whatever scrolls it, with the focus so a keyboard reads
       on from there. Done here, not by the address, so it works where a page cannot change its own. */
    if ((el = t.closest(".amb-contents__link"))) {
      var to = document.getElementById((el.getAttribute("href") || "").slice(1));
      if (!to) return;
      e.preventDefault();
      to.setAttribute("tabindex", "-1");
      to.focus({ preventScroll: true });
      to.scrollIntoView();
      return;
    }
    if ((el = t.closest(".amb-peek__eye"))) { peek(el); return; }
    if ((el = t.closest(".amb-date__step, .amb-date__today"))) {
      var dbox = el.closest(".amb-date"), dfield = dbox && dbox.querySelector("input[type=date]");
      if (dfield && !dfield.disabled && !dfield.readOnly) dayTo(dfield, el.classList.contains("amb-date__today") ? null : (parseInt(el.getAttribute("data-amb-day"), 10) < 0 ? -1 : 1));
      return;
    }
    if ((el = t.closest("[data-amb-step]"))) {
      var box = el.closest(".amb-stepper"), field = box && box.querySelector("input");
      if (!field) return;
      bounds(box);
      if (el.getAttribute("aria-disabled") === "true") return;
      stepBy(field, parseFloat(el.getAttribute("data-amb-step")) < 0 ? -1 : 1);
      return;
    }
    if ((el = t.closest("[data-amb-move]"))) {
      el.dispatchEvent(new CustomEvent("amb:move", { bubbles: true, detail: { by: parseInt(el.getAttribute("data-amb-move"), 10) < 0 ? -1 : 1 } }));
      return;
    }
    if ((el = t.closest(".amb-filter__btn"))) {
      var fbox = el.closest(".amb-filter"), menu = fbox && fbox.querySelector(".amb-filter__menu");
      if (!menu) return;
      if (!menu.hidden) { shutFilter(fbox, false); return; }
      menu.removeAttribute("data-amb-up");
      menu.hidden = false;
      el.setAttribute("aria-expanded", "true");
      roomFor(el, menu);
      sideFor(fbox, menu);
      if (menu.scrollIntoView) menu.scrollIntoView({ block: "nearest" });
      var first = menu.querySelector('.amb-filter__opt[aria-pressed="true"]') || menu.querySelector('.amb-filter__opt:not([aria-disabled="true"])');
      if (first) first.focus();
      return;
    }
    if ((el = t.closest(".amb-filter-row__clear"))) {
      var row = el.closest(".amb-filter-row");
      if (!row || el.getAttribute("aria-disabled") === "true") return;
      var rboxes = row.querySelectorAll(".amb-filter");
      for (var q = 0; q < rboxes.length; q++) {
        var ropts = rboxes[q].querySelectorAll(".amb-filter__opt");
        for (var p = 0; p < ropts.length; p++) ropts[p].setAttribute("aria-pressed", p === 0 ? "true" : "false");
        sayFilter(rboxes[q]);
      }
      var cleared = row.hasAttribute("data-amb-narrows") ? narrow(row) : "";
      el.dispatchEvent(new CustomEvent("amb:change", { bubbles: true, detail: { value: "", clear: true } }));
      say(cleared ? "Filters cleared, " + cleared : "Filters cleared");
      return;
    }
    if ((el = t.closest(".amb-filter__opt"))) {
      if (el.getAttribute("aria-disabled") === "true") return;
      var box2 = el.closest(".amb-filter"), fopts = box2 ? box2.querySelectorAll(".amb-filter__opt") : [];
      for (var k = 0; k < fopts.length; k++) fopts[k].setAttribute("aria-pressed", fopts[k] === el ? "true" : "false");
      var narrowed = el.closest("[data-amb-narrows]"), left = narrowed ? narrow(narrowed) : "";
      el.dispatchEvent(new CustomEvent("amb:change", { bubbles: true, detail: { value: el.value || el.getAttribute("data-value") || "" } }));
      if (box2) { sayFilter(box2); shutFilter(box2, true); }
      if (left) say(left);
      return;
    }
    if ((el = t.closest(".amb-segment__opt"))) {
      if (el.getAttribute("aria-disabled") === "true") return;
      var seg = el.closest(".amb-segment"), opts = seg ? seg.querySelectorAll(".amb-segment__opt") : [];
      for (var i = 0; i < opts.length; i++) opts[i].setAttribute("aria-pressed", opts[i] === el ? "true" : "false");
      if (el.hasAttribute("data-amb-mood")) mood(el.getAttribute("data-amb-mood"), el.closest(".amb-shell") || root);
      var sleft = seg && seg.hasAttribute("data-amb-narrows") ? narrow(seg) : "";
      el.dispatchEvent(new CustomEvent("amb:change", { bubbles: true, detail: { value: el.value || el.getAttribute("data-value") || "" } }));
      if (sleft) say(sleft);
      return;
    }
    if ((el = t.closest(".amb-table__toggle"))) { el.setAttribute("aria-expanded", el.getAttribute("aria-expanded") === "true" ? "false" : "true"); return; }
    if ((el = t.closest(".amb-more[aria-controls]"))) {
      var box = document.getElementById(el.getAttribute("aria-controls")), open = el.getAttribute("aria-expanded") !== "true";
      el.setAttribute("aria-expanded", open ? "true" : "false");
      if (box) box.hidden = !open;
      if (el.hasAttribute("data-amb-less")) {
        if (!el.hasAttribute("data-amb-more")) el.setAttribute("data-amb-more", el.textContent);
        el.textContent = el.getAttribute(open ? "data-amb-less" : "data-amb-more");
      }
      return;
    }
    if ((el = t.closest("[data-amb-copy]")) && el.getAttribute("aria-disabled") !== "true") {
      var from = el.querySelector(".amb-plate__value") || el, name = el.querySelector(".amb-plate__label");
      var given = el.getAttribute("data-amb-copy"), secret = el.closest(".amb-secret");
      /* a secret that is not shown has only its dots on the page: never copy those and call it copied */
      if (!given && secret && secret.getAttribute("data-state") !== "full") return;
      var label = el.getAttribute("data-amb-label") || (name ? name.textContent.trim() : "Value");
      var row = el;
      copy(given || from.textContent.trim()).then(function () {
        row.classList.add("is-copied");
        setTimeout(function () { row.classList.remove("is-copied"); }, 1200);
        toast(label + " copied");
      }, function () { toast("Could not copy"); });
    }
  });

  /* a sheet that closes takes its last words with it, so it does not greet the next opening with
     them. Words still waiting to be written when it closed were never heard: say them where the
     reader now is. */
  /* the cap (0.7.9): a work screen marks its shell data-amb-moved once its hero has passed under the app bar, or,
     with no hero, once it or a pane of it that runs under the bar has moved; the stylesheet then draws what scrolls
     from the bar's middle down. Read on every scroll (in the capture phase, since a scroll does not bubble), and again
     on a resize, a page shown again, any hidden attribute changed, and load, so a mark never outlives its cause */
  function shown(el) { return el && el.getClientRects().length > 0; }
  function cap(sc) {
    var shell = sc && sc.parentElement, bar = shell && shell.querySelector(":scope > .amb-appbar");
    if (!shell || !sc.classList.contains("amb-screen--docked")) return;
    /* 0.7.32: a working shell with no app bar is marked once it or a pane has scrolled, so its clip keeps the safe area clear */
    if (!bar) {
      var off = sc.scrollTop > 4;
      [].forEach.call(sc.querySelectorAll(".amb-split--panes > .amb-stack"), function (s) { if (shown(s) && s.scrollTop > 4) off = true; });
      shell.toggleAttribute("data-amb-moved", off);
      return;
    }
    var foot = bar.getBoundingClientRect().bottom, hero = [].filter.call(sc.querySelectorAll(":scope > .amb-hero, :scope .amb-place:not([hidden]) > .amb-hero"), shown)[0];
    var moved = hero ? hero.getBoundingClientRect().bottom <= foot : sc.scrollTop > 4;
    [].forEach.call(sc.querySelectorAll(".amb-split--panes > .amb-stack"), function (s) { if (shown(s) && s.scrollTop > 4 && s.getBoundingClientRect().top < foot) moved = true; });
    shell.toggleAttribute("data-amb-moved", moved);
  }
  function caps() { [].forEach.call(document.querySelectorAll(".amb-shell > .amb-screen--docked"), cap); }
  document.addEventListener("scroll", function (e) {
    var el = e.target;
    cap(el && el.classList && el.classList.contains("amb-screen") ? el : el && el.closest && el.closest(".amb-screen"));
  }, true);
  window.addEventListener("resize", caps);
  window.addEventListener("pageshow", caps);
  new MutationObserver(caps).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ["hidden"] });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", caps); else caps();
  document.addEventListener("close", function (e) {
    var live = e.target && e.target.nodeName === "DIALOG" ? e.target.querySelector(":scope > [data-amb-live]") : null;
    if (!live) return;
    var unsaid = live.ambNext;
    hush(live);
    if (unsaid) say(unsaid);
  }, true);

  /* ---- a filter's menu (0.7.32): shut by a choice, by Escape and by a tap anywhere else; the pill always names the
     pressed choice, whoever pressed it ---- */
  function sayFilter(box) {
    var val = box.querySelector(".amb-filter__value"), on = box.querySelector('.amb-filter__opt[aria-pressed="true"]');
    if (!val) return;
    var word = on ? (on.querySelector(".amb-filter__word") || on).textContent.trim() : "";
    if (val.textContent !== word) val.textContent = word;
    var first = box.querySelector(".amb-filter__opt"), btn = box.querySelector(".amb-filter__btn"), row = box.closest(".amb-filter-row");
    if (!row || !btn) return;
    if (on && on !== first) { if (!btn.hasAttribute("data-amb-set")) btn.setAttribute("data-amb-set", ""); }
    else if (btn.hasAttribute("data-amb-set")) btn.removeAttribute("data-amb-set");
    rowSync(row);
  }
  /* a row's Clear is live while one of its filters is set, and dimmed while none is */
  function rowSync(row) {
    var clear = row.querySelector(".amb-filter-row__clear");
    if (!clear) return;
    var any = row.querySelector(".amb-filter__btn[data-amb-set]") ? "false" : "true";
    if (clear.getAttribute("aria-disabled") !== any) clear.setAttribute("aria-disabled", any);
  }
  /* ---- filters that narrow by themselves (0.7.57): a row of filters (or a Filters) with data-amb-narrows hides the lines of the tables
     and lists it names that its pressed choices do not hold, and counts each choice with the other filters as they stand. A <tbody>
     left with no line hides whole, its group row with it; a table or list left with nothing shows its [data-amb-none] line. Only
     attributes and the counts' words are written, and each only when it differs, so the observer below never loops ---- */
  /* the filters a narrowing element holds: a Filter alone (0.7.57, the review) or a Filters is its own one set, a row each of its Filters */
  function narrowSets(el) { return el.matches(".amb-segment, .amb-filter") ? [el] : [].slice.call(el.querySelectorAll(".amb-filter")); }
  function narrowOpts(set) { return [].filter.call(set.querySelectorAll(".amb-filter__opt, .amb-segment__opt"), function (o) { return o.hasAttribute("data-amb-tag"); }); }
  function tagOf(o) { return (o.getAttribute("data-amb-tag") || "").trim(); }
  function narrowLines(t) { return [].slice.call(t.querySelectorAll(t.tagName === "TABLE" ? ":scope > tbody > tr[data-amb-tags]" : ":scope > li[data-amb-tags]")); }
  function narrow(el) {
    var sets = narrowSets(el), lines = [], shown = 0;
    var on = sets.map(function (s) { var p = narrowOpts(s).filter(function (o) { return o.getAttribute("aria-pressed") === "true"; })[0]; return p ? tagOf(p) : ""; });
    var holds = function (tags, want) { return want.every(function (g) { return !g || tags.indexOf(g) >= 0; }); };
    (el.getAttribute("data-amb-narrows") || "").trim().split(/\s+/).forEach(function (id) {
      var t = id && document.getElementById(id);
      if (!t) return;
      var left = 0, mine = narrowLines(t).map(function (ln) { var tags = ln.getAttribute("data-amb-tags").trim().split(/\s+/); return { ln: ln, tags: tags, ok: holds(tags, on) }; });
      /* where a line changes, the table or list is taken out of the page while it is written and put back where it stood: lines hidden one
         by one in place cost WebKit 2 s for 500 in a bare page and 19 s in the specimen (0.7.57, the review). Every box round it that is
         scrolled keeps its place (WebKit put a wide frame back at its start), and where the focus is in it, it stays in the page, so a
         field being written in hears no blur */
      var par = !t.contains(document.activeElement) && mine.some(function (m) { return m.ln.hidden !== !m.ok; }) ? t.parentNode : null, nx = par ? t.nextSibling : null, kept = [];
      for (var sc = par; sc && sc.nodeType === 1; sc = sc.parentNode) if (sc.scrollLeft || sc.scrollTop) kept.push([sc, sc.scrollLeft, sc.scrollTop]);
      if (par) par.removeChild(t);
      mine.forEach(function (m) {
        if (m.ln.hidden !== !m.ok) m.ln.hidden = !m.ok;
        if (m.ok) left++;
        lines.push(m.tags);
      });
      shown += left;
      if (t.tagName === "TABLE") [].forEach.call(t.tBodies, function (tb) {
        var own = [].filter.call(tb.rows, function (r) { return r.hasAttribute("data-amb-tags"); });
        if (!own.length || tb.hasAttribute("data-amb-none")) return;
        var gone = !own.some(function (r) { return !r.hidden; });
        if (tb.hidden !== gone) tb.hidden = gone;
      });
      var none = t.querySelector(t.tagName === "TABLE" ? ":scope > tbody[data-amb-none]" : ":scope > [data-amb-none]");
      if (none && none.hidden !== left > 0) none.hidden = left > 0;
      /* put back before what stood after it, or last where that has gone (a custom element in a line may take it away as it leaves the
         page); counted only once it is back, so a put-back that fails leaves no count to swallow the app's next one */
      if (par) { par.insertBefore(t, nx && nx.parentNode === par ? nx : null); t.ambBack = (t.ambBack || 0) + 1; kept.forEach(function (k) { if (k[0].scrollLeft !== k[1]) k[0].scrollLeft = k[1]; if (k[0].scrollTop !== k[2]) k[0].scrollTop = k[2]; }); }
    });
    sets.forEach(function (s, i) {
      narrowOpts(s).forEach(function (o) {
        var want = on.slice(), n = 0, c = o.querySelector(".amb-segment__count");
        want[i] = tagOf(o);
        lines.forEach(function (tags) { if (holds(tags, want)) n++; });
        if (c && c.textContent !== commaed(n)) c.textContent = commaed(n);
        if (!n && o.getAttribute("aria-pressed") !== "true") { if (o.getAttribute("aria-disabled") !== "true") o.setAttribute("aria-disabled", "true"); }
        else if (o.getAttribute("aria-disabled") === "true") o.removeAttribute("aria-disabled");
      });
    });
    return shown + " of " + lines.length + " shown";
  }
  /* the room at the side: a menu opens from its pill's start (from its end with amb-filter--end). One that would leave
     what holds it opens the other way when the room is there; in a row where neither side holds it, it spans the row */
  function sideFor(box, menu) {
    menu.removeAttribute("data-amb-end");
    menu.removeAttribute("data-amb-start");
    menu.removeAttribute("data-amb-span");
    var w = menu.getBoundingClientRect().width, b = box.getBoundingClientRect(), left = 0, right = document.documentElement.clientWidth, n = box.parentElement;
    for (; n && n !== document.body; n = n.parentElement) {
      var o = getComputedStyle(n).overflowX;
      if (o !== "visible") { var r = n.getBoundingClientRect(); left = Math.max(left, r.left); right = Math.min(right, r.right); break; }
    }
    var end = box.classList.contains("amb-filter--end"), fromStart = b.left + w <= right + 0.5, fromEnd = b.right - w >= left - 0.5;
    if (end ? fromEnd : fromStart) return;
    if (end ? fromStart : fromEnd) menu.setAttribute(end ? "data-amb-start" : "data-amb-end", "");
    else if (box.closest(".amb-filter-row")) {
      /* a menu that spans its row hangs from the row, not the pill, so the room above and below is read again from the row */
      menu.setAttribute("data-amb-span", "");
      menu.removeAttribute("data-amb-up");
      roomFor(box.closest(".amb-filter-row"), menu);
    }
  }
  /* the room under the pill: to the foot of what scrolls it, the window, or a dock standing under it */
  function roomFor(btn, menu) {
    var b = btn.getBoundingClientRect(), lim = window.innerHeight, top = 0, n = btn.parentElement;
    for (; n && n !== document.body; n = n.parentElement) {
      var o = getComputedStyle(n).overflowY;
      if (o === "auto" || o === "scroll") { var r = n.getBoundingClientRect(); lim = Math.min(lim, r.bottom); top = Math.max(top, r.top); break; }
    }
    var dock = document.querySelector(".amb-dock");
    if (dock && shown(dock)) { var d = dock.getBoundingClientRect(); if (d.top > b.bottom && d.left < b.right && d.right > b.left) lim = Math.min(lim, d.top); }
    var need = menu.getBoundingClientRect().height + 8, below = lim - b.bottom, above = b.top - top;
    /* upward only where the whole menu fits above; else downward, and the opener brings it into view */
    if (below < need && above >= need) menu.setAttribute("data-amb-up", "");
  }
  function shutFilter(box, back) {
    var menu = box.querySelector(".amb-filter__menu"), btn = box.querySelector(".amb-filter__btn");
    if (!menu || menu.hidden) return;
    menu.hidden = true;
    if (btn) { btn.setAttribute("aria-expanded", "false"); if (back) btn.focus({ preventScroll: true }); }
  }
  function shutFilters(keep) {
    var open = document.querySelectorAll(".amb-filter__menu:not([hidden])");
    for (var i = 0; i < open.length; i++) { var box = open[i].closest(".amb-filter"); if (box && box !== keep) shutFilter(box, false); }
  }
  /* the focus leaving the filter shuts it; a tap inside it (down within the moment) is the filter's own, and keeps it open for its click */
  document.addEventListener("focusout", function (e) {
    var box = e.target && e.target.closest ? e.target.closest(".amb-filter") : null;
    if (!box || (e.relatedTarget && box.contains(e.relatedTarget))) return;
    if (down.on && box.contains(down.on) && Date.now() - (down.at || 0) < 800) return;
    shutFilter(box, false);
  });
  /* the arrow keys walk its choices, Home and End go to the ends; a dimmed choice is passed over */
  document.addEventListener("keydown", function (e) {
    var menu = e.target && e.target.closest ? e.target.closest(".amb-filter__menu") : null;
    if (!menu || ["ArrowDown", "ArrowUp", "Home", "End"].indexOf(e.key) < 0) return;
    var opts = [].slice.call(menu.querySelectorAll(".amb-filter__opt")), n = opts.length, live = function (o) { return o.getAttribute("aria-disabled") !== "true"; };
    if (!opts.some(live)) return;
    var by = e.key === "ArrowDown" || e.key === "Home" ? 1 : -1, at = e.key === "Home" ? n - 1 : e.key === "End" ? 0 : opts.indexOf(document.activeElement);
    if (at < 0) at = by > 0 ? n - 1 : 0;
    do at = (at + by + n) % n; while (!live(opts[at]));
    e.preventDefault();
    opts[at].focus();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    var box = e.target && e.target.closest ? e.target.closest(".amb-filter") : null;
    if (box && box.querySelector(".amb-filter__menu:not([hidden])")) { e.preventDefault(); shutFilter(box, true); }
    else shutFilters(null);
  });

  /* ---- a head that explains itself (0.7.37, G3): its word shows its line on a tap, a click or the focus a key brings,
     never on a hover; a second tap, Escape, a tap elsewhere and the focus leaving shut it. One line is open at a time ---- */
  function lineOpen(btn) {
    var box = btn.closest(".amb-explain"), line = box && box.querySelector(".amb-explain__line");
    if (!line || !line.hidden) return;
    shutLines(box);
    frameClear(box);
    line.removeAttribute("data-amb-end");
    line.removeAttribute("data-amb-start");
    line.removeAttribute("data-amb-span");
    line.removeAttribute("data-amb-fit");
    line.removeAttribute("data-amb-up");
    line.hidden = false;
    btn.setAttribute("aria-expanded", "true");
    lineSide(box, line);
    /* the room under it: to the foot of what scrolls it, the window, or a dock under it; short there and not above, it
       opens upward, and what is left out of sight is brought in. A line with no offset parent (null where nothing is laid
       out) is read from its button, and stands as though hung from its head */
    roomFor(line.offsetParent && line.offsetParent !== box ? line.offsetParent : btn, line);
    lineInto(box, line);
  }
  /* what scrolls an element up and down: the nearest ancestor that scrolls vertically, else the page */
  function vScroller(el) {
    for (var n = el.parentElement; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
      var o = getComputedStyle(n).overflowY;
      if (o === "auto" || o === "scroll") return n;
    }
    return document.scrollingElement;
  }
  /* the open line brought into view. In a wide table's frame the sideways scroll is the point, so the browser's own call; anywhere else
     only the nearest vertical scroller moves, by its scrollTop, holding its scroll-padding as the browser's call does: scrollIntoView also
     scrolls an overflow-x: hidden screen sideways (94px at 390 with the text at 200%, left there once the line shut; the review's L1, 0.7.40) */
  function lineInto(box, line) {
    if (box.closest(".amb-wide")) { if (line.scrollIntoView) line.scrollIntoView({ block: "nearest" }); return; }
    var sc = vScroller(line);
    if (!sc) return;
    var cs = getComputedStyle(sc), r = line.getBoundingClientRect(), s = sc === document.scrollingElement ? { top: 0, bottom: window.innerHeight } : sc.getBoundingClientRect();
    var top = s.top + (parseFloat(cs.scrollPaddingTop) || 0), bottom = s.bottom - (parseFloat(cs.scrollPaddingBottom) || 0);
    if ((r.top >= top && r.bottom <= bottom) || (r.top < top && r.bottom > bottom)) return;
    sc.scrollTop += r.bottom > bottom ? Math.min(r.bottom - bottom, r.top - top) : r.top - top;
  }
  /* ---- a head that sorts (0.7.40, G2): its th takes aria-sort (ascending, descending, then back; a head with
     data-amb-sort-first="descending" begins descending), every other head of the table loses it, and the table hears
     amb:sort with the key and the order. The app sorts its rows and may draw them again: aria-sort is already set ---- */
  function sortBy(btn) {
    var th = btn.closest("th"), table = th && th.closest("table"), key = btn.getAttribute("data-amb-sort");
    if (!table || !key) return;
    var now = th.getAttribute("aria-sort"), first = btn.getAttribute("data-amb-sort-first") === "descending" ? "descending" : "ascending";
    var order = now === "ascending" ? "descending" : now === "descending" ? "ascending" : first, heads = table.querySelectorAll("th[aria-sort]");
    for (var i = 0; i < heads.length; i++) if (heads[i] !== th) heads[i].removeAttribute("aria-sort");
    th.setAttribute("aria-sort", order);
    if (table.getAttribute("data-amb-sort") === "self") selfSort(table, th, order);
    table.dispatchEvent(new CustomEvent("amb:sort", { bubbles: true, detail: { key: key, order: order } }));
    say("Sorted by " + btn.textContent.replace(/\s+/g, " ").trim() + ", " + order);
  }
  /* ---- a table that sorts itself (0.7.57): data-amb-sort="self" on the table. Each run of lines between a <tbody>'s group row, subtotal
     or none row is put in order within itself, so a part keeps its lines and the <tfoot> stays put. The key: a cell's data-amb-key where
     it has one; else, under a th.is-num head, the figure in its words (RM 1,250.00, -RM 250.00, (250.00)); else a <time datetime>; else
     its words, by locale with the digits in a word read as a number (A3 before A12). Equal keys keep their order; no key sorts last ---- */
  function colOf(th) { var c = 0, cells = th.parentNode.cells; for (var i = 0; i < cells.length && cells[i] !== th; i++) c += cells[i].colSpan || 1; return c; }
  function cellAt(tr, col) { for (var i = 0, c = 0; i < tr.cells.length && c <= col; c += tr.cells[i].colSpan || 1, i++) if (c === col) return tr.cells[i]; return null; }
  function figureOf(s) {
    var m = /\d[\d,]*(?:\.\d+)?/.exec(s);
    if (!m) return NaN;
    var n = parseFloat(m[0].replace(/,/g, "")), x = /^([km])(?![a-z])/i.exec(s.slice(m.index + m[0].length));
    if (x) n *= x[1].toLowerCase() === "k" ? 1e3 : 1e6;
    return /[-−(]/.test(s.slice(0, m.index)) ? -n : n;
  }
  /* a key written as a number (data-amb-key="-3") is compared as one; words with no letter or digit (a dash for nothing) are no key */
  function keyNum(k) { return /^[-−]?\d+(?:\.\d+)?$/.test(k) ? parseFloat(k.replace("−", "-")) : NaN; }
  var WORDY = (function () { try { return new RegExp("[\\p{L}\\p{N}]", "u"); } catch (e) { return /[0-9A-Za-z\u00AA-\u02AF\u0370-\u1FFF\u2C00-\uD7FF\uF900-\uFFDC]/; } })();
  function sortKey(cell, num) {
    if (!cell) return null;
    var k = cell.getAttribute("data-amb-key"), t = k === null && !num ? cell.querySelector("time[datetime]") : null, n;
    if (t) k = t.getAttribute("datetime");
    if (num) { n = k !== null ? parseFloat(k) : figureOf(cell.textContent); return isNaN(n) ? null : { n: n }; }
    if (k !== null) return { k: k };
    k = cell.textContent.replace(/\s+/g, " ").trim();
    return WORDY.test(k) ? { w: k } : null;
  }
  function keyCmp(a, b) {
    if (a.n !== undefined && b.n !== undefined) return a.n - b.n;
    if (a.k !== undefined && b.k !== undefined) { var x = keyNum(a.k), y = keyNum(b.k); return !isNaN(x) && !isNaN(y) ? x - y : a.k < b.k ? -1 : a.k > b.k ? 1 : 0; }
    return String(a.k !== undefined ? a.k : a.w).localeCompare(String(b.k !== undefined ? b.k : b.w), undefined, { numeric: true });
  }
  function selfSort(table, th, order) {
    var col = colOf(th), num = th.classList.contains("is-num"), dir = order === "descending" ? -1 : 1, act = document.activeElement;
    if (!act || !table.contains(act) || !act.closest("tbody")) act = null;
    [].forEach.call(table.tBodies, function (tb) {
      var out = [], run = [];
      var flush = function () {
        run.map(function (r, i) { return { r: r, i: i, k: sortKey(cellAt(r, col), num) }; }).sort(function (a, b) {
          if (!a.k || !b.k) return a.k ? -1 : b.k ? 1 : a.i - b.i;
          return dir * keyCmp(a.k, b.k) || a.i - b.i;
        }).forEach(function (x) { out.push(x.r); });
        run = [];
      };
      [].forEach.call(tb.rows, function (r) {
        if (r.classList.contains("amb-table__group") || r.classList.contains("amb-table__subtotal") || r.classList.contains("amb-table__none")) { flush(); out.push(r); }
        else run.push(r);
      });
      flush();
      /* the lines go back in one fragment, one change to the page however many move (500 in Edge: 122 ms one by one, 37 at once, the
         review's measure), and only where the order changed; a control in a line is given its focus back */
      if (out.some(function (r, i) { return tb.rows[i] !== r; })) { var frag = document.createDocumentFragment(); out.forEach(function (r) { frag.appendChild(r); }); tb.appendChild(frag); }
    });
    if (act && document.activeElement !== act && act.focus) act.focus({ preventScroll: true });
  }
  /* in a wide table's frame (0.7.38, G1) a head partly under the pinned column, or past the frame's end, is brought clear of
     both before its line opens, the frame scrolled just enough and at once; the pinned head needs nothing */
  function frameClear(box) {
    var frame = box.closest(".amb-wide"), th = box.closest("th"), pin = frame && frame.querySelector("thead > tr > :first-child");
    if (!frame || !th || !pin || th === pin || frame.scrollWidth <= frame.clientWidth + 1) return;
    var f = frame.getBoundingClientRect(), p = pin.getBoundingClientRect(), h = th.getBoundingClientRect(), to = frame.scrollLeft;
    if (h.left < p.right) to -= p.right - h.left;
    else if (h.right > f.right) to += h.right - f.right;
    if (to === frame.scrollLeft) return;
    if (frame.scrollTo) frame.scrollTo({ left: to, behavior: "auto" }); else frame.scrollLeft = to;
  }
  function shutLine(box) {
    var line = box.querySelector(".amb-explain__line"), btn = box.querySelector(".amb-explain__btn");
    if (!line || line.hidden) return;
    line.hidden = true;
    if (btn) btn.setAttribute("aria-expanded", "false");
  }
  function shutLines(keep) {
    var open = document.querySelectorAll(".amb-explain__line:not([hidden])");
    for (var i = 0; i < open.length; i++) { var box = open[i].closest(".amb-explain"); if (box && box !== keep) shutLine(box); }
  }
  /* a line hangs from its head's start (from its end in a column of figures); one that would leave what holds it turns
     to the other side where that side has the room, and where neither side has it, it spans the table's head row (in a wide
     table's frame, which holds the line to its own box, it hangs from its head's start and the scroll into view at the end of
     lineOpen brings it in: the open line is part of the frame's scroll, and the stylesheet holds it to the frame less the pinned
     column and the head's own padding, so it fits against the pinned column; the review's M2). A line that spans a stacked
     table's key hangs from the key, and stays. In a long table (0.7.40, G4) the head is sticky, so the head and not the row is
     the line's containing block and a line cannot span: one that fits neither side narrows (data-amb-fit, 11rem) and keeps its
     side, or takes the other, where that holds it */
  function lineSide(box, line) {
    if (line.offsetParent && line.offsetParent !== box) return;
    var m = line.getBoundingClientRect(), b = box.getBoundingClientRect(), left = 0, right = document.documentElement.clientWidth, n = box.parentElement;
    for (; n && n !== document.body; n = n.parentElement) {
      if (getComputedStyle(n).overflowX !== "visible") { var r = n.getBoundingClientRect(); left = Math.max(left, r.left); right = Math.min(right, r.right); break; }
    }
    var end = Math.abs(m.left - b.left) > 0.5, fromStart = b.left + m.width <= right + 0.5, fromEnd = b.right - m.width >= left - 0.5;
    if (end ? fromEnd : fromStart) return;
    if (end ? fromStart : fromEnd) { line.setAttribute(end ? "data-amb-start" : "data-amb-end", ""); return; }
    if (box.closest(".amb-wide")) { line.setAttribute("data-amb-start", ""); return; }
    if (!box.closest(".amb-table--long")) { line.setAttribute("data-amb-span", ""); return; }
    line.setAttribute("data-amb-fit", "");
    m = line.getBoundingClientRect();
    fromStart = b.left + m.width <= right + 0.5; fromEnd = b.right - m.width >= left - 0.5;
    if (!(end ? fromEnd : fromStart) && (end ? fromStart : fromEnd)) line.setAttribute(end ? "data-amb-start" : "data-amb-end", "");
  }
  /* a control the keyboard takes to in a long table's lines (0.7.40, G4) comes to rest below the head: scroll-margin gives it the room,
     and where a browser's focus ignores the margin (WebKit's does) the scroll is asked for, honouring it. A click's focus is left alone.
     The margin is the head's room only where the scroller holds the room above the head in its own scroll-padding (a docked screen, a
     pane); a plain screen under a bar has none, and a head taller than the margin (a larger text) is taller than the room, so a control
     could end wholly under the stuck head and count as in view (the review's H1, 0.7.40). One frame later the head's cell and the control
     are measured, and the nearest vertical scroller is moved up by what the control still lacks of 8px clear below the head, in whole
     pixels (a scroll offset that rounds to the pixel left 7.5px) */
  function headClear(t) {
    var table = t.closest(".amb-table--long"), th = table && table.tHead && table.tHead.rows[0] && table.tHead.rows[0].cells[0];
    if (!th || document.activeElement !== t) return;
    var lack = th.getBoundingClientRect().bottom + 8 - t.getBoundingClientRect().top, sc = vScroller(t);
    if (lack > 0 && sc) sc.scrollTop -= Math.ceil(lack);
  }
  document.addEventListener("focusin", function (e) {
    var t = e.target, key = false;
    if (!t || !t.closest || !t.scrollIntoView || !t.closest(".amb-table--long > tbody")) return;
    try { key = t.matches(":focus-visible"); } catch (x) { key = false; }
    /* a text field is :focus-visible on a click too: a press in its own line just before is a pointer's focus, left alone (the review's L1 of 0.7.40) */
    if (key && down.on && t.closest("tr").contains(down.on) && Date.now() - (down.at || 0) < 800) key = false;
    if (!key) return;
    t.scrollIntoView({ block: "nearest" });
    if (window.requestAnimationFrame) window.requestAnimationFrame(function () { headClear(t); });
  });
  /* the focus a key brings opens it (a tap's or a click's focus does not, so the click itself opens it once); the
     focus leaving shuts it, but a tap on its own line, which moves the focus to nothing, keeps it */
  document.addEventListener("focusin", function (e) {
    var t = e.target, key = false;
    if (!t || !t.matches || !t.matches(".amb-explain__btn, .amb-sort")) return;
    try { key = t.matches(":focus-visible"); } catch (x) { key = false; }
    if (key) { if (t.matches(".amb-sort")) frameClear(t); else lineOpen(t); }
  });
  document.addEventListener("focusout", function (e) {
    var box = e.target && e.target.closest ? e.target.closest(".amb-explain") : null;
    if (!box || (e.relatedTarget && box.contains(e.relatedTarget))) return;
    if (!e.relatedTarget && down.on && box.contains(down.on) && Date.now() - (down.at || 0) < 800) return;
    shutLine(box);
  });
  /* Escape shuts an open line before anything else, a sheet it stands in included; a line left open behind the sheet on
     top is shut too, and the Escape still reaches that sheet */
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    var open = document.querySelectorAll(".amb-explain__line:not([hidden])"), top = host(), mine = false;
    if (!open.length) return;
    for (var i = 0; i < open.length; i++) if (top === document.body ? !open[i].closest("dialog[open]") : top.contains(open[i])) mine = true;
    shutLines(null);
    if (mine) e.preventDefault();
  });

  /* ---- a line of a thread that opens its acts (0.7.60): its words are a button naming the acts under it. One line of a
     thread is open at a time; the app keeps which by amb:line, since it draws its lines again as they change ---- */
  /* 0.7.73: a voice note's bar (its length, beside the circle that plays it) opens its line's acts as a line's words do */
  /* 0.7.81: a line whose words hold a link keeps them a paragraph, and a button last in it (.amb-msg__open) opens the acts the same way */
  var MSG_WORDS = ".amb-msg__text[aria-controls], .amb-msg__voice-bar[aria-controls], .amb-msg__open[aria-controls]";
  var MSG_OPEN = MSG_WORDS.replace(/\[aria-controls\]/g, '[aria-controls][aria-expanded="true"]');
  function msgActs(btn, open) {
    var acts = document.getElementById(btn.getAttribute("aria-controls"));
    if (!acts) return;
    var on = open === undefined ? btn.getAttribute("aria-expanded") !== "true" : !!open;
    if ((btn.getAttribute("aria-expanded") === "true") === on && acts.hidden === !on) return;
    if (on) { shutMsgs(btn.closest(".amb-thread"), btn); shutMenus(null, btn); }
    btn.setAttribute("aria-expanded", on ? "true" : "false");
    acts.hidden = !on;
    if (on) menuPlace(btn.closest(".amb-msg") || btn, acts);
    btn.dispatchEvent(new CustomEvent("amb:line", { bubbles: true, detail: { open: on } }));
  }
  function shutMsgs(scope, but) {
    var open = (scope || document).querySelectorAll(MSG_OPEN);
    for (var i = 0; i < open.length; i++) if (open[i] !== but) msgActs(open[i], false);
  }
  /* 0.7.68: a tap anywhere but an open line shuts it, as it shuts a menu: its acts float over the thread now, so a tap beside them is a
     tap away from them */
  function shutMsgsBut(keep, from) {
    var open = document.querySelectorAll(MSG_OPEN);
    for (var i = 0; i < open.length; i++) if ((!keep || !keep.contains(open[i])) && sameLayer(open[i], from)) msgActs(open[i], false);
  }
  /* a tap shuts only what stands in its own layer: a tap in a sheet leaves a line or a menu behind it open, since an act there may have
     opened that sheet and takes the focus back when it shuts */
  function sameLayer(x, from) {
    if (!from) return true;
    var d = from.closest("dialog[open]");
    return d ? d.contains(x) : !x.closest("dialog[open]");
  }
  /* ---- a menu (0.7.68): a control's list of acts or choices, floating over the page. Placed as it opens, from its control (a line of a
     thread for its acts): under it, or over it where the room under it is short and the room over it is not (to the foot of what scrolls
     it, less a dock, a pinned foot or a box to write in standing under it, and from the head of that room, less a thread's pinned head or
     an app bar over it); where neither side holds it, what scrolls it moves until it does (a menu the page draws open moves nothing); turned
     toward the other side where it would leave the screen at its side; one opened from a box to write in stands over it where it can.
     Nothing here sets a size or a style ---- */
  function menuPlace(at, menu, still) {
    if (!menu || menu.hidden) return;
    menu.removeAttribute("data-amb-up");
    menu.removeAttribute("data-amb-flip");
    var g = menuRoom(at, null), m = menu.getBoundingClientRect(), need = m.height + 8;
    /* a menu drawn open where its control stands out of sight has no room on the screen to read: it reads its own place instead */
    if (still && (g.a.bottom <= g.top || g.a.top >= g.lim)) g = menuFlow(at);
    var below = g.lim - g.a.bottom, above = g.a.top - g.top;
    /* 0.7.72: a menu opened from a box to write in (what the box attaches) stands over it where the room over holds it: the box is the foot
       of a conversation, and under it the menu would cover the page's foot or run past the dock (Telegram's place) */
    var inBox = !!at.closest(".amb-compose");
    if (inBox ? above >= need || (below < need && above > below) : below < need && above > below) menu.setAttribute("data-amb-up", "");
    if (!still && below < need && above < need) menuInto(at, menu);
    var right = document.documentElement.clientWidth;
    m = menu.getBoundingClientRect();
    if (m.right > right + 0.5 || m.left < -0.5) {
      var off = Math.max(m.right - right, -m.left);
      menu.setAttribute("data-amb-flip", "");
      var f = menu.getBoundingClientRect();
      if (Math.max(f.right - right, -f.left) >= off) menu.removeAttribute("data-amb-flip");
    }
  }
  /* the room a control has in its own place, read where it stands out of sight: under it, to a box after it (what floats, a dock, a bar or a
     held head, stands nowhere in particular to a control out of sight, so only the box under it bounds the room, and nothing over it) */
  function menuFlow(at) {
    var a = at.getBoundingClientRect(), lim = Infinity, under = document.querySelectorAll(".amb-compose");
    for (var i = 0; i < under.length; i++) {
      var b = under[i].getBoundingClientRect();
      if (!under[i].contains(at) && under[i].getClientRects().length && b.top > a.top + 1 && b.top < lim) lim = b.top;
    }
    return { a: a, lim: lim, top: -Infinity };
  }
  /* the room a menu has round its control: from the head of what scrolls it (less a thread's pinned head or an app bar over the control) to
     its foot (less a dock, a pinned foot or a box under the control). Given the scroller, what moves with its scroll is no bound. A menu
     stands over a thread's head (it is drawn over it), so tm is the room's top for a menu that may: the app bar's foot alone */
  function menuRoom(at, sc) {
    var a = at.getBoundingClientRect(), lim = window.innerHeight, top = 0, tm, n = at.parentElement, i;
    for (; n && n !== document.body; n = n.parentElement) {
      var oy = getComputedStyle(n).overflowY;
      if (oy === "auto" || oy === "scroll") { var r = n.getBoundingClientRect(); lim = Math.min(lim, r.bottom); top = Math.max(top, r.top); break; }
    }
    var under = document.querySelectorAll(".amb-dock, .amb-foot, .amb-compose");
    for (i = 0; i < under.length; i++) {
      var u = under[i];
      if (u.contains(at) || (sc && rides(u, sc))) continue;
      var b = u.getBoundingClientRect();
      if (b.top > a.top + 1 && b.top < lim && b.left < a.right && b.right > a.left) lim = b.top;
    }
    tm = top;
    var over = document.querySelectorAll(".amb-thread__head, .amb-appbar");
    for (i = 0; i < over.length; i++) {
      var v = over[i];
      if (v.contains(at) || (sc && rides(v, sc)) || !pinned(v)) continue;
      var h = v.getBoundingClientRect();
      if (h.bottom < a.bottom - 1 && h.bottom > top) top = h.bottom;
      if (h.bottom < a.bottom - 1 && h.bottom > tm && !v.classList.contains("amb-thread__head")) tm = h.bottom;
    }
    return { a: a, lim: lim, top: top, tm: tm };
  }
  /* a sticky head floats over what it scrolls only once it is held at its place; before that it stands in the flow above its thread, and a
     menu may stand over it. A sticky box is held from the content edge of what scrolls it */
  function pinned(v) {
    var cs = getComputedStyle(v);
    if (cs.position !== "sticky") return true;
    var sc = vScroller(v), doc = sc === document.scrollingElement, ss = getComputedStyle(sc);
    var at = (doc ? 0 : sc.getBoundingClientRect().top + (parseFloat(ss.borderTopWidth) || 0) + (parseFloat(ss.paddingTop) || 0)) + (parseFloat(cs.top) || 0);
    return v.getBoundingClientRect().top <= at + 1;
  }
  /* an element moves with a scroller's scroll where it stands in it and nothing from it to the scroller is fixed or sticky */
  function rides(el, sc) {
    if (sc !== document.scrollingElement && !sc.contains(el)) return false;
    for (var n = el; n && n !== sc; n = n.parentElement) { var p = getComputedStyle(n).position; if (p === "fixed" || p === "sticky") return false; }
    return true;
  }
  /* a scroll at once, whatever the page's scroll-behavior: the menu is measured straight after it */
  function jumpTo(sc, y) {
    if (sc.scrollTo) sc.scrollTo({ top: y, behavior: "instant" }); else sc.scrollTop = y;
  }
  /* neither side holds the menu as the page stands (a short phone, a long menu): what scrolls the control moves until the menu stands whole
     in its room, the side with more room first and the other where that leaves less of it out of sight; a control that does not move with the
     scroll (in a pinned head) moves nothing (the review's H1: on a phone 568px tall a line's rows stood under the dock and past the window) */
  function menuInto(at, menu) {
    var sc = vScroller(at);
    if (!sc) return;
    var was = sc.scrollTop, best = null;
    /* first under a held head; where the menu does not fit there, over the head too (the review's re-check M1: at 568 by 320 a menu of 146px
       lost its last rows under the dock in the 118px under the head, though 194px stood under the app bar). The control stays clear of the head */
    for (var t = 0; t < 4; t++) {
      var o = t > 1;
      if (o && (best.out < 0.5 || g.tm >= g.top - 0.5)) break;
      if (t) { if (menu.hasAttribute("data-amb-up")) menu.removeAttribute("data-amb-up"); else menu.setAttribute("data-amb-up", ""); }
      jumpTo(sc, was);
      /* the menu and its control move as one, so the control stays in sight where both fit; where they do not, the top of the two stands
         at the room's top. A second pass reads the room again, since a head held at the top may stand in the flow once its thread moves
         down */
      var g, p;
      for (var pass = 0; pass < 3; pass++) {
        g = menuRoom(at, sc); p = menu.getBoundingClientRect();
        var a0 = g.a.top, y0 = sc.scrollTop, room = Math.min(p.top - (o ? g.tm : g.top), g.a.top - g.top), ub = Math.max(p.bottom, g.a.bottom);
        var d = ub > g.lim ? Math.min(ub - g.lim, room) : room < 0 ? room : 0;
        if (Math.abs(d) < 0.5) break;
        jumpTo(sc, y0 + d);
        if (Math.abs(at.getBoundingClientRect().top - a0) < 0.5) { jumpTo(sc, y0); break; }
      }
      g = menuRoom(at, sc); p = menu.getBoundingClientRect();
      /* what of the menu is out of sight: under the foot, or over the app bar (a menu over a held head is in sight) */
      var out = Math.max(0, p.bottom - g.lim) + Math.max(0, g.tm - p.top);
      if (!best || out < best.out - 0.5) best = { out: out, up: menu.hasAttribute("data-amb-up"), y: sc.scrollTop };
      if (out < 0.5) break;
    }
    if (best.up) menu.setAttribute("data-amb-up", ""); else menu.removeAttribute("data-amb-up");
    jumpTo(sc, best.y);
  }
  function menuTurn(btn) {
    var box = btn.closest(".amb-menu-at"), menu = document.getElementById(btn.getAttribute("aria-controls") || "");
    if (!box || !menu || !box.contains(menu)) return;
    if (btn.getAttribute("aria-expanded") === "true") { menuShut(box, false); return; }
    shutMenus(box);
    shutMsgsBut(null, btn);
    btn.setAttribute("aria-expanded", "true");
    menu.hidden = false;
    menuPlace(btn, menu);
  }
  function menuShut(box, back) {
    var btn = box && box.querySelector(":scope > [aria-controls]"), menu = btn && document.getElementById(btn.getAttribute("aria-controls") || "");
    if (!btn || !menu || (menu.hidden && btn.getAttribute("aria-expanded") !== "true")) return;
    menu.hidden = true;
    btn.setAttribute("aria-expanded", "false");
    if (back) btn.focus({ preventScroll: true });
  }
  function shutMenus(keep, from) {
    var open = document.querySelectorAll('.amb-menu-at > [aria-controls][aria-expanded="true"]');
    for (var i = 0; i < open.length; i++) { var box = open[i].parentElement; if (box !== keep && sameLayer(box, from)) menuShut(box, false); }
  }
  /* Escape shuts the open menu the focus is in (the focus back on its button) and stops there, so a sheet it stands in stays; an Escape
     anywhere else shuts every open menu and goes on */
  window.addEventListener("keydown", function (e) {
    if (e.key !== "Escape" || e.defaultPrevented) return;
    var box = e.target && e.target.closest ? e.target.closest(".amb-menu-at") : null;
    if (box && box.querySelector(':scope > [aria-expanded="true"]')) { e.preventDefault(); menuShut(box, true); msgEsc = true; setTimeout(function () { msgEsc = false; }, 0); return; }
    shutMenus(null);
  }, true);
  /* the arrow keys walk a menu's rows, Home and End go to its ends */
  document.addEventListener("keydown", function (e) {
    var menu = e.target && e.target.closest ? e.target.closest(".amb-menu") : null;
    if (!menu || ["ArrowDown", "ArrowUp", "Home", "End"].indexOf(e.key) < 0) return;
    var rows = [].slice.call(menu.querySelectorAll(".amb-menu__item"));
    if (!rows.length) return;
    var at = rows.indexOf(document.activeElement), to = e.key === "Home" ? 0 : e.key === "End" ? rows.length - 1 : e.key === "ArrowDown" ? (at + 1) % rows.length : at < 0 ? rows.length - 1 : (at - 1 + rows.length) % rows.length;
    e.preventDefault();
    rows[to].focus();
  });
  /* the focus leaving a menu and its control for somewhere else (Tab past its last row) shuts it; a tap is the press's own (above), so a focus
     going nowhere leaves it (the review's M5) */
  document.addEventListener("focusout", function (e) {
    var to = e.relatedTarget, box = e.target && e.target.closest ? e.target.closest(".amb-menu-at") : null;
    if (box && to && !box.contains(to)) menuShut(box, false);
    /* a line's acts too (the review's re-check M2: Tab past its last row left it open over the next line's words), but not for a sheet one
       of its acts opened, which gives the focus back to it */
    var li = e.target && e.target.closest ? e.target.closest(".amb-msg") : null, words = li && li.querySelector(MSG_OPEN);
    if (!words || !to || li.contains(to)) return;
    var dlg = to.closest && to.closest("dialog[open]");
    if (dlg && !dlg.contains(li)) return;
    msgActs(words, false);
  });
  /* a menu or a line's acts the app draws open (a line drawn again while it stays open) is placed once it is in the page */
  function menusIn(x) {
    var list = x.matches && x.matches(".amb-msg__acts:not([hidden]), .amb-menu:not([hidden])") ? [x] : x.querySelectorAll ? [].slice.call(x.querySelectorAll(".amb-msg__acts:not([hidden]), .amb-menu:not([hidden])")) : [];
    for (var i = 0; i < list.length; i++) {
      var mn = list[i], from = mn.classList.contains("amb-msg__acts") ? mn.closest(".amb-msg") : mn.parentElement && mn.parentElement.querySelector(":scope > [aria-controls]");
      if (from) menuPlace(from, mn, true);
    }
  }
  /* and one written open in the page's own markup, as the page opens (the review's M1) */
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { menusIn(document.documentElement); }); else menusIn(document.documentElement);
  /* 0.7.65: a quote that names the line it answers, or the act Go to quote, takes the reader there. The line must be an
     .amb-msg of the same thread and drawn, or nothing happens here (a quote then opens its own line's acts, as any tap on
     the words does). The focus goes to the line's words (the line itself where its words are no button), so a keyboard
     reads on from there; the mark is a class the stylesheet draws and a timer takes away, never an animation waited on */
  var flashed = null, flashT = 0;
  function msgTo(el) {
    var to = document.getElementById(el.getAttribute("data-amb-to") || ""), from = el.closest(".amb-msg"), th = from && from.closest(".amb-thread");
    if (!to || to === from || !to.classList.contains("amb-msg") || !th || to.closest(".amb-thread") !== th || !to.getClientRects().length) return false;
    var open = from.querySelector(MSG_OPEN), words = to.querySelector("button.amb-msg__text, button.amb-msg__voice-bar, button.amb-msg__open");
    if (open) msgActs(open, false);
    if (words) words.focus({ preventScroll: true });
    else { to.setAttribute("tabindex", "-1"); to.focus({ preventScroll: true }); }
    to.scrollIntoView({ block: "center" });
    if (flashed) flashed.classList.remove("is-flash");
    clearTimeout(flashT);
    flashed = to;
    to.classList.add("is-flash");
    flashT = setTimeout(function () { to.classList.remove("is-flash"); if (flashed === to) flashed = null; }, 1200);
    return true;
  }
  /* Escape shuts the open lines of the layer on top (the sheet on top, or the page where no sheet is open) that are drawn;
     where the focus was in one, the focus goes back to its words, and the Escape stops there, so the sheet stays. A line
     behind the sheet on top is left open (it is inert, and an act in it may have opened that sheet, which gives the focus
     back to it), and so is a line not drawn (a place that is hidden), which would take an Escape nobody sees. Heard in the
     capture phase on the window, so an app's own Escape listener, wherever it stands, reads defaultPrevented */
  var msgEsc = false;
  window.addEventListener("keydown", function (e) {
    if (e.key !== "Escape" || e.defaultPrevented) return;
    var open = document.querySelectorAll(MSG_OPEN), top = host(), mine = false;
    if (!open.length) return;
    var at = e.target && e.target.closest ? e.target.closest(".amb-msg") : null;
    for (var i = 0; i < open.length; i++) {
      var o = open[i];
      if (!(top === document.body ? !o.closest("dialog[open]") : top.contains(o)) || !o.getClientRects().length) continue;
      var back = at && at.contains(o);
      mine = true;
      msgActs(o, false);
      if (back) o.focus();
    }
    if (!mine) return;
    e.preventDefault();
    msgEsc = true;
    setTimeout(function () { msgEsc = false; }, 0);
  }, true);
  /* a browser that still asks the sheet to shut after that Escape is told no; a sheet that shuts takes its open lines with it */
  window.addEventListener("cancel", function (e) { if (msgEsc && e.target && e.target.nodeName === "DIALOG") e.preventDefault(); }, true);
  document.addEventListener("close", function (e) { var d = e.target; if (d && d.nodeName === "DIALOG") shutMsgs(d); }, true);

  /* ---- a sliding segment (0.7.32): the pressed part is brought into view inside the segment, never by scrolling the
     page, and the ends that are cut are marked for their fade. Nothing here sets a size or a style. 0.7.93: and the part the keyboard
     takes the focus to, which a browser leaves cut where a sliver of it shows. Never a press's focus: that comes as the pointer goes
     down, and a part that slid from under it would lose the press. A browser may then snap to the part beside it, which cut either
     by as much as 15px again: a part that is not clear after that goes to the middle, its own snapping point ---- */
  function slideCut(seg) {
    var max = seg.scrollWidth - seg.clientWidth, at = Math.abs(seg.scrollLeft);
    var cut = max <= 1 ? "" : at <= 1 ? "end" : at >= max - 1 ? "start" : "both";
    if (cut) { if (seg.getAttribute("data-amb-cut") !== cut) seg.setAttribute("data-amb-cut", cut); }
    else if (seg.hasAttribute("data-amb-cut")) seg.removeAttribute("data-amb-cut");
  }
  function slideShow(seg, to) {
    var on = to || seg.querySelector('.amb-segment__opt[aria-pressed="true"]');
    if (on && seg.scrollWidth > seg.clientWidth + 1) {
      var r = on.getBoundingClientRect(), s = seg.getBoundingClientRect(), pad = 24;
      if (r.width && r.left < s.left + pad) seg.scrollLeft += r.left - s.left - pad;
      else if (r.width && r.right > s.right - pad) seg.scrollLeft += r.right - s.right + pad;
      r = on.getBoundingClientRect();
      if (r.width && (r.left < s.left + pad - 4 || r.right > s.right - pad + 4)) seg.scrollLeft += (r.left + r.right - s.left - s.right) / 2;
    }
    slideCut(seg);
  }
  document.addEventListener("scroll", function (e) {
    var s = e.target;
    if (s && s.classList && s.classList.contains("amb-segment--slide")) slideCut(s);
  }, true);
  document.addEventListener("focusin", function (e) {
    var t = e.target, seg = t && t.closest && t.closest(".amb-segment--slide > .amb-segment__opt") ? t.closest(".amb-segment--slide") : null, key = false;
    if (seg) try { key = t.matches(":focus-visible"); } catch (x) { key = false; }
    if (key) slideShow(seg, t);
  });
  var sized = typeof ResizeObserver === "function" ? new ResizeObserver(function (list) {
    for (var i = 0; i < list.length; i++) slideShow(list[i].target);
  }) : null;

  /* ---- a full status end (0.7.37, G11: four or five controls, or a pill with a word and a count): where what is drawn
     does not fit, the status is marked by steps in this order (data-amb-fit), read from what is drawn and never sized:
     words, the end's words are not drawn; title, in the bar's row and only for a title wider than 12rem, the title ends
     in an ellipsis; flag, the flag's word is not drawn; label, in the bar's row, the state's label ends in an ellipsis at
     7rem; out, the status leaves the bar's row for the head's, where the steps begin again. It fits when nothing in it runs past its own box and, in the bar's row, nothing of the bar's own
     stands within 12px of it. Read again when a status, its end, its head or the bar's title changes size ---- */
  var FULL = ".amb-status:has(> .amb-status__end > :nth-child(4)), .amb-status:has(> .amb-status__end > .amb-pill > .amb-status__word ~ .amb-segment__count)";
  function full(st) { try { return st.matches(FULL); } catch (x) { return false; } }
  function heroOf(st) {
    for (var p = st.closest(".amb-place, .amb-screen"); p; p = p.parentElement && p.parentElement.closest(".amb-place, .amb-screen")) {
      var h = p.querySelector(":scope > .amb-hero--compact");
      if (h && shown(h)) return h;
    }
    return null;
  }
  function fitsRow(st, hero, one) {
    var s = st.getBoundingClientRect(), kids = st.querySelectorAll(":scope > *, :scope > .amb-status__end > *"), line = null;
    for (var i = 0; i < kids.length; i++) {
      var r = kids[i].getBoundingClientRect();
      if (r.width && (r.right > s.right + 0.5 || r.left < s.left - 0.5)) return false;
      /* in the bar's row it is one line: nothing starts under the first thing's foot */
      if (one && r.width) { if (!line) line = r; else if (r.top >= line.bottom - 0.5) return false; }
    }
    for (var j = 0; hero && j < hero.children.length; j++) {
      var t = hero.children[j].getBoundingClientRect();
      if (t.width && t.right > s.left - 12 && t.left < s.right && t.bottom > s.top && t.top < s.bottom) return false;
    }
    return true;
  }
  function fitMark(st, title, step) {
    if (step) st.setAttribute("data-amb-fit", step); else st.removeAttribute("data-amb-fit");
    if (title) { if (/(^| )title( |$)/.test(step)) title.setAttribute("data-amb-fit", "title"); else title.removeAttribute("data-amb-fit"); }
  }
  /* a status that has left the bar's row comes back only once its head is 16px wider than where it left, unless what it
     holds or the text's size has changed since, so a window resized across the edge never swaps it back and forth */
  function fitStatus(st) {
    var lifted = getComputedStyle(st).position === "absolute", hero = lifted ? heroOf(st) : null;
    var title = hero && hero.querySelector(":scope > .amb-hero__title"), root = getComputedStyle(document.documentElement).fontSize;
    var long = !!title && title.getBoundingClientRect().width > 12 * parseFloat(root) + 0.5;
    var wide = st.parentElement.getBoundingClientRect().width, key = root + "|" + (title ? title.textContent : "") + "|" + st.textContent;
    var held = lifted && st.ambOut && st.ambOut.key === key && wide < st.ambOut.wide + 16;
    /* a chain of steps, each one more taken: in the bar's row first the state's own word (as its label gives way first),
       then the end's words, the title when it is long, the flag's word, the state's label (cut by CSS, not shortened); in a head's row the end has a line of its own, so its
       words go before the state's. Then, past the bar's row, the same chain again behind "out". The first that fits is
       found; then each step taken is given back in reverse order wherever the row without it still fits, so the steps are
       the fewest that fit (the state's word is drawn wherever the row holds it beside the end's words, which are kept before it) */
    var order = lifted ? ["state", "words"].concat(long ? ["title"] : [], ["flag", "label"]) : ["words", "state", "flag"], out = ["words", "state", "flag"];
    var chain = [[]], n;
    for (n = 1; n <= order.length; n++) chain.push(order.slice(0, n));
    if (lifted) for (n = 0; n <= out.length; n++) chain.push(["out"].concat(out.slice(0, n)));
    var name = function (a) { return a.join(" "); }, chosen = "", took = null;
    for (var i = 0; i < chain.length; i++) {
      var up = lifted && chain[i][0] !== "out";
      if (up && held) continue;
      fitMark(st, title, name(chain[i]));
      if (fitsRow(st, up ? hero : null, up)) { took = chain[i]; break; }
    }
    if (took) {
      var out_ = took[0] === "out", give = took.filter(function (x) { return x !== "out"; }), up2 = lifted && !out_, hold = give.slice().reverse();
      for (var g = 0; g < hold.length; g++) {
        var less = give.filter(function (x) { return x !== hold[g]; });
        fitMark(st, title, name((out_ ? ["out"] : []).concat(less)));
        if (fitsRow(st, up2 ? hero : null, up2)) give = less;
      }
      chosen = name((out_ ? ["out"] : []).concat(give));
      fitMark(st, title, chosen);
    } else chosen = name(chain[chain.length - 1]);
    if (!lifted) return;
    /* where it left is kept while it is held: a read that was held never moves it, so a window widened a little at a time
       still brings it back 16px on */
    if (/^out/.test(chosen)) st.ambOut = { key: key, wide: held ? st.ambOut.wide : wide };
    else st.ambOut = null;
  }
  /* every status is read at once, the marks cleared first, so a place shown or hidden leaves no mark on another's title */
  function fitAll() {
    var marked = document.querySelectorAll(".amb-status[data-amb-fit], .amb-hero__title[data-amb-fit]");
    for (var i = 0; i < marked.length; i++) marked[i].removeAttribute("data-amb-fit");
    var all = document.querySelectorAll(".amb-status");
    for (var j = 0; j < all.length; j++) if (shown(all[j]) && full(all[j])) { fitWire(all[j]); fitStatus(all[j]); }
  }
  var fitAsked = false;
  function fitSoon() { if (fitAsked) return; fitAsked = true; requestAnimationFrame(function () { fitAsked = false; fitAll(); }); }
  /* the marks are set in the next frame, never inside the observer, so a mark that changes a size cannot loop it */
  var fitSized = typeof ResizeObserver === "function" ? new ResizeObserver(fitSoon) : null;
  /* an end the app draws again is a new element: it is observed again whenever the status is wired */
  function fitWire(st) {
    if (!fitSized) return;
    if (!st.ambFit) {
      st.ambFit = true;
      var hero = heroOf(st) || (st.closest(".amb-screen") && st.closest(".amb-screen").querySelector(".amb-hero--compact")), title = hero && hero.querySelector(":scope > .amb-hero__title");
      [st, st.parentElement, title].forEach(function (x) { if (x) fitSized.observe(x); });
    }
    var end = st.querySelector(":scope > .amb-status__end");
    if (end && end !== st.ambEnd) { st.ambEnd = end; fitSized.observe(end); }
    /* 0.7.38 (L6): the app bar's circles set the room the status keeps from the shell's end, so a circle shown or hidden reads it again */
    var shell = st.closest(".amb-shell"), bar = shell && shell.querySelector(":scope > .amb-appbar");
    if (bar && bar !== st.ambBar) { st.ambBar = bar; [bar].concat([].slice.call(bar.querySelectorAll(":scope > *, :scope > * > *"))).forEach(function (c) { fitSized.observe(c); }); }
  }

  function wire(rootEl, soon) {
    var slides = rootEl.querySelectorAll ? rootEl.querySelectorAll(".amb-segment--slide") : [];
    for (var i = 0; i < slides.length; i++) if (!slides[i].ambSlide) { slides[i].ambSlide = true; if (sized) sized.observe(slides[i]); slideShow(slides[i]); }
    var boxes = rootEl.querySelectorAll ? rootEl.querySelectorAll(".amb-filter") : [];
    for (var j = 0; j < boxes.length; j++) sayFilter(boxes[j]);
    /* filters that narrow by themselves read what they narrow as the page opens: the counts and what shows follow the choices pressed */
    var narrows = rootEl.querySelectorAll ? rootEl.querySelectorAll("[data-amb-narrows]") : [];
    for (var n = 0; n < narrows.length; n++) narrow(narrows[n]);
    var stats = rootEl.querySelectorAll ? rootEl.querySelectorAll(".amb-status") : [];
    for (var k = 0; k < stats.length; k++) fitWire(stats[k]);
    if (stats.length) (soon ? fitSoon : fitAll)();
  }
  /* what the app presses or draws itself is followed too: a pressed part brought into view, a filter's pill renamed */
  /* the elements that narrow a table or list holding n (n itself included): lines drawn or taken away there read them again, and so does
     a table or list the app draws new; and, for a node the app has just put in the page, a table or list inside what was drawn */
  function narrowersOf(n, list, added, els) {
    if (!n || n.nodeType !== 1) return;
    [].forEach.call(els(), function (el) {
      if (list.indexOf(el) < 0 && (el.getAttribute("data-amb-narrows") || "").trim().split(/\s+/).some(function (id) { var t = id && document.getElementById(id); return t && (t.contains(n) || (added && n.contains(t))); })) list.push(el);
    });
  }
  if (typeof MutationObserver === "function") new MutationObserver(function (records) {
    var again = [], held = null, wired = [];
    /* the elements that narrow, found once for all this callback's records and only where one asks (0.7.84): a page of 33,000 elements
       was searched whole for every record and every node drawn, on pages that narrow nothing too. The page stands as the records left it
       while they are read, so one reading serves them all */
    var els = function () { return held || (held = document.querySelectorAll("[data-amb-narrows]")); };
    for (var i = 0; i < records.length; i++) {
      var r = records[i], n = r.target;
      if (r.type === "childList") {
        for (var a = 0; a < r.addedNodes.length; a++) {
          var x = r.addedNodes[a];
          if (x.nodeType === 1 && (x.matches(".amb-segment--slide, .amb-filter, .amb-status, [data-amb-narrows]") || x.querySelector(".amb-segment--slide, .amb-filter, .amb-status, [data-amb-narrows]")) && wired.indexOf(x.parentNode || x) < 0) { wired.push(x.parentNode || x); wire(x.parentNode || x, true); }
          /* a table or list a row narrows, drawn after the row (or drawn again as a new element). Each time narrow itself puts a table or
             list back it is counted, and as many of its arrivals are passed over, so a pass never feeds itself: with a bare flag, two
             narrowers putting one target back in one pass cleared it once and narrowed again for ever (the review) */
          if (x.ambBack > 0) x.ambBack--; else narrowersOf(x, again, true, els);
          if (x.nodeType === 1) menusIn(x);
        }
        /* anything drawn or taken away inside a filter (a choice, its word, the pill) reads that filter again, and inside a
           row (a Clear, a filter) the row; sayFilter writes nothing when the pill already says it, so this cannot loop */
        var fb = n.closest ? n.closest(".amb-filter") : null, rw = n.closest ? n.closest(".amb-filter-row") : null;
        if (fb) sayFilter(fb);
        if (rw) rowSync(rw);
        /* anything drawn inside a status (its end drawn again, a pill added) wires its end and reads it in the next frame */
        var sx = n.closest ? n.closest(".amb-status") : null;
        if (sx) { fitWire(sx); fitSoon(); }
        /* lines drawn or taken away in a table or list that filters narrow (0.7.57, the review): the filters read them again */
        narrowersOf(n, again, false, els);
        continue;
      }
      if (!n.closest) continue;
      if (r.attributeName === "disabled") { var sp = n.closest(".amb-stepper"); if (sp) bounds(sp); continue; }
      var box = n.closest(".amb-filter"), seg = n.closest(".amb-segment--slide"), nw = n.closest("[data-amb-narrows]");
      if (box) sayFilter(box);
      if (seg) slideShow(seg);
      /* a choice the app presses itself narrows as a tap does; a second pass writes nothing, so a tap's own pressing costs one read */
      if (nw && again.indexOf(nw) < 0) again.push(nw);
    }
    for (var q = 0; q < again.length; q++) narrow(again[q]);
  }).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ["aria-pressed", "disabled"] });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { wire(document); }); else wire(document);

  /* ---- a handle moves its row without a drag ---- */
  document.addEventListener("keydown", function (e) {
    var h = e.target && e.target.closest ? e.target.closest(".amb-handle") : null;
    if (!h || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
    e.preventDefault();
    h.dispatchEvent(new CustomEvent("amb:move", { bubbles: true, detail: { by: e.key === "ArrowUp" ? -1 : 1 } }));
  });

  /* ---- a deck: the arrow keys go from slide to slide. The slide nearest the middle of the window
     is the one on show; the next one is brought to the middle. Nothing here sets a size. A field, a dialog, a segment
     and a wide table's frame keep their own arrow keys (0.7.38: the frame, on a page that also holds a deck). ---- */
  document.addEventListener("keydown", function (e) {
    var by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!by || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.target && e.target.closest && e.target.closest("input, select, textarea, dialog, [contenteditable], .amb-segment, .amb-wide")) return;
    var slides = document.querySelectorAll(".amb-deck > .amb-slide"), at = 0, best = Infinity;
    if (!slides.length) return;
    for (var i = 0; i < slides.length; i++) {
      var r = slides[i].getBoundingClientRect(), off = Math.abs((r.top + r.bottom) / 2 - innerHeight / 2);
      if (off < best) { best = off; at = i; }
    }
    e.preventDefault();
    slides[Math.max(0, Math.min(slides.length - 1, at + by))].scrollIntoView({ block: "center" });
  });

  /* 0.7.87: N opens every slide's notes, or shuts them all where any is open, and the slide on show stays where it is */
  document.addEventListener("keydown", function (e) {
    if ((e.key !== "n" && e.key !== "N") || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
    if (e.target && e.target.closest && e.target.closest("input, select, textarea, dialog, [contenteditable]")) return;
    var said = document.querySelectorAll(".amb-deck > .amb-said"), slides = document.querySelectorAll(".amb-deck > .amb-slide"), any = document.querySelector(".amb-deck > .amb-said[open]");
    if (!said.length) return;
    var here = null, best = Infinity;
    for (var i = 0; i < slides.length; i++) { var r = slides[i].getBoundingClientRect(), off = Math.abs((r.top + r.bottom) / 2 - innerHeight / 2); if (off < best) { best = off; here = slides[i]; } }
    var was = here ? here.getBoundingClientRect().top : 0, sc = here ? vScroller(here) : null;
    for (var j = 0; j < said.length; j++) said[j].open = !any;
    if (sc) jumpTo(sc, sc.scrollTop + here.getBoundingClientRect().top - was);
    say(any ? "Notes shut" : "Notes open");
  });

  /* ---- a file dragged over a drop zone ---- */
  /* a stepper's field and its two ends; a control at an end says so, and is still there to find. A field
     with data-amb-values walks that list, and its ends are the list's first and last */
  function values(field) {
    var raw = field.getAttribute("data-amb-values");
    if (!raw) return null;
    var list = raw.trim().split(/[\s,]+/).map(parseFloat).filter(function (n) { return !isNaN(n); }).sort(function (a, b) { return a - b; });
    return list.length ? list : null;
  }
  function ends(field) {
    var list = values(field);
    if (list) return { lo: list[0], hi: list[list.length - 1], list: list };
    var lo = parseFloat(field.min), hi = parseFloat(field.max);
    return { lo: isNaN(lo) ? -Infinity : lo, hi: isNaN(hi) ? Infinity : hi, step: parseFloat(field.step) || 1 };
  }
  /* the decimals a figure is written with ("0.1" has one), so a step lands on them and never on a float's error (the review's L3) */
  function places(s) { var p = String(s).split(".")[1]; return p ? p.length : 0; }
  /* one step down (-1) or up (1): along the list to the nearest value past the figure, or by the step */
  function stepBy(field, by) {
    var b = ends(field), v = parseFloat(field.value), next;
    if (b.list) {
      if (isNaN(v)) next = b.lo;
      else if (by > 0) next = b.list.filter(function (n) { return n > v + 1e-9; })[0];
      else next = b.list.filter(function (n) { return n < v - 1e-9; }).pop();
      if (next === undefined) next = by > 0 ? b.hi : b.lo;
    } else next = parseFloat(Math.min(b.hi, Math.max(b.lo, (isNaN(v) ? 0 : v) + by * b.step)).toFixed(Math.min(20, Math.max(places(field.step), places(field.value), places(field.min), places(field.max)))));
    if (String(next) === field.value) return;
    field.value = String(next);
    slid(field);
    field.dispatchEvent(new Event("input", { bubbles: true }));
    field.dispatchEvent(new Event("change", { bubbles: true }));
    field.dispatchEvent(new CustomEvent("amb:change", { bubbles: true, detail: { value: field.value } }));
    say(field.hasAttribute("data-amb-unit") && field.getAttribute("aria-valuetext") || field.value);
  }
  /* a secret shown or hidden (.amb-peek). The press never takes the focus (a mousedown's default would), so the keyboard a phone has
     up stays up; a field that has the focus keeps its caret where it was, and one that has not is not given it. */
  document.addEventListener("mousedown", function (e) {
    if (e.target && e.target.closest && e.target.closest(".amb-peek__eye")) e.preventDefault();
  });
  function peek(eye) {
    var box = eye.closest(".amb-peek"), f = box && box.querySelector("input");
    if (!f || f.disabled) return;
    var on = f.type === "password", at = document.activeElement === f, a = f.selectionStart, b = f.selectionEnd;
    f.type = on ? "text" : "password";
    eye.setAttribute("aria-pressed", on ? "true" : "false");
    if (at) { if (document.activeElement !== f) f.focus(); try { f.setSelectionRange(a, b); } catch (err) { /* the caret goes where the browser puts it */ } }
  }
  /* a date field's day: by (-1 or 1) days from its own day, or from today where it has none; today itself when by is null.
     Today is the device's own day, never UTC's, and a day is counted on the calendar, so a clock change never skips one. */
  function ymd(d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function dayTo(field, by) {
    var now = new Date(), m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(field.value || ""), d;
    if (by === null || !m) d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    else { d = new Date(2000, 0, 1); d.setFullYear(+m[1], +m[2] - 1, +m[3]); }
    if (by !== null) d.setDate(d.getDate() + by);
    var next = ("000" + d.getFullYear()).slice(-4) + ymd(d).slice(ymd(d).indexOf("-"));
    if (field.min && next < field.min) next = field.min;
    if (field.max && next > field.max) next = field.max;
    var said = function () { try { say(new Date(+next.slice(0, 4), +next.slice(5, 7) - 1, +next.slice(8, 10)).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })); } catch (e) { say(next); } };
    if (next === field.value) { said(); return; }
    field.value = next;
    field.dispatchEvent(new Event("input", { bubbles: true }));
    field.dispatchEvent(new Event("change", { bubbles: true }));
    said();
  }
  /* the arrow keys on a field that walks a list: the list's next or last value, never the browser's step */
  document.addEventListener("keydown", function (e) {
    var f = e.target;
    if (!f || !f.hasAttribute || !f.hasAttribute("data-amb-values") || (e.key !== "ArrowUp" && e.key !== "ArrowDown") || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    stepBy(f, e.key === "ArrowUp" ? 1 : -1);
  });
  function bounds(box) {
    var field = box.querySelector("input"); if (!field) return;
    var b = ends(field), v = parseFloat(field.value) || 0;
    Array.prototype.forEach.call(box.querySelectorAll("[data-amb-step]"), function (c) {
      var at = field.disabled || (parseFloat(c.getAttribute("data-amb-step")) < 0 ? v <= b.lo : v >= b.hi);
      if (at) c.setAttribute("aria-disabled", "true"); else c.removeAttribute("aria-disabled");
    });
  }
  document.addEventListener("input", function (e) {
    var f = e.target;
    if (!f || !f.classList) return;
    if (f.classList.contains("amb-input--code")) { var v = f.value.replace(/[\s-]+/g, ""); if (v !== f.value) f.value = v; }
    var box = f.closest(".amb-stepper");
    if (box) bounds(box);
    if (unitful(f)) slid(f);
  });
  document.addEventListener("change", function (e) { if (unitful(e.target)) slid(e.target); });
  function allSteppers() {
    Array.prototype.forEach.call(document.querySelectorAll(".amb-stepper"), function (box) {
      bounds(box);
      var field = box.querySelector("input");
      if (field) slid(field);
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", allSteppers); else allSteppers();
  /* a slider's range, or a stepper's field */
  function unitful(f) { return !!f && !!f.classList && (f.classList.contains("amb-slider__input") || (f.tagName === "INPUT" && !!f.closest(".amb-stepper"))); }
  /* a slider or a stepper that carries its unit: its figure in words, in the output of its head and to a screen reader. A stepper's field
     that holds no figure (it is being typed, or cleared) says nothing; a figure in the thousands takes its comma (+1,250 bags), and in a
     stepper a unit that is a word stands a space after the figure. Money is never a unit: its code stands in the label (Buying cost, MYR) */
  function commaed(n) { var p = String(n).split("."); return p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (p.length > 1 ? "." + p[1] : ""); }
  function slid(f) {
    if (!f.hasAttribute("data-amb-unit")) return;
    var step = f.closest(".amb-stepper"), v = parseFloat(f.value), signed = parseFloat(f.min) < 0, unit = f.getAttribute("data-amb-unit");
    var own = step ? step.parentNode : f.closest(".amb-slider"), out = own && own.querySelector(".amb-slider__value, .amb-stepper__value");
    var text = isNaN(v) ? "" : (v > 0 && signed ? "+" : v < 0 ? "\u2212" : "") + commaed(Math.abs(v)) + (step && /^[A-Za-z]/.test(unit) ? " " : "") + unit;
    if (text) f.setAttribute("aria-valuetext", text); else f.removeAttribute("aria-valuetext");
    if (out && out.textContent !== text) out.textContent = text;
  }

  function zoneOf(e) { return e.target && e.target.closest ? e.target.closest(".amb-drop") : null; }
  /* what the input would have taken from its own picker: its accept list, and one file unless it says multiple */
  function taken(input, files) {
    var accept = (input.getAttribute("accept") || "").toLowerCase().split(",").map(function (s) { return s.trim(); }).filter(Boolean), out = [];
    for (var i = 0; i < files.length; i++) {
      var name = files[i].name.toLowerCase(), type = (files[i].type || "").toLowerCase();
      var fits = !accept.length || accept.some(function (a) {
        return a.charAt(0) === "." ? name.slice(-a.length) === a : a.slice(-2) === "/*" ? type.indexOf(a.slice(0, -1)) === 0 : type === a;
      });
      if (fits) out.push(files[i]);
    }
    return input.multiple ? out : out.slice(0, 1);
  }
  ["dragenter", "dragover"].forEach(function (type) {
    document.addEventListener(type, function (e) {
      var z = zoneOf(e);
      if (!z) return;
      e.preventDefault();
      z.classList.add("is-over");
    });
  });
  ["dragleave", "drop"].forEach(function (type) {
    document.addEventListener(type, function (e) {
      var z = zoneOf(e);
      if (!z || (type === "dragleave" && z.contains(e.relatedTarget))) return;
      z.classList.remove("is-over");
      if (type !== "drop") return;
      e.preventDefault();
      var input = z.querySelector('input[type="file"]');
      if (!input || !e.dataTransfer || !e.dataTransfer.files.length) return;
      var keep = taken(input, e.dataTransfer.files), left = e.dataTransfer.files.length - keep.length;
      if (left) z.dispatchEvent(new CustomEvent("amb:refused", { bubbles: true, detail: { count: left } }));
      if (!keep.length) return;
      try {
        var bag = new DataTransfer();
        keep.forEach(function (f) { bag.items.add(f); });
        input.files = bag.files;
      } catch (err) { return; }
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
  });

  /* ---- a document's contents: the link of the section on screen is the current one ---- */
  function contents(nav) {
    var links = nav.querySelectorAll(".amb-contents__link"), i;
    if (nav.ambSpy) { nav.ambSpy.disconnect(); nav.ambSpy = null; }   /* its links drawn again: watch the new ones */
    if (!links.length || !("IntersectionObserver" in self)) return;
    /* a section counts as on screen while it crosses the upper half of what scrolls it; the first of
       those is the current one, so the mark moves on as a section leaves by the top */
    var on = {};
    nav.ambSpy = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { on["#" + en.target.id] = en.isIntersecting; });
      /* the first of those in the band, in the page's own order; with none in it, the mark stays */
      for (var first = -1, k = 0; k < links.length && first < 0; k++) if (on[links[k].getAttribute("href")]) first = k;
      if (first < 0) return;
      for (k = 0; k < links.length; k++) {
        if (k === first) links[k].setAttribute("aria-current", "location"); else links[k].removeAttribute("aria-current");
      }
    }, { root: nav.closest(".amb-screen"), rootMargin: "-8% 0px -45% 0px" });
    for (i = 0; i < links.length; i++) {
      var sec = document.getElementById((links[i].getAttribute("href") || "").slice(1));
      if (sec) nav.ambSpy.observe(sec);
    }
    /* until a section reaches that band the reader is at the head of the page: the first is current */
    if (!nav.querySelector("[aria-current]")) links[0].setAttribute("aria-current", "location");
  }
  function allContents() { Array.prototype.forEach.call(document.querySelectorAll(".amb-contents"), contents); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", allContents); else allContents();

  /* ---- a time that ages (0.7.54): <time datetime="2026-12-05T11:02+08:00" data-amb-age> says how long ago its moment was, on
     the ladder a board's own words use (just now; 1 to 89 min ago; 1 hour ago to 47 hours ago; 2 days ago and on), and says it
     again every 30 s, when the page is shown again and when it comes back from the browser's cache. data-amb-age="plain" says how
     long instead (under a minute, 14 min, 1 hour, 3 hours, 2 days). With data-amb-stale="30" beside it, from 30 min on its words end
     ", may be out of date" and <html> carries data-amb-aged, which the stylesheet reads to stop what pulses, so a page left open
     never looks busy. A moment still to come, or one that cannot be read, keeps the words as written. Words only: no colour, no style ---- */
  function ageWords(m, plain) {
    var h = Math.floor(m / 60), w = m < 1 ? (plain ? "under a minute" : "just now") : m < 90 ? m + " min" : m < 2880 ? h + (h === 1 ? " hour" : " hours") : Math.floor(m / 1440) + " days";
    return plain || m < 1 ? w : w + " ago";
  }
  function ages() {
    var all = document.querySelectorAll("time[data-amb-age]"), now = Date.now(), aged = false;
    for (var i = 0; i < all.length; i++) {
      var el = all[i], at = Date.parse(el.getAttribute("datetime") || ""), stale = parseInt(el.getAttribute("data-amb-stale"), 10);
      if (isNaN(at) || at > now) continue;
      var m = Math.floor((now - at) / 60000), old = stale > 0 && m >= stale;
      var words = ageWords(m, el.getAttribute("data-amb-age") === "plain") + (old ? ", may be out of date" : "");
      if (old) aged = true;
      if (el.textContent !== words) el.textContent = words;
    }
    if (aged && !root.hasAttribute("data-amb-aged")) root.setAttribute("data-amb-aged", "");
    else if (!aged && root.hasAttribute("data-amb-aged")) root.removeAttribute("data-amb-aged");
  }
  setInterval(ages, 30000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) ages(); });
  window.addEventListener("pageshow", ages);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ages); else ages();

  /* ---- what a page keeps across a reload (0.7.54): a <details id data-amb-keep> keeps whether it is open, a <dialog class="amb-sheet"
     id data-amb-keep> keeps being open, and the page keeps how far it was scrolled (the window, each screen, each pane), for this tab
     alone: sessionStorage under "amb-keep:" and the page's path, written as they change and as the page is left. When the page opens
     again within 15 minutes (a reload, or a page that refreshes itself) the folds open and shut as they were left, the sheet opens
     through the opener a tap uses, and the scroll comes back in the next frame. A page that keeps nothing writes nothing; storage that
     is missing, full or refused is passed over without a word ---- */
  var KEEP = "amb-keep:" + location.pathname, keepOn = false, keepWait = 0;
  function keeps() { return document.querySelector("details[id][data-amb-keep], dialog.amb-sheet[id][data-amb-keep]"); }
  function scrollers() { return document.querySelectorAll(".amb-screen, .amb-split--panes > .amb-stack"); }
  function keepSave() {
    if (!keepOn || !keeps()) return;
    var folds = document.querySelectorAll("details[id][data-amb-keep]"), up = document.querySelectorAll("dialog.amb-sheet[id][data-amb-keep][open]"), sc = scrollers();
    var open = [], shut = [], s = [];
    for (var i = 0; i < folds.length; i++) (folds[i].open ? open : shut).push(folds[i].id);
    for (var j = 0; j < sc.length; j++) s.push(sc[j].scrollTop);
    /* the open sheet keeps how far its own list was scrolled too, so a page that refreshes itself never sends its reader to the top of it */
    var state = { t: Date.now(), open: open, shut: shut, sheet: up.length ? up[up.length - 1].id : null, sy: up.length ? up[up.length - 1].scrollTop : 0, y: window.scrollY || 0, s: s };
    try { sessionStorage.setItem(KEEP, JSON.stringify(state)); } catch (e) { /* no storage here: nothing is kept */ }
  }
  /* a scroll is written a quarter of a second after it starts, and its last place always is */
  function keepSoon() { if (!keepOn || keepWait) return; keepWait = setTimeout(function () { keepWait = 0; keepSave(); }, 250); }
  function keepBack() {
    var st = null, now = Date.now(), done = false;
    if (keeps()) { try { st = JSON.parse(sessionStorage.getItem(KEEP) || "null"); } catch (e) { st = null; } }
    if (!st || typeof st !== "object" || typeof st.t !== "number" || now < st.t || now - st.t >= 15 * 60000) { keepOn = true; return; }
    var list = function (a) { return Object.prototype.toString.call(a) === "[object Array]" ? a : []; };
    var mark = function (ids, on) {
      for (var i = 0; i < ids.length; i++) {
        var d = typeof ids[i] === "string" ? document.getElementById(ids[i]) : null;
        if (d && d.tagName === "DETAILS" && d.hasAttribute("data-amb-keep") && d.open !== on) d.open = on;
      }
    };
    mark(list(st.open), true);
    mark(list(st.shut), false);
    var sheet = typeof st.sheet === "string" ? document.getElementById(st.sheet) : null;
    if (sheet && sheet.tagName === "DIALOG" && sheet.classList.contains("amb-sheet") && sheet.hasAttribute("data-amb-keep")) {
      try { openSheet(sheet); } catch (e) { /* it could not open: the page stands as drawn */ }
    }
    /* the scroll in the next frame, once the folds have their height; a tab not on show draws no frame, so a timer stands in */
    var back = function () {
      if (done) return;
      done = true;
      var sc = scrollers(), s = list(st.s);
      for (var i = 0; i < sc.length && i < s.length; i++) if (typeof s[i] === "number" && sc[i].scrollTop !== s[i]) sc[i].scrollTop = s[i];
      if (typeof st.y === "number" && st.y > 0) window.scrollTo(0, st.y);
      if (sheet && sheet.open && typeof st.sy === "number" && st.sy > 0) sheet.scrollTop = st.sy;
      keepOn = true;
      keepSave();
    };
    if (window.requestAnimationFrame) requestAnimationFrame(back);
    setTimeout(back, 250);
  }
  document.addEventListener("toggle", function (e) { var d = e.target; if (d && d.hasAttribute && d.hasAttribute("data-amb-keep")) keepSave(); }, true);
  document.addEventListener("close", function (e) { var d = e.target; if (d && d.hasAttribute && d.hasAttribute("data-amb-keep")) keepSave(); }, true);
  /* a sheet the page opened again by itself had no opener to give the focus back to, so on shutting the focus fell to the page: it goes
     to what names the sheet (data-amb-open), where a keyboard or a screen reader left off. A sheet opened by a tap gives it back itself */
  document.addEventListener("close", function (e) {
    var d = e.target;
    if (!d || d.nodeName !== "DIALOG" || !d.id) return;
    setTimeout(function () {
      var at = document.activeElement, by = null;
      if (at && at !== document.body && at !== root) return;
      try { by = document.querySelector('[data-amb-open="' + (window.CSS && CSS.escape ? CSS.escape(d.id) : d.id) + '"]'); } catch (x) { by = null; }
      if (by && by.focus) by.focus({ preventScroll: true });
    }, 0);
  }, true);
  document.addEventListener("scroll", keepSoon, true);
  window.addEventListener("pagehide", keepSave);
  document.addEventListener("visibilitychange", function () { if (document.hidden) keepSave(); });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", keepBack); else keepBack();

  self.Ambient = { toast: toast, say: say, copy: copy, mood: mood, theme: theme, ms: ms, contents: contents, ages: ages };
})();
