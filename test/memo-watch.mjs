/* test/memo-watch.mjs (docs/plan-engine-rust.html): WATCHING THE ENGINE'S MEMO ON THE DESK, AS DATA.
 * The Desk hands the engine its render's memo as the object itself (snapCtx().memo is RENDER_MEMO, null outside a render or a held
 * task), and the engine reads and writes it by key. A section that counts what the engine asks of the memo, or what it makes, watches
 * that object. Evaluated in a window, MEMO_WATCH defines
 *   window.__memoWatch(ask, make, skip)   ask(key) on each key the engine asks for, make(key) on each key it makes (a figure computed),
 *                                         skip(key) true for a key it is to keep nothing of (made fresh at every ask). Returns undo().
 * The watch reads the memo the Desk itself hands in (snapCtx's own getter), never RENDER_MEMO beside it, so a Desk that hands in the wrong object
 * is seen. While that is null the engine is handed an object that keeps nothing, so every ask is a make, as a call with no memo computes fresh;
 * otherwise the object handed in is read and written through a Proxy, one per memo object, so the render keeps what it keeps.
 * Nothing here runs the engine's work for it: a Proxy's traps see keys and values, and the engine computes as it does on the page.
 *
 * THE COMPILED ENGINE keeps the render's memo on its own side and asks nothing of the object, so a section that listens takes its window by listening(). */
import { openMaster } from "../tools/payload.mjs";

/** The window the engine can be heard in: `w` where the page carries the engine's JavaScript, else another on the same master with the JavaScript put back in it,
 *  the source the compiled engine is written from. `shut()` closes it where it is another. */
export async function listening(w, opts = {}) {
  if (!w.ENGINE_PAGE) return { w, shut() {} };
  const other = (await openMaster(process.env.SALT_MASTER || undefined, { ...opts, modules: true })).w;
  return { w: other, shut() { try { other.close(); } catch { /* best effort */ } } };
}
export const MEMO_WATCH = `window.__memoWatch=function(ask,make,skip){
  var C=snapCtx(),d=Object.getOwnPropertyDescriptor(C,'memo'),seen=new WeakMap();
  var none=new Proxy({},{has:function(t,k){if(ask)ask(k);return false;},set:function(t,k){if(make)make(k);return true;}});
  Object.defineProperty(C,'memo',{configurable:true,enumerable:true,get:function(){
    var R=d.get?d.get.call(C):d.value;if(!R)return none;var p=seen.get(R);
    if(!p){p=new Proxy(R,{has:function(t,k){if(ask)ask(k);return !(skip&&skip(k))&&(k in t);},
      set:function(t,k,v){if(make)make(k);if(!(skip&&skip(k)))t[k]=v;return true;}});seen.set(R,p);}
    return p;}});
  return function(){Object.defineProperty(C,'memo',d);};};`;
