// Google sign-in for every table (Supabase Auth, any Google account).
// A signed-in player's seat is tied to their Google account, so they can pick their seat back up from any device
// with the room code, and nobody else can take that seat. The name shown at the table is still theirs to choose.
//
//   const user = await requireUser()   // shows the sign-in screen until the player is signed in → { id, email, name, given, pic }
//   currentUser()                      // the signed-in user, or null (sync, after requireUser resolved)
//   logJoin(game, code)                // remember who played what (players + joins tables)
//   signOut()
//
// Local testing: on localhost / 127.0.0.1 sign-in is skipped and each browser gets its own made-up user (like a real sign-in), so the
// multi-browser test suites keep working. Add ?auth=1 to the URL to test the real sign-in locally.

import { supabase } from "./net.js";

// Google's own button (Google Identity Services): the sign-in names this site, not the Supabase address.
// If it can't load (blocked script, odd browser), the plain button falls back to the redirect sign-in.
const GOOGLE_CLIENT_ID = "552231357330-3uqj2pigjm79popgmgj2pq5l8dvllu09.apps.googleusercontent.com";

const LOCAL = ["localhost", "127.0.0.1"].includes(location.hostname) && !new URLSearchParams(location.search).has("auth");
let USER = null, waiting = null;

function fromSession(s) {
  const u = s?.user; if (!u) return null;
  const m = u.user_metadata || {};
  const name = m.full_name || m.name || m.custom_claims?.global_name || m.preferred_username || m.user_name || (u.email || "").split("@")[0] || "Player";
  return { id: u.id, email: u.email || "", name, given: (m.given_name || name.split(" ")[0] || "").slice(0, 18), pic: m.avatar_url || m.picture || "" };
}
function fakeUser() {
  let id = localStorage.getItem("tn-test-uid");
  if (!id) { id = crypto.randomUUID(); localStorage.setItem("tn-test-uid", id); }
  return { id, email: "", name: "Tester", given: "", pic: "", test: true };
}

export const currentUser = () => USER;

// the sign-in token the referee server checks (refreshed by Supabase as it nears expiry)
export async function idToken() {
  const u = await requireUser();
  if (u.test) return "test:" + u.id;
  const sb = await supabase();
  const { data } = await sb.auth.getSession();
  if (!data?.session) throw new Error("signed out");
  return data.session.access_token;
}

export function requireUser() {
  if (waiting) return waiting;
  waiting = (async () => {
    if (LOCAL) return (USER = fakeUser());
    const sb = await supabase();
    const { data } = await sb.auth.getSession();   // also finishes a sign-in that just came back from Google
    USER = fromSession(data?.session);
    if (USER) { track(); return USER; }
    return new Promise(done => {
      const box = gate(sb);
      sb.auth.onAuthStateChange((_e, s) => {
        const u = fromSession(s);
        if (u && !USER) { USER = u; box.remove(); track(); done(USER); }
      });
    });
  })();
  return waiting;
}

export async function signOut() {
  if (LOCAL) return;
  const sb = await supabase();
  await sb.auth.signOut();
  location.reload();
}

// ---------------------------------------------------------------- who played (Dhruv's player list)
async function track() {
  if (!USER || USER.test) return;
  try {
    if (!localStorage.getItem("g4f-name") && USER.given) {
      localStorage.setItem("g4f-name", JSON.stringify(USER.given));
      const nm = document.getElementById("nm");   // the name box is already on screen: fill it in if it's still empty
      if (nm && !nm.value) nm.value = USER.given;
    }
    const sb = await supabase();
    await sb.from("tn_players").upsert({ id: USER.id, email: USER.email, name: USER.name, picture: USER.pic, last_seen: new Date().toISOString() });
  } catch { /* never block a game over this */ }
}
export async function logJoin(game, code, seatName) {
  if (!USER || USER.test) return;
  try {
    const sb = await supabase();
    await sb.from("tn_joins").insert({ user_id: USER.id, game: String(game).replace(/-+$/, ""), code, seat_name: seatName || null });
  } catch { /* ignore */ }
}

