// Supabase Realtime broadcast is the transport when both values are set; otherwise PeerJS.
// The anon key is public by design (it ships in every Supabase web app). Never put the service_role key here.
export const CONFIG = {
  refereeUrl: "wss://129-225-69-137.sslip.io/ws",   // the Table Night referee server (server/, on Oracle)
  supabaseUrl: "https://unbfxlwruokzidaisqdl.supabase.co",
  supabaseKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVuYmZ4bHdydW9remlkYWlzcWRsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTIxNDE0ODYsImV4cCI6MjEwNzcxNzQ4Nn0.HlDpgIfJdcyuzRU0fBKLOUUlQ4txqNmqVJ25cS4bW2Q",
};
