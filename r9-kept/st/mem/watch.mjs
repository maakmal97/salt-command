/* watch.mjs: --import it: the heap, what stands outside it and the clock, every five seconds, on stderr */
const t0 = Date.now(); const line = () => { const m = process.memoryUsage(); process.stderr.write(`  ${((Date.now() - t0) / 1000).toFixed(0)} s heap ${(m.heapUsed / 1048576).toFixed(0)} MB, outside ${(m.external / 1048576).toFixed(0)}, all ${(m.rss / 1048576).toFixed(0)}\n`); };
setInterval(line, 5000).unref(); process.on("exit", line);
