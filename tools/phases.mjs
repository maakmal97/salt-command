/* tools/phases.mjs: Counter A, step 0.1 (06 Dec 2026). THE PHASES OF A RUN, TIMED, AND SAID IN ONE LINE.
 * The publish took minutes and the log said nowhere which: a lap is one named phase, and `line` is the whole run's account in one
 * line, names and seconds only, so it can sit in a public log. `clock` is the suite's to replace. */
export function phaseTimer(clock = () => performance.now()) {
  const laps = [];
  let last = clock();
  return {
    laps,
    /** close the phase that has run since the last lap (or the start) under `name` */
    lap(name) { const now = clock(); laps.push([String(name), Math.max(0, now - last)]); last = now; },
    /** one line: "<label>: setup 2.1 s, seal 20.3 s, total 22.4 s" */
    line(label) {
      const total = laps.reduce((sum, [, ms]) => sum + ms, 0);
      return label + ": " + laps.map(([name, ms]) => name + " " + (ms / 1000).toFixed(1) + " s").concat("total " + (total / 1000).toFixed(1) + " s").join(", ");
    },
  };
}
