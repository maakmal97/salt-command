/* stmt/version.js: THE ONE VERSION EVERY SCREEN SHOWS, small, at its foot on the right: Salt Desk, Salt Admin, Salt Counter, the
 * staff page and the doors. A v and three figures: major, minor, fix. tools/bump.mjs raises it as a version is made
 * (tools/version.mjs), a fold from the phone never does, and the master's screen carries the same words (--sync, held by the gate).
 * Ambient's stylesheet draws it from the attribute; no page writes it anywhere else.
 */
export const APP_VERSION = "v5.11.0";
export const AT_VERSION = ' data-amb-version="' + APP_VERSION + '"';
