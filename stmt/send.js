/* stmt/send.js: THE WORDS A CUSTOMER IS SENT, in one place.
 *
 * The laptop's send sheet (tools/stmt-send.mjs) and Send statement on the master account hand over
 * the same thing, so they say it with the same words: this module holds them, the tool imports it,
 * and the Worker builds each card's message from it. A second copy is how the two would drift, and
 * the message is the one part of the send a customer keeps.
 *
 * NOTHING UNDER stmt/ IMPORTS OUT OF stmt/; the tool imports IN, which is allowed and is the
 * direction that keeps the Worker clean.
 *
 * THE PASSWORD IS NEVER IN A MESSAGE. It goes by its own channel: the card copies it on its own, to the clipboard.
 *
 * THERE IS A SECOND WAY TO SEND ONE: a link that signs them in, so no message carries a password
 * at all. signInMessage below is its words. */

/** The month a date string belongs to, as a customer reads it. */
export function monthNameOf(issue) {
  const d = new Date(String(issue || "") + "T00:00:00Z");
  if (isNaN(d)) return "";
  /* Node and every browser write "Sept" for September in en-GB; the months are named here so a
     statement, a card and a message cannot differ by a letter. */
  const MONTHS = ["January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"];
  return MONTHS[d.getUTCMonth()] + " " + d.getUTCFullYear();
}

/* THE ACCOUNT IS READY, AND IT IS NOT A MONTH. Both messages
 * said "your statement of account for September 2026 is ready" and promised "each monthly statement
 * as it was issued", which was true of a monthly issue and is not true of what this is: ONE LIVE
 * DOCUMENT that keeps up with the orders, beside the prices and the order form. So the message hands
 * over an ACCOUNT rather than a document, says the three things it is for, and says where a question
 * goes. The sealed issues already sent are untouched on disk and no longer open on the page.
 *
 * WHAT IT IS CAREFUL ABOUT: a question goes ON AN ORDER, because that is where the thread lives, and saying "ask us anything" would promise a channel that is not there. */
const INSIDE = "Inside you will find your statement of account, which keeps up with your orders, the "
  + "latest prices, and a form to place an order. If you have a question, write it on the order and I "
  + "will answer you there.";
const KEEPIT = "Keep it on your phone: on an iPhone tap Share, then Add to Home Screen; on Android tap "
  + "the three dots, then Install app.";
/* S1 1.3: ONLY WHERE THE READER REACHES THE DOOR, AND SAID WHERE IT HAPPENS. An iPhone's Home
 * Screen app keeps its own storage, so what Safari remembered never reaches it: the sign-in is made inside
 * the saved app. The link's message does not carry this at all: the link keeps the phone signed in
 * itself (S3 3.4), and never shows the door. */
const REMEMBER = "Open it from there and sign in with Keep me signed in ticked: it stays signed in, and Log out ends it.";

/** The message a customer gets: the link and the username, and no secret. */
export function linkMessage(row) {
  return "Your account is ready to use.\n\n"
    + "Open it here:\n" + row.url + "\n\n"
    + "Username: " + row.user + "\n"
    + "Your password is in a separate message.\n\n"
    + INSIDE + "\n\n" + KEEPIT + " " + REMEMBER;
}

/** THE ONE-TIME LINK (the shared link signs them in). One
 *  message, no password in it, and it says plainly what the link is: theirs, and once. It does not
 *  promise it cannot be forwarded, because it can.
 *  HIS WORD ("short, instil confidence and security, and private ... subtle and simple",
 *  then "Warmer please"): it opens on what he made for them, and "just for you" and "opens once" say the
 *  rest, so it never says private or secure of itself. It names no site address and no Home Screen or
 *  passkey step, which he had cut out by hand from the one he showed: Account, This device holds those, and
 *  the lock is offered once they are in.
 *  "Three days" is SIGNIN_TTL in stmt/signin.js, and the suite holds the two together. Pasted whole
 *  into the door's username field, the door still keeps the username alone; the suite pastes it.
 *  A second argument from an old caller changes nothing. */
export function signInMessage(row) {
  return "I've set up a place for you to order. This link is just for you:\n" + row.url + "\n\n"
    + "Username: " + row.user + "\n"
    + "It opens once, within three days. If it runs out, just ask me for a new one.";
}

/** The second message: the password, and nothing that says which account it opens. */
export function passwordMessage(row) {
  return "Statement password: " + row.pw + "\n\n"
    + "Please keep it to yourself. It opens the statement at the link in the previous message.";
}

/** One line of where an account stands, as the card prints it under the code. */
export function totalsLine(t) {
  if (!t) return "";
  const m = (v) => Number(v || 0).toLocaleString("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return t.n + " order" + (t.n === 1 ? "" : "s") + ", " + m(t.total)
    + (t.owed > 0 ? ", " + m(t.owed) + " outstanding" : "");
}
