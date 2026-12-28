import fs from "node:fs"; import { execFileSync } from "node:child_process";
const [ref, f] = process.argv.slice(2), a = JSON.parse(execFileSync("git", ["show", ref + ":" + f], { maxBuffer: 1 << 28 })), b = JSON.parse(fs.readFileSync(f, "utf8")), out = [];
const go = (x, y, at) => { if (out.length > 400) return; if (Object.is(x, y)) return; if (x && y && typeof x === "object" && typeof y === "object") { for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) go(x[k], y[k], at + "." + k); return; } out.push([at, x, y]); };
go(a, b, ""); console.log(f, "against", ref + ":", out.length, "places differ"); for (const [at, x, y] of out.slice(0, 12)) console.log("  ", at, "|", String(JSON.stringify(x)).slice(0, 90), "|", String(JSON.stringify(y)).slice(0, 90));
