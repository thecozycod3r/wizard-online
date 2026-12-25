// The home page's one question to the referee server: which tables am I sitting at, and how have I done?
// Only asks when this browser is already signed in, so the home page never shows a sign-in screen.
import { refereeWs } from "./config.js";
const LOCAL = ["localhost", "127.0.0.1"].includes(location.hostname);
const signedIn = () => { try { return LOCAL ? !!localStorage.getItem("tn-test-uid") : Object.keys(localStorage).some(k => /^sb-.*-auth-token/.test(k)); } catch { return false; } };

async function token() {
  if (LOCAL) return "test:" + localStorage.getItem("tn-test-uid");
  const { supabase } = await import("./net.js"), { data } = await (await supabase()).auth.getSession();
  return data?.session?.access_token || null;
}
export async function loadHome() {
  if (!signedIn()) return null;
  const jwt = await token().catch(() => null); if (!jwt) return null;
  return new Promise(done => {
    let ws; const end = v => { clearTimeout(t); try { ws?.close(); } catch { /* closed */ } done(v); };
    const t = setTimeout(() => end(null), 8000);
    try { ws = new WebSocket(refereeWs()); } catch { return end(null); }
    ws.onopen = () => ws.send(JSON.stringify({ t: "home", jwt }));
    ws.onmessage = e => { try { const m = JSON.parse(e.data); end(m.t === "home" ? m : null); } catch { end(null); } };
    ws.onerror = () => end(null);
  });
}
