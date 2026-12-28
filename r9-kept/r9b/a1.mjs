import { resolve } from "node:path"; import { pathToFileURL } from "node:url";
const { run } = await import(pathToFileURL(resolve(process.argv[2], "test/engine-answers.mjs")).href); const t = Date.now(); let bad = 0;
await run({ ok: (c, m) => { if (!c) bad++; console.log((c ? "ok   " : "FAIL ") + m.slice(0, 900)); } }); console.log(bad + " failed, " + (Date.now() - t) + " ms");
