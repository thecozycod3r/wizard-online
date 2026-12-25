// Supabase Realtime broadcast is the transport when both values are set; otherwise PeerJS.
// The anon key is public by design (it ships in every Supabase web app). Never put the service_role key here.
// where the referee is: the live one, or a local one when the site runs on this machine (?liveref=1 forces the live one)
export const refereeWs = () => (typeof location !== "undefined" && ["localhost", "127.0.0.1"].includes(location.hostname) && !new URLSearchParams(location.search).has("liveref") ? `ws://${location.hostname}:8787/ws` : CONFIG.refereeUrl);
export const CONFIG = {
  refereeUrl: "wss://129-225-69-137.sslip.io/ws",   // the Table Night referee server (server/, on Oracle)
  supabaseUrl: "https://unbfxlwruokzidaisqdl.supabase.co",
  supabaseKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVuYmZ4bHdydW9remlkYWlzcWRsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTIxNDE0ODYsImV4cCI6MjEwNzcxNzQ4Nn0.HlDpgIfJdcyuzRU0fBKLOUUlQ4txqNmqVJ25cS4bW2Q",
};
