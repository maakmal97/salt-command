/* engine/device.mjs: WHICH DEVICE, WHICH BROWSER, AND THE WAY TO NOTIFICATIONS, TO AN INSTALL AND TO SHARING A LOCATION THERE, ONE COPY.
 *
 * The app is used on an iPhone, on Android phones (Chrome, Samsung Internet, Edge, Firefox, Brave), on
 * tablets and on laptops, and what to do for notifications must be clear and told apart for each; every surface must be savable as an
 * app on each. Three surfaces tell it (the Desk, Salt Admin, the Counter), so the reading of the device and the choice of the way
 * are here once: inlined into the master between markers by node tools/engine.mjs --sync, and carried into the statements site as
 * stmt/device.js, byte for byte, by node tools/devicesite.mjs --sync, each with a --check the gate runs.
 *
 * deviceOf reads what the browser says of itself; the page passes it in ({ua, platform, touch, standalone, brave}), so the suite
 * drives every pairing without a browser. A way is a CODE: the Desk and Salt Admin say NOTIFY[code] and INSTALL[code] with fill()
 * ({app} the surface's name, {browser} the browser's); the Counter says its own words for the same codes (stmt/words.js, nfy.<code>
 * and keep.*), every word it shows being keyed there. Each function reads only its arguments, so a page may carry it as text.
 * No backslash and no backtick anywhere in this file: the statements site ships it inside its own script. */
