/* findrun.mjs <regex> [max line]: this session's own record, the tool results that hold it, each with the command that made it */
import fs from "node:fs"; import rl from "node:readline";
const T = "/root/.claude/projects/-home-user/2dab271c-7f03-5a0a-bb13-8d748d553bcf.jsonl", re = new RegExp(process.argv[2]), last = +(process.argv[3] || 1e9), wide = +(process.argv[4] || 600);
const cmds = new Map(); let n = 0;
for await (const l of rl.createInterface({ input: fs.createReadStream(T) })) {
  n++; if (n > last) break;
  let j; try { j = JSON.parse(l); } catch { continue; }
  const c = j.message && j.message.content; if (!Array.isArray(c)) continue;
  for (const x of c) {
    if (x.type === "tool_use" && x.input && typeof x.input.command === "string") cmds.set(x.id, x.input.command.replace(/\s+/g, " ").slice(0, 420));
    if (x.type === "tool_result") { const s = typeof x.content === "string" ? x.content : (x.content || []).map((y) => y.text || "").join("\n"), at = s.search(re); if (at >= 0 && s.length < 30000) console.log(n, j.timestamp.slice(5, 19), "\nCMD " + cmds.get(x.tool_use_id) + "\nOUT " + s.slice(Math.max(0, at - wide), at + wide) + "\n----"); }
  }
}
