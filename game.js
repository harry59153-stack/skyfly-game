const $ = id => document.getElementById(id);
const socket = io();
let points = 1000, currentRound = 0, phase = "waiting", collected = false;
function fmt(n){ return Number(n).toLocaleString("en-IN"); }
function renderState(s){
  currentRound = s.roundId; phase = s.phase;
  $("round").textContent = "राउंड #" + s.roundId;
  $("mult").textContent = Number(s.multiplier || 1).toFixed(2) + "x";
  $("online").textContent = "ऑनलाइन खिलाड़ी: " + s.online + " / 100";
  $("collect").disabled = !(s.phase === "flying" && !collected);
  $("status").textContent = s.phase === "flying" ? "● उड़ान जारी" : s.phase === "ended" ? "✕ राउंड समाप्त" : "अगला राउंड शुरू होगा";
  const rise = Math.min(100, Math.max(0,(s.multiplier-1)*18));
  $("plane").style.transform = `translate(${Math.min(55,(s.multiplier-1)*12)}px,${-rise}px) rotate(-12deg)`;
  if (s.phase === "waiting" || (s.phase === "flying" && s.roundId !== window.lastRound)) collected = false;
  window.lastRound = s.roundId;
  $("collect").disabled = !(s.phase === "flying" && !collected);
  $("history").innerHTML = (s.history || []).map(x => `<div class="row"><span>राउंड #${x.roundId}</span><b>${Number(x.multiplier).toFixed(2)}x</b></div>`).join("") || '<p class="muted">अभी कोई राउंड नहीं</p>';
}
socket.on("connect", () => $("connection").textContent = "● सर्वर जुड़ा हुआ");
socket.on("disconnect", () => $("connection").textContent = "सर्वर से कनेक्शन टूट गया");
socket.on("welcome", data => { points = data.points; $("points").textContent = fmt(points); renderState(data.state); });
socket.on("state", renderState);
socket.on("full", data => { $("status").textContent = data.message; $("collect").disabled = true; });
socket.on("collected", data => { points = data.points; $("points").textContent = fmt(points); collected = true; $("collect").disabled = true; $("status").textContent = `✓ +${fmt(data.award)} पॉइंट्स कलेक्ट हुए`; });
socket.on("leaderboard", rows => {
  $("leaders").innerHTML = rows.map((p,i)=>`<div class="row"><span>${i+1}. ${escapeText(p.name)}</span><b>${fmt(p.points)}</b></div>`).join("") || '<p class="muted">खिलाड़ियों की प्रतीक्षा…</p>';
});
function escapeText(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
$("collect").addEventListener("click",()=>{if(phase==="flying"&&!collected)socket.emit("collect");});