const DEVICE_ENGINE=(function(){
/* the device. An iPad asking for the desktop site says Macintosh and has touch points; an iPhone is iOS in every browser, since
   every iOS browser is Safari's engine. Brave says Chrome in its agent and answers to navigator.brave. */
function deviceOf(e){
  e=e||{};
  var ua=String(e.ua||''), touch=+e.touch||0;
  var ipad=/iPad/.test(ua)||((String(e.platform||'')==='MacIntel'||/Macintosh/.test(ua))&&touch>1);
  /* an Android browser asking for the desktop site says Linux (Samsung Internet on a Galaxy tablet does by default): Samsung still names
     itself, and any other is a touch screen on an ARM Linux that is no Chromebook */
  var ios=ipad||/iPhone|iPod/.test(ua), android=!ios&&(/Android|SamsungBrowser/.test(ua)||(/Linux/.test(ua)&&!/CrOS/.test(ua)&&touch>0&&/arm|aarch64/i.test(String(e.platform||''))));
  var m=/OS ([0-9]+)[_.]([0-9]+)/.exec(ios?ua:''), v=/Version[/]([0-9]+)[.]([0-9]+)/.exec(ios?ua:'');
  var iosv=m?+m[1]*100+(+m[2]):v?+v[1]*100+(+v[2]):0;   /* 1604 is iOS 16.4 */
  var os=ios?'ios':android?'android':/CrOS/.test(ua)?'chromeos':/Windows/.test(ua)?'windows':/Macintosh|Mac OS X/.test(ua)?'mac':/Linux/.test(ua)?'linux':'other';
  var inapp=/WhatsApp|Instagram|FBAN|FBAV|FB_IAB|FBIOS|FB4A|Line[/]|MicroMessenger|; wv[)]/.test(ua);
  var browser=inapp?'inapp':/SamsungBrowser/.test(ua)?'samsung':/EdgA[/]|EdgiOS[/]|Edg[/]/.test(ua)?'edge':/FxiOS[/]|Firefox[/]/.test(ua)?'firefox'
    :/OPR[/]|OPiOS[/]|OPT[/]/.test(ua)?'opera':e.brave?'brave':/CriOS[/]|Chrome[/]|Chromium[/]/.test(ua)?'chrome'
    :(ios||os==='mac')&&/Safari[/]|AppleWebKit[/]/.test(ua)?'safari':'other';
  var kind=ipad?'tablet':ios?'phone':android?(/Mobile/.test(ua)?'phone':'tablet'):'computer';
  return {os:os, browser:browser, kind:kind, installed:!!e.standalone, iosv:iosv};
}
/* THE WAY TO NOTIFICATIONS once they are blocked, or where they cannot be asked for here. iOS takes them only in the app saved to
   the Home Screen, from 16.4, whichever browser saved it, and keeps the switch under the app's own name in Settings. An installed
   Android app keeps its own switch in App info, out of the browser's reach; in a tab each browser keeps one per site, and the
   phone keeps one per browser over it. A computer's browser keeps one per site; Brave sends none until Google's push service is
   allowed in its settings; Safari on a Mac keeps them under Websites. */
function notifyWay(d){
  d=d||{};
  if(d.browser==='inapp') return 'inapp';
  if(d.os==='ios') return d.iosv&&d.iosv<1604?'iosOld':d.installed?'iosApp':'iosTab';
  if(d.os==='android'){
    if(d.installed) return 'droidApp';
    return d.browser==='samsung'?'droidSamsung':d.browser==='firefox'?'droidFirefox':'droidTab';
  }
  if(d.installed) return d.os==='mac'&&d.browser==='safari'?'macApp':'deskApp';
  return d.browser==='safari'?'macSafari':d.browser==='firefox'?'deskFirefox':'deskTab';
}
/* where this browser cannot take them at all: an app's own browser, an iOS too old, an iOS tab (the Home Screen app can), or a
   browser with no push, pointed at those that have it */
function notifyNone(d){
  d=d||{};
  if(d.browser==='inapp') return 'inapp';
  if(d.os==='ios') return (d.iosv&&d.iosv<1604)||d.installed?'iosOld':'iosTab';
  return 'none';
}
/* where the question was answered yes and the subscription still failed: Brave on a computer refuses every one until Google's push
   service is allowed in its settings; elsewhere nothing is known, so '' */
function notifyFail(d){
  d=d||{};
  return d.browser==='brave'&&d.os!=='android'&&d.os!=='ios'?'deskBrave':'';
}
/* THE WAY TO SAVE IT AS AN APP. Every iOS browser from 16.4 adds to the Home Screen from Share. Each Android browser names its own
   menu's line; a computer's Chrome, Edge and Brave show an install mark in the address bar, Safari on a Mac adds to the Dock, and
   Firefox on a computer keeps no app. Already installed is 'done'. */
function installWay(d){
  d=d||{};
  if(d.installed) return 'done';
  if(d.browser==='inapp') return 'inapp';
  if(d.os==='ios') return d.iosv&&d.iosv<1604&&d.browser!=='safari'?'iosSafari':'iosShare';
  if(d.os==='android') return d.browser==='samsung'?'droidSamsung':d.browser==='edge'?'droidEdge':d.browser==='firefox'?'droidFirefox':'droidMenu';
  if(d.browser==='safari') return 'macSafari';
  if(d.browser==='edge') return 'deskEdge';
  if(d.browser==='chrome'||d.browser==='brave'||d.browser==='opera') return 'deskMark';
  return 'deskNone';
}
/* THE WAY TO LET A PAGE READ WHERE THE PHONE IS (a delivery's location must be easy, never easily missed, and never
   only an error). Where the question was answered no, or the phone said no for the page: an app's own browser may share nothing; on iOS
   every browser is an app under Location Services, Safari's pages under Safari Websites (a Home Screen app among them, with no address bar of its own to tap); an installed Android
   app keeps its sites' permissions in the browser that installed it, a tab behind the mark at the left of the address bar, Samsung
   Internet and Firefox their own way; a computer's browser one per site, Safari under Websites, an installed app in its own menu. Each line
   names the layer under it too (iOS's Location Services and its per-site setting, Android's app permission and Location switch, the
   computer's own location setting), since a page told no cannot tell which layer said it. */
function locateWay(d){
  d=d||{};
  if(d.browser==='inapp') return 'inapp';
  if(d.os==='ios') return d.browser==='safari'?(d.installed?'iosApp':'iosSafari'):'iosOther';
  if(d.os==='android'){
    if(d.browser==='samsung') return 'droidSamsung';
    if(d.browser==='firefox') return 'droidFirefox';
    return d.installed?'droidApp':'droidTab';
  }
  if(d.browser==='safari') return 'macSafari';
  if(d.installed) return 'deskApp';
  return d.browser==='firefox'?'deskFirefox':'deskTab';
}
/* where the page was allowed and the phone still could not place itself (its location off, or no fix in time) */
function locateOff(d){
  d=d||{};
  return d.os==='ios'?'offIos':d.os==='android'?'offPhone':'offDesk';
}
/* where the point came back rough (a phone's Precise Location off, or Chrome's Approximate chosen for the site): the switch that makes it exact */
function locatePrecise(d){
  d=d||{};
  if(d.browser==='inapp') return 'inapp';
  if(d.os==='ios') return d.browser==='safari'?'preciseIosSafari':'preciseIos';
  return d.os==='android'?'precisePhone':'preciseDesk';
}
/* the words for the Desk and Salt Admin; the Counter's are its own, keyed in stmt/words.js under the same codes */
var NOTIFY={
  inapp:'This app’s own browser cannot show notifications. Open this page in Safari or Chrome, then turn them on there.',
  iosOld:'Notifications need iOS 16.4 or later. Update the iPhone or iPad in Settings, General, Software Update.',
  iosTab:'On an iPhone or iPad they come only to the app on the Home Screen. Tap Share, then Add to Home Screen, open {app} from the new icon, and turn them on there.',
  iosApp:'Open Settings, then Notifications, then {app}, and turn on Allow Notifications. Then tap again.',
  droidApp:'Touch and hold the icon you opened {app} from, tap App info, then Notifications, turn them on, and tap again.',
  droidTab:'Tap the mark at the left of the address bar, then Permissions, and allow Notifications. If none arrive, open the {kind}’s Settings, Apps, {browser}, Notifications, and turn them on.',
  droidSamsung:'In Samsung Internet, open the menu, then Settings, Sites and downloads, Notifications, and allow this site. If none arrive, open the {kind}’s Settings, Apps, Samsung Internet, Notifications.',
  droidFirefox:'In Firefox, tap the lock at the left of the address bar and allow Notifications, or open the menu, Settings, Site permissions, Notifications. If none arrive, open the {kind}’s Settings, Apps, Firefox, Notifications.',
  deskApp:'Open the app’s menu at the top right, then App info or Site settings, and set Notifications to Allow. The computer’s own notification settings must allow {browser} too.',
  deskTab:'Click the mark at the left of the address bar, then Site settings, and set Notifications to Allow. The computer’s own notification settings must allow {browser} too.',
  deskBrave:'Brave needs Google’s push service for these: open Settings, Privacy and security, turn on Use Google services for push messaging, restart Brave, then allow Notifications from the mark at the left of the address bar.',
  deskFirefox:'Click the mark at the left of the address bar, clear the blocked Notifications, and try again. The computer’s own notification settings must allow Firefox too.',
  none:'This browser cannot take notifications. Chrome, Edge, Safari, Firefox and Samsung Internet can.',
  macApp:'Open the Mac’s System Settings, then Notifications, then {app}, and allow notifications.',
  macSafari:'In Safari, open Settings, Websites, Notifications, and set this site to Allow. The Mac’s System Settings, Notifications must allow Safari too.'
};
var INSTALL={
  done:'{app} is installed on this {kind}.',
  inapp:'Open this page in Safari or Chrome first; an app’s own browser cannot save it.',
  iosShare:'Tap Share (in Safari, under the three dots), then Add to Home Screen, then Add.',
  iosSafari:'Open this page in Safari, tap Share, then Add to Home Screen.',
  droidMenu:'Tap the three dots at the top right, then Add to Home screen or Install app, then Install.',
  droidEdge:'Tap the three dots at the foot, then Add to phone, then Install.',
  /* Samsung Internet saves only a shortcut for every site since early 2026, so its users are sent to Chrome, which installs the app */
  droidSamsung:'Samsung Internet saves only a shortcut for now. Open this page in Chrome, then its menu, then Install app or Add to Home screen.',
  droidFirefox:'Tap the three dots, then Add app to Home screen, then Add.',
  deskMark:'Click the install mark at the end of the address bar, or the menu, then Cast, save and share, then Install page as app.',
  deskEdge:'Click the install mark at the end of the address bar, or the menu, then Apps, then Install this site as an app.',
  macSafari:'In Safari, choose File, then Add to Dock.',
  deskNone:'This browser cannot save it as an app. Chrome, Edge or Safari can; this tab works as it is.'
};
var LOCATE={
  inapp:'This app’s own browser may not share where you are. Open this page in your {kind}’s own browser (the app’s menu often says Open in browser) and try again.',
  iosSafari:'Open Settings, Privacy and Security, Location Services: turn it on, and set Safari Websites to While Using the App. If it still says no, tap the icon at the left of the address bar, then Website Settings, Location, Allow. Then try again.',
  iosApp:'Open Settings, Privacy and Security, Location Services: turn it on, and set Safari Websites to While Using the App. Then try again.',
  iosOther:'Open Settings, Privacy and Security, Location Services: turn it on, and set {browser} to While Using the App. Then try again.',
  droidApp:'Open {browser}, then its menu, Settings, Site settings, Location, and allow this site. If it already does, open the {kind}’s Settings, Apps, {browser}, Permissions, Location, allow it, and turn the {kind}’s Location on. Then try again.',
  droidTab:'Tap the mark at the left of the address bar, then Permissions, and allow Location. If it already does, open the {kind}’s Settings, Apps, {browser}, Permissions, Location, allow it, and turn the {kind}’s Location on. Then try again.',
  droidSamsung:'In Samsung Internet, open the menu, then Settings, Sites and downloads, Site permissions, Location, and allow this site. If it already does, open the {kind}’s Settings, Apps, Samsung Internet, Permissions, Location, and allow it. Then try again.',
  droidFirefox:'In Firefox, tap the lock at the left of the address bar and allow Location. If it already does, open the {kind}’s Settings, Apps, Firefox, Permissions, Location, and allow it. Then try again.',
  deskApp:'Open the app’s menu at the top right, then App info or Site settings, and set Location to Allow. The computer’s own location settings must allow {browser} too. Then try again.',
  deskTab:'Click the mark at the left of the address bar, then Site settings, and set Location to Allow. The computer’s own location settings must allow {browser} too. Then try again.',
  deskFirefox:'Click the mark at the left of the address bar and clear the blocked Location. The computer’s own location settings must allow Firefox too. Then try again.',
  macSafari:'In Safari, open Settings, Websites, Location, and set this site to Allow. The Mac’s System Settings, Privacy and Security, Location Services must allow Safari too. Then try again.',
  offPhone:'Turn on Location (swipe down from the top of the screen), step near a window, and try again.',
  offIos:'Step outside or near a window, and try again.',
  offDesk:'This computer could not find where it is.',
  none:'This browser cannot share where you are.',
  preciseIosSafari:'To be exact, open Settings, Privacy and Security, Location Services, Safari Websites, turn on Precise Location, and try again.',
  preciseIos:'To be exact, open Settings, Privacy and Security, Location Services, {browser}, turn on Precise Location, and try again.',
  precisePhone:'To be exact, choose Precise when {browser} asks. If it does not ask, touch and hold the {browser} icon, tap App info, Permissions, Location, turn on Use precise location, and try again.',
  preciseDesk:'A computer often finds itself only roughly; a map link gives the exact spot.'
};
var BROWSER={safari:'Safari', chrome:'Chrome', edge:'Edge', firefox:'Firefox', samsung:'Samsung Internet', brave:'Brave', opera:'Opera', inapp:'the browser', other:'the browser'};
/* a line with its slots filled: {app}, and the device's {browser} and {kind} */
function say(line, d, app){
  d=d||{};
  return String(line||'').replace(/[{]app[}]/g, app||'this app').replace(/[{]browser[}]/g, BROWSER[d.browser]||'the browser')
    .replace(/[{]kind[}]/g, d.kind==='computer'?'computer':d.kind==='tablet'?'tablet':'phone');
}
return {deviceOf:deviceOf, notifyWay:notifyWay, notifyNone:notifyNone, notifyFail:notifyFail, installWay:installWay, locateWay:locateWay, locateOff:locateOff, locatePrecise:locatePrecise, NOTIFY:NOTIFY, INSTALL:INSTALL, LOCATE:LOCATE, BROWSER:BROWSER, say:say};
})();
export default DEVICE_ENGINE;