// ---------------------------------------------------------------- the sign-in screen
function gate(sb) {
  const el = document.createElement("div");
  el.id = "tn-auth";
  el.innerHTML = `<style>
    #tn-auth{position:fixed;inset:0;z-index:2147483000;display:grid;grid-template-columns:minmax(0,1fr);place-items:center;padding:24px 14px;
      background:radial-gradient(120% 90% at 50% 0%,#2a1f4a 0%,#0e0b18 70%);color:#f4efe6;font:16px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif}
    #tn-auth .card{width:min(380px,100%);text-align:center}
    #tn-auth h1{font-size:30px;line-height:1.1;margin:0 0 10px;letter-spacing:-.01em}
    #tn-auth p{margin:0 0 22px;color:#c9c2d6}
    #tn-auth button{display:inline-flex;align-items:center;justify-content:center;gap:12px;width:100%;min-height:52px;border:0;border-radius:14px;
      background:#fff;color:#1f1f1f;font:600 17px system-ui,-apple-system,sans-serif;cursor:pointer;box-shadow:0 6px 24px rgba(0,0,0,.35)}
    #tn-auth button:active{transform:scale(.98)}
    #tn-auth button[disabled]{opacity:.6}
    #tn-auth small{display:block;margin-top:16px;font-size:13px;color:#8f879e}
    #tn-auth .gis{display:flex;justify-content:center;min-height:44px}
    #tn-auth .gis:empty{display:none}
    #tn-auth .gis:not(:empty) + .fallback{display:none}
    #tn-auth small a{color:#b5a6d6}
    #tn-auth .more{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px}
    #tn-auth .more:empty{display:none}
    #tn-auth .more button{min-height:46px;font-size:15px;border-radius:12px;gap:8px;box-shadow:none}
    #tn-auth .more button:last-child:nth-child(odd){grid-column:1/-1}
    #tn-auth .err{color:#ff9a8a;margin-top:12px;font-size:14px;min-height:1em}
  </style>
  <div class="card">
    <h1>Sign in to play</h1>
    <p>Sign in once so your seat follows you. Rejoin from any phone with the room code, and nobody else can take your place. You still pick the name the table sees.</p>
    <div class="gis"></div>
    <button type="button" class="fallback"><svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>Continue with Google</button>
    <div class="more"></div>
    <div class="err"></div>
    <small>We keep your name and email to save your seat and, now and then, tell you about new games. <a href="/privacy.html" target="_blank" rel="noopener">Privacy</a></small>
  </div>`;
  const btn = el.querySelector("button"), err = el.querySelector(".err");
  btn.onclick = async () => {
    btn.disabled = true; err.textContent = "";
    const { error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.href.split("#")[0], queryParams: { prompt: "select_account" } } });
    if (error) { btn.disabled = false; err.textContent = "Couldn't start Google sign-in. Try again."; }
  };
  otherLogins(sb, el.querySelector(".more"), err);
  (document.body || document.documentElement).append(el);
  googleButton(sb, el.querySelector(".gis"), err).catch(() => { /* fallback button stays */ });
  return el;
}

// Discord, Facebook, GitHub, Spotify, X: a button for each one that is switched on in Supabase (Authentication → Providers)
const OTHERS = [
  ["discord", "Discord", "#5865F2", "#fff"], ["facebook", "Facebook", "#1877F2", "#fff"], ["github", "GitHub", "#24292f", "#fff"],
  ["spotify", "Spotify", "#1DB954", "#000"], ["twitter", "X", "#000", "#fff"],
];
async function otherLogins(sb, box, err) {
  let on = {};
  try {
    const { CONFIG } = await import("./config.js");
    const r = await fetch(`${CONFIG.supabaseUrl}/auth/v1/settings`, { headers: { apikey: CONFIG.supabaseKey } });
    on = (await r.json()).external || {};
  } catch { return; }
  for (const [id, label, bg, fg] of OTHERS) {
    if (!on[id]) continue;
    const b = document.createElement("button");
    b.type = "button"; b.textContent = label; b.style.background = bg; b.style.color = fg;
    if (bg === "#000") b.style.border = "1px solid #444";
    b.onclick = async () => {
      b.disabled = true; err.textContent = "";
      const { error } = await sb.auth.signInWithOAuth({ provider: id, options: { redirectTo: location.href.split("#")[0] } });
      if (error) { b.disabled = false; err.textContent = `Couldn't start ${label} sign-in. Try again.`; }
    };
    box.append(b);
  }
}

async function googleButton(sb, box, err) {
  await new Promise((ok, bad) => {
    if (window.google?.accounts?.id) return ok();
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client"; s.async = true;
    s.onload = ok; s.onerror = bad;
    document.head.append(s);
    setTimeout(() => bad(new Error("slow")), 8000);
  });
  // Supabase checks the token's nonce against the SHA-256 of the raw nonce we hand it
  const raw = crypto.randomUUID() + crypto.randomUUID();
  const hashed = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw)))].map(b => b.toString(16).padStart(2, "0")).join("");
  google.accounts.id.initialize({
    client_id: GOOGLE_CLIENT_ID, nonce: hashed, ux_mode: "popup", use_fedcm_for_prompt: true, itp_support: true,
    callback: async ({ credential }) => {
      err.textContent = "";
      const { error } = await sb.auth.signInWithIdToken({ provider: "google", token: credential, nonce: raw });
      if (error) err.textContent = "Sign-in didn't go through. Try again.";
    },
  });
  // the empty box is hidden, so measure the card around it; Google's button has a fixed width and must fit the phone
  const cs = getComputedStyle(box.parentElement), room = box.parentElement.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const w = Math.round(Math.max(200, Math.min(380, room || 320)));
  google.accounts.id.renderButton(box, { type: "standard", theme: "outline", size: "large", shape: "pill", text: "continue_with", logo_alignment: "center", width: w });
}
