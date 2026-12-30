/* test/memo-watch.mjs (docs/plan-engine-rust.html): WATCHING WHAT THE ENGINE MAKES IN A MEMO ON THE DESK, AS DATA.
 * The Desk hands the engine its render's memo as the object itself (snapCtx().memo is RENDER_MEMO, null outside a render or a held task). The engine
 * keeps its own beside that one and writes nothing back (engine/twins.mjs), so nothing is heard there; that it does keep it as long as the Desk holds
 * the object is D4's of test/engine-r2d.mjs. A memo that is any other object crosses as any object does: it is sent whole at each call, and each key
 * the engine made in it is written back. So the watch hands in one of its own for each memo the Desk holds, empty at first as the engine's is.
 * Evaluated in a window, MEMO_WATCH defines
 *   window.__memoWatch(make, skip)   make(key) on each key the engine makes (a figure computed), as the call that made it ends; skip(key) true for a key
 *                                    the engine is to find nothing of, so that it is made again at every call that asks for it. Returns undo().
 * WHAT THE ENGINE ASKS of a memo cannot be heard, and what skip() withholds stands in for it: each call that asks for such a key makes it, so it is
 * heard once a call, with the page as it stood at that call.
 * The watch reads the memo the Desk itself hands in (snapCtx's own getter), never RENDER_MEMO beside it, so a Desk that hands in the wrong object is seen.
 * While that is null the engine is handed an object that nobody keeps: what one call makes the next makes again, but within the one call it is made once,
 * where with no memo at all the engine makes it at each asking. So what must never be worked out with none held is asked by make() itself, which finds
 * RENDER_MEMO null. What the Desk keeps in its own memo (renderMemo) stays there and is not the watch's to hear. */
export const MEMO_WATCH = `window.__memoWatch=function(make,skip){
  var C=snapCtx(),d=Object.getOwnPropertyDescriptor(C,'memo'),kept=new WeakMap();
  var hid=function(k){return !!skip&&skip(k);};
  var own=function(){return new Proxy({},{ownKeys:function(t){return Reflect.ownKeys(t).filter(function(k){return !hid(k);});},
    getOwnPropertyDescriptor:function(t,k){return hid(k)?undefined:Reflect.getOwnPropertyDescriptor(t,k);},
    set:function(t,k,v){if(make)make(k);t[k]=v;return true;}});};
  Object.defineProperty(C,'memo',{configurable:true,enumerable:true,get:function(){
    var R=d.get?d.get.call(C):d.value;if(!R)return own();if(!kept.has(R))kept.set(R,own());return kept.get(R);}});
  return function(){Object.defineProperty(C,'memo',d);};};`;
