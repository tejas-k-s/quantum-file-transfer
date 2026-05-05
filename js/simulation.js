/* ===============================================================
   QuantumShield — Simulation Engine
   Phase 1: Classical Transfer
   Phase 2: MITM Attack
   Phase 3: QKD (BB84)
   Phase 4: Secure Quantum Transfer
   =============================================================== */

'use strict';

// ─────────────────────────────────────────────────────────────
// STATE
// ─────────────────────────────────────────────────────────────
const state = {
  phase: 1,
  transferring: false,
  paused: false,
  fileSelected: false,
  fileName: 'demo_project_alpha.zip',
  fileSize: 4718592,   // 4.5 MB
  totalPackets: 48,
  packetsSent: 0,
  packetsReceived: 0,
  packetsDropped: 0,
  bytesReceived: 0,
  progress: 0,
  startTime: null,
  transferTimer: null,
  clockTimer: null,
  simSeconds: 0,
  fileHash: 'a3f2c1d8e9b4726f',
  receivedHash: 'a3f2c1d8e9b4726f',
  bb84AliceBits: [],
  bb84BobBits: [],
  siftedKey: '',
  quantumKeyEstablished: false,
};

// ─────────────────────────────────────────────────────────────
// CANVAS / NETWORK VISUALIZER
// ─────────────────────────────────────────────────────────────
const canvas = document.getElementById('networkCanvas');
const ctx = canvas.getContext('2d');

let nodes = {};
let packets = [];
let hackParticles = [];
let quantumBeam = null;
let animFrameId = null;

function resizeCanvas() {
  const wrapper = document.getElementById('vizWrapper');
  canvas.width = wrapper.clientWidth;
  canvas.height = wrapper.clientHeight;
  initNodes();
}

function initNodes() {
  const W = canvas.width, H = canvas.height;
  nodes = {
    alice: { x: W * 0.12, y: H * 0.5, label: 'Alice', icon: '👤', color: '#00b4ff', radius: 30 },
    router1: { x: W * 0.33, y: H * 0.35, label: 'Router A', icon: '◈', color: '#8892b0', radius: 20 },
    router2: { x: W * 0.5,  y: H * 0.65, label: 'Router B', icon: '◈', color: '#8892b0', radius: 20 },
    hacker:  { x: W * 0.45, y: H * 0.2,  label: 'HACKER',   icon: '☠', color: '#ff2d55', radius: 26, visible: false },
    bob:     { x: W * 0.88, y: H * 0.5,  label: 'Bob',      icon: '👥', color: '#a855f7', radius: 30 },
  };
}

// Paths between nodes
function getPath(from, to) {
  return [nodes[from], nodes.router1, nodes.router2, nodes[to]];
}

function getHackerPath(from) {
  return [nodes[from], nodes.router1, nodes.hacker];
}

// Draw a glowing node
function drawNode(node, phase) {
  if (!node.visible && node.label === 'HACKER') return;

  const { x, y, radius, color, label, icon } = node;
  const isHacker = label === 'HACKER';
  const isQuantumPhase = phase >= 3 && !isHacker;
  const nodeColor = isQuantumPhase && !isHacker ? '#a855f7' : color;

  // Outer glow
  const glow = ctx.createRadialGradient(x, y, radius * 0.5, x, y, radius * 2.5);
  glow.addColorStop(0, nodeColor + '44');
  glow.addColorStop(1, 'transparent');
  ctx.beginPath();
  ctx.arc(x, y, radius * 2.5, 0, Math.PI * 2);
  ctx.fillStyle = glow;
  ctx.fill();

  // Circle body
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  const grad = ctx.createRadialGradient(x - radius * 0.3, y - radius * 0.3, 1, x, y, radius);
  grad.addColorStop(0, nodeColor + 'cc');
  grad.addColorStop(1, nodeColor + '44');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = nodeColor;
  ctx.lineWidth = isHacker ? 2.5 : 1.5;
  if (isHacker) {
    ctx.setLineDash([4, 3]);
  }
  ctx.stroke();
  ctx.setLineDash([]);

  // Icon
  ctx.font = `${isHacker ? 18 : 16}px serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(icon, x, y);

  // Label
  ctx.font = '600 11px Inter, sans-serif';
  ctx.fillStyle = nodeColor;
  ctx.fillText(label, x, y + radius + 14);
}

// Draw a connection line
function drawLink(a, b, color, dashed = false, alpha = 0.4) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = dashed ? 1 : 2;
  if (dashed) ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

// Draw quantum entanglement beam
function drawQuantumBeam(t) {
  const alice = nodes.alice, bob = nodes.bob;
  const W = canvas.width;
  const segments = 40;

  ctx.save();
  for (let layer = 0; layer < 3; layer++) {
    ctx.beginPath();
    ctx.moveTo(alice.x, alice.y);
    for (let i = 0; i <= segments; i++) {
      const progress = i / segments;
      const x = alice.x + (bob.x - alice.x) * progress;
      const amplitude = (layer + 1) * 8 * Math.sin(progress * Math.PI);
      const y = alice.y + (bob.y - alice.y) * progress
               + amplitude * Math.sin(progress * 12 + t * 3 + layer * 2);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    const colors = ['rgba(168,85,247,0.7)', 'rgba(192,132,252,0.45)', 'rgba(99,102,241,0.3)'];
    ctx.strokeStyle = colors[layer];
    ctx.lineWidth = 3 - layer;
    ctx.stroke();
  }

  // Photon particles on the beam
  for (let p = 0; p < 5; p++) {
    const progress = ((t * 0.2 + p / 5) % 1);
    const x = alice.x + (bob.x - alice.x) * progress;
    const y = alice.y + (bob.y - alice.y) * progress
             + 6 * Math.sin(progress * Math.PI) * Math.sin(progress * 12 + t * 3);
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    const pg = ctx.createRadialGradient(x, y, 0, x, y, 4);
    pg.addColorStop(0, '#fff');
    pg.addColorStop(1, 'rgba(168,85,247,0)');
    ctx.fillStyle = pg;
    ctx.fill();
  }
  ctx.restore();
}

// Animate a packet along a path
function spawnPacket(pathKey, color, label, onArrive, hijack = false) {
  const pathNodes = pathKey === 'main'
    ? [nodes.alice, nodes.router1, nodes.router2, nodes.bob]
    : [nodes.router1, nodes.hacker];

  packets.push({
    path: pathNodes,
    seg: 0,
    t: 0,
    speed: 0.018 + Math.random() * 0.008,
    color,
    label,
    size: 7,
    onArrive,
    hijack,
    dead: false,
  });
}

function updatePackets(dt) {
  packets.forEach(p => {
    if (p.dead) return;
    p.t += p.speed;
    if (p.t >= 1) {
      p.seg++;
      p.t = 0;
      if (p.seg >= p.path.length - 1) {
        p.dead = true;
        if (p.onArrive) p.onArrive();
      }
    }
  });
  packets = packets.filter(p => !p.dead || p.t < 1);
}

function drawPacket(p) {
  if (p.seg >= p.path.length - 1) return;
  const a = p.path[p.seg], b = p.path[p.seg + 1];
  const x = a.x + (b.x - a.x) * p.t;
  const y = a.y + (b.y - a.y) * p.t;

  // Glow
  const glow = ctx.createRadialGradient(x, y, 0, x, y, p.size * 2.5);
  glow.addColorStop(0, p.color + 'cc');
  glow.addColorStop(1, 'transparent');
  ctx.beginPath();
  ctx.arc(x, y, p.size * 2.5, 0, Math.PI * 2);
  ctx.fillStyle = glow;
  ctx.fill();

  // Core
  ctx.beginPath();
  ctx.arc(x, y, p.size, 0, Math.PI * 2);
  ctx.fillStyle = p.color;
  ctx.fill();

  // Label
  if (p.label) {
    ctx.font = '9px JetBrains Mono, monospace';
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.label, x, y - p.size - 8);
  }
}

// Hack spark particles
function spawnHackParticles() {
  const h = nodes.hacker;
  for (let i = 0; i < 20; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 0.5 + Math.random() * 2;
    hackParticles.push({
      x: h.x, y: h.y,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      life: 1, decay: 0.02 + Math.random() * 0.03,
      color: Math.random() > 0.5 ? '#ff2d55' : '#ff6b35',
      size: 2 + Math.random() * 3,
    });
  }
}

function updateHackParticles() {
  hackParticles.forEach(p => {
    p.x += p.vx; p.y += p.vy; p.life -= p.decay; p.vy += 0.02;
  });
  hackParticles = hackParticles.filter(p => p.life > 0);
}

function drawHackParticles() {
  hackParticles.forEach(p => {
    ctx.save();
    ctx.globalAlpha = p.life;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
    ctx.fillStyle = p.color;
    ctx.fill();
    ctx.restore();
  });
}

// ─────────────────────────────────────────────────────────────
// MAIN RENDER LOOP
// ─────────────────────────────────────────────────────────────
let lastTime = 0;
function render(now) {
  const dt = (now - lastTime) / 1000 || 0;
  lastTime = now;
  const t = now / 1000;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Background grid
  drawGrid();

  const ph = state.phase;

  if (ph >= 3) {
    // Quantum beam
    drawQuantumBeam(t);
  } else {
    // Classical links
    drawLink(nodes.alice, nodes.router1, '#00b4ff', false, 0.3);
    drawLink(nodes.router1, nodes.router2, '#00b4ff', false, 0.3);
    drawLink(nodes.router2, nodes.bob, '#00b4ff', false, 0.3);
  }

  // Hacker links (phase 2)
  if (ph === 2 && nodes.hacker.visible) {
    drawLink(nodes.router1, nodes.hacker, '#ff2d55', true, 0.6);
    drawLink(nodes.hacker, nodes.router2, '#ff2d55', true, 0.45);
  }

  // Nodes
  Object.values(nodes).forEach(n => drawNode(n, ph));

  // Packets
  updatePackets(dt);
  packets.forEach(drawPacket);

  // Hack particles
  updateHackParticles();
  drawHackParticles();

  animFrameId = requestAnimationFrame(render);
}

function drawGrid() {
  const W = canvas.width, H = canvas.height;
  ctx.save();
  ctx.strokeStyle = 'rgba(100,120,200,0.06)';
  ctx.lineWidth = 1;
  const step = 40;
  for (let x = 0; x < W; x += step) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
  }
  for (let y = 0; y < H; y += step) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }
  ctx.restore();
}

// ─────────────────────────────────────────────────────────────
// CLOCK
// ─────────────────────────────────────────────────────────────
function startClock() {
  if (state.clockTimer) return;
  state.simSeconds = 0;
  state.clockTimer = setInterval(() => {
    state.simSeconds++;
    document.getElementById('viz-clock').textContent = formatTime(state.simSeconds);
  }, 1000);
}

function formatTime(s) {
  const h = String(Math.floor(s / 3600)).padStart(2, '0');
  const m = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const sec = String(s % 60).padStart(2, '0');
  return `${h}:${m}:${sec}`;
}

function getTimestamp() {
  return formatTime(state.simSeconds);
}

// ─────────────────────────────────────────────────────────────
// LOGGING HELPERS
// ─────────────────────────────────────────────────────────────
function addLog(panelId, msg, type = 'info') {
  const log = document.getElementById(panelId);
  const entry = document.createElement('div');
  entry.className = 'log-entry';
  entry.innerHTML = `<span class="log-time">${getTimestamp()}</span><span class="log-msg-${type}">${msg}</span>`;
  log.prepend(entry);
  // Trim to 80 entries
  while (log.children.length > 80) log.removeChild(log.lastChild);
}

function addAlert(panelId, msg, type = 'info') {
  const panel = document.getElementById(panelId);
  const alert = document.createElement('div');
  alert.className = `alert alert-${type}`;
  const icon = { info: '🌐', danger: '🚨', quantum: '⚛️', success: '✅' }[type] || '•';
  alert.innerHTML = `<span>${icon}</span><span>${msg}</span>`;
  panel.prepend(alert);
  while (panel.children.length > 10) panel.removeChild(panel.lastChild);
}

function addTimeline(msg, type = 'info') {
  const tl = document.getElementById('eventTimeline');
  const ev = document.createElement('div');
  ev.className = `timeline-event t-${type}`;
  ev.innerHTML = `
    <span class="timeline-time">${getTimestamp()}</span>
    <span class="timeline-dot"></span>
    <span class="timeline-msg">${msg}</span>`;
  tl.prepend(ev);
  while (tl.children.length > 40) tl.removeChild(tl.lastChild);
}

// ─────────────────────────────────────────────────────────────
// FILE SELECTION
// ─────────────────────────────────────────────────────────────
function handleFileSelect(event) {
  const file = event.target.files[0];
  if (!file) return;
  setSelectedFile(file.name, file.size);
}

function handleFileDrop(event) {
  event.preventDefault();
  document.getElementById('filePicker').classList.remove('dragover');
  const file = event.dataTransfer.files[0];
  if (!file) return;
  setSelectedFile(file.name, file.size);
}

function setSelectedFile(name, size) {
  state.fileName = name;
  state.fileSize = size;
  state.fileHash = generateHash();
  state.receivedHash = state.fileHash;
  state.fileSelected = true;

  document.getElementById('selectedFileName').textContent = name;
  document.getElementById('selectedFileSize').textContent = formatBytes(size);
  document.getElementById('selectedFileInfo').style.display = 'flex';
  document.getElementById('filePicker').style.display = 'none';
  document.getElementById('sendBtn').disabled = false;

  addLog('u1-log', `File selected: ${name} (${formatBytes(size)})`, 'info');
  addTimeline(`File selected: ${name}`, 'info');

  // Update transfer packet count based on size
  state.totalPackets = Math.max(12, Math.min(60, Math.floor(size / 100000)));
}

function useDemoFile() {
  setSelectedFile('project_alpha_classified.zip', 4718592);
  // Show hash
  document.getElementById('u2-hash-expected').textContent = state.fileHash;
  addLog('u1-log', 'Demo file loaded: project_alpha_classified.zip (4.5 MB)', 'success');
}

function formatBytes(b) {
  if (b > 1048576) return (b / 1048576).toFixed(1) + ' MB';
  if (b > 1024) return (b / 1024).toFixed(0) + ' KB';
  return b + ' B';
}

function generateHash() {
  const chars = '0123456789abcdef';
  return Array.from({ length: 16 }, () => chars[Math.floor(Math.random() * 16)]).join('');
}

// ─────────────────────────────────────────────────────────────
// PHASE MANAGEMENT
// ─────────────────────────────────────────────────────────────
function goToPhase(n) {
  if (n === state.phase) return;
  if (n < 1 || n > 4) return;
  state.phase = n;
  applyPhaseUI(n);
}

function advancePhase() {
  if (state.phase >= 4) return;
  state.phase++;
  applyPhaseUI(state.phase);
}

function resetSimulation() {
  // Stop timers
  if (state.transferTimer) { clearInterval(state.transferTimer); state.transferTimer = null; }
  if (state.clockTimer) { clearInterval(state.clockTimer); state.clockTimer = null; }

  // Reset state
  Object.assign(state, {
    phase: 1,
    transferring: false,
    fileSelected: false,
    fileName: 'demo_project_alpha.zip',
    fileSize: 4718592,
    totalPackets: 48,
    packetsSent: 0,
    packetsReceived: 0,
    packetsDropped: 0,
    bytesReceived: 0,
    progress: 0,
    simSeconds: 0,
    bb84AliceBits: [],
    bb84BobBits: [],
    siftedKey: '',
    quantumKeyEstablished: false,
  });

  packets = [];
  hackParticles = [];

  // Reset UI
  updateProgressUI(0);
  document.getElementById('u1-pkt-sent').textContent = '0';
  document.getElementById('u1-bandwidth').textContent = '0 KB/s';
  document.getElementById('u1-latency').textContent = '—';
  document.getElementById('u1-progress').textContent = '0%';
  document.getElementById('u2-pkt-recv').textContent = '0';
  document.getElementById('u2-pkt-drop').textContent = '0';
  document.getElementById('u2-throughput').textContent = '0 KB/s';
  document.getElementById('u2-bytes').textContent = '0 B';
  document.getElementById('u2-progress-pct').textContent = '0%';
  document.getElementById('u2-file-name').textContent = 'Awaiting...';
  document.getElementById('u2-hash').textContent = '—';
  document.getElementById('u1-bb84-section').style.display = 'none';
  document.getElementById('u2-bb84-section').style.display = 'none';
  document.getElementById('viz-clock').textContent = '00:00:00';

  // Reset file picker
  document.getElementById('selectedFileInfo').style.display = 'none';
  document.getElementById('filePicker').style.display = 'block';
  document.getElementById('sendBtn').disabled = true;

  // Reset nodes
  nodes.hacker.visible = false;

  // Reset alerts
  document.getElementById('u1-alerts').innerHTML = '<div class="alert alert-info"><span>🌐</span><span>Simulation reset. Select a file to begin.</span></div>';
  document.getElementById('u2-alerts').innerHTML = '<div class="alert alert-info"><span>📡</span><span>Receiver reset. Monitoring for new connection.</span></div>';
  document.getElementById('eventTimeline').innerHTML = '<div class="timeline-event t-info"><span class="timeline-time">00:00:00</span><span class="timeline-dot"></span><span class="timeline-msg">Simulation reset.</span></div>';

  // Reset phase indicators
  applyPhaseUI(1);

  // AI messages
  document.getElementById('u1-ai-messages').innerHTML = `<div class="ai-msg"><div class="ai-msg-avatar">🤖</div><div class="ai-msg-content">Simulation reset! Ready to begin Phase 1. Select a file and hit Transmit.</div></div>`;
  document.getElementById('u2-ai-messages').innerHTML = `<div class="ai-msg"><div class="ai-msg-avatar">🤖</div><div class="ai-msg-content">Bob's console reset. Awaiting new session.</div></div>`;
}

function applyPhaseUI(phase) {
  // Update phase indicators
  const indicators = [
    { id: 'ind-phase1', cls: 'classical-phase' },
    { id: 'ind-phase2', cls: 'hacker-phase' },
    { id: 'ind-phase3', cls: 'qkd-phase' },
    { id: 'ind-phase4', cls: 'secure-phase' },
  ];
  indicators.forEach((ind, i) => {
    const el = document.getElementById(ind.id);
    el.classList.remove('active', 'classical-phase', 'hacker-phase', 'qkd-phase', 'secure-phase');
    if (i < phase) {
      el.classList.add('active', ind.cls);
    }
  });

  // Badge & channel
  const badges = {
    1: { text: 'CLASSICAL', cls: 'badge-classical' },
    2: { text: '⚠ BREACHED', cls: 'badge-hacked' },
    3: { text: 'QKD ACTIVE', cls: 'badge-quantum' },
    4: { text: '✓ QUANTUM SECURE', cls: 'badge-secure' },
  };
  const b = badges[phase] || badges[1];
  ['u1-badge','u2-badge'].forEach(id => {
    const el = document.getElementById(id);
    el.className = `badge ${b.cls}`;
    el.textContent = b.text;
  });

  // Viz badge
  const vizBadges = {
    1: { text: 'PHASE 1: CLASSICAL',       cls: 'badge-classical' },
    2: { text: 'PHASE 2: MITM ATTACK',    cls: 'badge-hacked' },
    3: { text: 'PHASE 3: QKD UPGRADE',    cls: 'badge-quantum' },
    4: { text: 'PHASE 4: QUANTUM SECURE', cls: 'badge-secure' },
  };
  const vb = vizBadges[phase] || vizBadges[1];
  const vbel = document.getElementById('viz-phase-badge');
  vbel.className = `badge ${vb.cls}`;
  vbel.textContent = vb.text;

  // Channel status
  updateChannelStatus(phase);

  // Encryption indicator
  updateEncryptionStatus(phase);

  // Show/hide hacker node
  if (nodes.hacker) nodes.hacker.visible = (phase === 2);

  // Integrity indicator
  updateIntegrityIndicator(phase);

  // Run phase-specific actions
  if (phase === 2) runMITMPhase();
  if (phase === 3) runQKDPhase();
}

function updateChannelStatus(phase) {
  const chanData = {
    1: { icon:'🌐', type:'Classical TCP/IP', detail:'Unencrypted link — 100 Mbps', badge:'badge-classical', text:'ACTIVE' },
    2: { icon:'☠', type:'COMPROMISED CHANNEL', detail:'MITM detected — packets intercepted!', badge:'badge-hacked', text:'BREACHED' },
    3: { icon:'⚛️', type:'Quantum Channel (BB84)', detail:'Photon polarization — QKD in progress', badge:'badge-quantum', text:'QKD' },
    4: { icon:'🔐', type:'Quantum Encrypted Link', detail:'Perfect forward secrecy — unbreakable', badge:'badge-secure', text:'SECURE' },
  };
  const d = chanData[phase] || chanData[1];
  document.getElementById('chan-icon').textContent = d.icon;
  const ct = document.getElementById('chan-type');
  ct.textContent = d.type;
  ct.style.color = phase===2?'var(--hacker)':phase===3?'var(--quantum-bright)':phase===4?'var(--safe)':'var(--classical)';
  document.getElementById('chan-detail').textContent = d.detail;
  const cb = document.getElementById('chan-badge');
  cb.className = `badge ${d.badge}`;
  cb.textContent = d.text;
}

function updateEncryptionStatus(phase) {
  const encData = {
    1: { dot:'var(--classical)', label:'AES-128 – Classical Cipher', detail:'Standard TLS 1.3 — vulnerable to quantum attacks', color:'var(--classical)' },
    2: { dot:'var(--hacker)',    label:'⚠ ENCRYPTION BYPASSED', detail:'MITM intercepted key exchange!', color:'var(--hacker)' },
    3: { dot:'var(--quantum)',   label:'BB84 QKD Key Exchange', detail:'Quantum photon basis sifting in progress...', color:'var(--quantum-bright)' },
    4: { dot:'var(--safe)',      label:'QUANTUM ONE-TIME PAD', detail:'Information-theoretic perfect secrecy', color:'var(--safe)' },
  };
  const d = encData[phase] || encData[1];
  document.getElementById('u1-enc-dot').style.background = d.dot;
  const lbl = document.getElementById('u1-enc-label');
  lbl.textContent = d.label;
  lbl.style.color = d.color;
  document.getElementById('u1-enc-detail').textContent = d.detail;
}

function updateIntegrityIndicator(phase) {
  const el = document.getElementById('integrityIndicator');
  const icon = document.getElementById('integrity-icon');
  const status = document.getElementById('integrity-status');
  const detail = document.getElementById('integrity-detail');

  el.className = 'integrity-indicator';
  if (phase === 2) {
    el.classList.add('integrity-compromised');
    icon.textContent = '💀';
    status.textContent = 'File COMPROMISED';
    detail.textContent = 'Hacker modified packet contents';
  } else if (phase === 3) {
    el.classList.add('integrity-quantum');
    icon.textContent = '⚛️';
    status.textContent = 'QKD In Progress';
    detail.textContent = 'Establishing quantum secure channel';
  } else if (phase === 4) {
    el.classList.add('integrity-ok');
    icon.textContent = '✅';
    status.textContent = 'Quantum Verified';
    detail.textContent = 'SHA-256 hash confirmed via quantum channel';
  } else {
    el.classList.add('integrity-ok');
    icon.textContent = '✅';
    status.textContent = 'File Intact';
    detail.textContent = 'SHA-256 hash verified';
  }
}

// ─────────────────────────────────────────────────────────────
// TRANSFER SIMULATION
// ─────────────────────────────────────────────────────────────
function startTransfer() {
  if (state.transferring) return;
  if (!state.fileSelected && state.phase < 4) {
    useDemoFile();
  }
  state.transferring = true;
  state.packetsSent = 0;
  state.packetsReceived = 0;
  state.packetsDropped = 0;
  state.bytesReceived = 0;
  state.progress = 0;
  state.startTime = Date.now();

  // Start clock
  startClock();

  document.getElementById('u2-file-name').textContent = state.fileName;
  document.getElementById('u2-hash-expected').textContent = state.fileHash;

  addLog('u1-log', `Initiating transmission: ${state.fileName}`, 'info');
  addLog('u2-log', `Incoming connection from Alice...`, 'info');
  addTimeline(`Transfer started: ${state.fileName} (${state.totalPackets} packets)`, 'info');

  const phase = state.phase;

  if (phase === 1) runClassicalTransfer();
  else if (phase === 2) runMITMTransfer();
  else if (phase === 4) runQuantumTransfer();
}

function runClassicalTransfer() {
  addLog('u1-log', 'Channel: Classical TCP/IP — sending packets...', 'info');
  sendPacketBatch(0, false, () => {
    finalizeTransfer('classical');
  });
}

function runMITMTransfer() {
  addAlert('u1-alerts', 'Transmitting on unencrypted channel — proceed with caution', 'info');
  addLog('u1-log', 'Classical channel open. Sending...', 'info');
  sendPacketBatch(0, true, () => {
    // MITM completed on both ends
    finalizeTransfer('mitm');
  });
}

function runQuantumTransfer() {
  addLog('u1-log', 'Quantum channel active. BB84 OTP encryption engaged.', 'quantum');
  addLog('u2-log', 'Receiving over quantum channel. Decrypting with sifted key.', 'quantum');
  addAlert('u1-alerts', 'Transmitting over quantum-encrypted channel — perfect forward secrecy enabled', 'quantum');
  sendPacketBatch(0, false, () => {
    finalizeTransfer('quantum');
  }, true);
}

let pktInterval;
function sendPacketBatch(startIdx, mitm, onComplete, quantum = false) {
  let idx = startIdx;
  pktInterval = setInterval(() => {
    if (idx >= state.totalPackets) {
      clearInterval(pktInterval);
      if (onComplete) onComplete();
      return;
    }

    const pktId = `PKT#${String(idx + 1).padStart(3, '0')}`;
    const pktSize = Math.floor(state.fileSize / state.totalPackets);
    const color = quantum ? '#a855f7' : mitm ? '#ff2d55' : '#00b4ff';

    // Spawn visual packet
    if (mitm && idx === Math.floor(state.totalPackets * 0.45)) {
      // This is the interception point
      triggerMITMAttack(pktId, idx);
    } else {
      spawnPacket('main', color, pktId, () => {
        state.packetsReceived++;
        state.bytesReceived += pktSize;
        state.progress = Math.min(100, (state.packetsReceived / state.totalPackets) * 100);
        updateProgressUI(state.progress);
        updateStatsUI(pktSize);
        addLog('u2-log', `${pktId} received (${formatBytes(pktSize)})`, quantum ? 'quantum' : 'success');
      });
    }

    state.packetsSent++;
    document.getElementById('u1-pkt-sent').textContent = state.packetsSent;
    document.getElementById('u1-progress').textContent = Math.round(state.progress) + '%';
    document.getElementById('u1-bandwidth').textContent = Math.floor(50 + Math.random() * 150) + ' KB/s';
    document.getElementById('u1-latency').textContent = Math.floor(5 + Math.random() * 20) + 'ms';

    addLog('u1-log', `${pktId} dispatched (${formatBytes(pktSize)})`, quantum ? 'quantum' : 'info');
    idx++;
  }, 220);
}

function triggerMITMAttack(pktId, idx) {
  // Flash attack!
  const flash = document.getElementById('phaseFlash');
  flash.style.display = 'block';
  flash.classList.add('show');
  setTimeout(() => { flash.classList.remove('show'); flash.style.display = 'none'; }, 1200);

  // Spawn hacker divert packet
  spawnPacket('hacker', '#ff2d55', '⚠ HIJACK', () => {
    spawnHackParticles();
    spawnHackParticles();
  });

  // Pause and show alerts
  clearInterval(pktInterval);
  state.packetsDropped++;
  document.getElementById('u2-pkt-drop').textContent = state.packetsDropped;

  addAlert('u1-alerts', `BREACH! ${pktId} intercepted by unauthorized node!`, 'danger');
  addAlert('u2-alerts', `WARNING: Packet stream interrupted — MITM attack detected!`, 'danger');
  addTimeline(`⚠ MITM ATTACK DETECTED — ${pktId} captured by hacker node!`, 'danger');
  addLog('u1-log', `CRITICAL: ${pktId} INTERCEPTED — data leaked!`, 'danger');
  addLog('u2-log', `ANOMALY: Expected ${pktId} — received tampered data!`, 'danger');

  state.receivedHash = generateHash(); // Fake/different hash
  document.getElementById('u2-hash').textContent = state.receivedHash;

  // Continue sending rest with warning
  setTimeout(() => {
    addAlert('u1-alerts', 'Hacker re-injecting modified packets into stream...', 'danger');
    sendPacketBatch(idx + 1, false, () => {
      state.transferring = false;
      addTimeline('Transfer complete — file COMPROMISED, data integrity lost!', 'danger');
      addAlert('u1-alerts', 'Transfer aborted. File integrity FAILED. Quantum upgrade recommended!', 'danger');
      addAlert('u2-alerts', 'File received but integrity check FAILED. Do not use — file tampered!', 'danger');

      // Auto trigger QKD after delay
      setTimeout(() => {
        addTimeline('System auto-upgrading to Quantum channel...', 'quantum');
        addAlert('u1-alerts', '⚛️ Auto-triggering QKD upgrade to Phase 3...', 'quantum');
        addAlert('u2-alerts', '⚛️ Quantum Key Distribution protocol activating...', 'quantum');
        goToPhase(3);
      }, 3000);
    });
  }, 1800);
}

function finalizeTransfer(type) {
  state.transferring = false;
  state.progress = 100;
  updateProgressUI(100);

  if (type === 'classical') {
    state.receivedHash = state.fileHash;
    document.getElementById('u2-hash').textContent = state.receivedHash;
    addTimeline('Classical transfer complete — file received intact.', 'info');
    addAlert('u1-alerts', '✓ File transmitted successfully via classical channel.', 'info');
    addAlert('u2-alerts', '✓ File received. Integrity OK — but channel is NOT quantum-safe!', 'info');
    addLog('u1-log', 'Transfer complete. Note: channel is vulnerable to quantum attacks.', 'warn');

    // Suggest next phase
    setTimeout(() => {
      addAlert('u1-alerts', '→ Click "Next Phase" to simulate a Man-in-the-Middle attack!', 'info');
    }, 1500);
  } else if (type === 'quantum') {
    state.receivedHash = state.fileHash;
    document.getElementById('u2-hash').textContent = state.receivedHash;
    document.getElementById('u2-hash').style.color = 'var(--safe)';
    addTimeline('🔐 Quantum transfer complete — unbreakable encryption, 0 breaches!', 'success');
    addAlert('u1-alerts', '✓ Quantum transfer complete! QBER: 0.00% (no eavesdropping).', 'success');
    addAlert('u2-alerts', '✅ File received over quantum channel. Hash verified. Perfectly secure!', 'success');
    addLog('u1-log', 'Quantum transfer complete. Zero interception detected.', 'quantum');
    addLog('u2-log', 'File integrity confirmed via quantum-sifted hash comparison.', 'quantum');

    // Flash quantum
    const qf = document.getElementById('quantumFlash');
    qf.style.display = 'block';
    qf.classList.add('show');
    setTimeout(() => { qf.classList.remove('show'); qf.style.display = 'none'; }, 1200);

    // Update integrity to quantum verified
    const el = document.getElementById('integrityIndicator');
    el.className = 'integrity-indicator integrity-ok';
    document.getElementById('integrity-icon').textContent = '🔐';
    document.getElementById('integrity-status').textContent = 'Quantum Verified ✓';
    document.getElementById('integrity-detail').textContent = 'QBER 0.00% — Zero eavesdropping';
  }
}

function updateProgressUI(pct) {
  document.getElementById('u1-progress-fill').style.width = pct + '%';
  document.getElementById('u2-progress-fill').style.width = pct + '%';
  document.getElementById('u2-progress-pct').textContent = Math.round(pct) + '%';

  // Color based on phase
  const color = state.phase === 2
    ? 'linear-gradient(90deg, var(--hacker), #ff6b35)'
    : state.phase >= 3
    ? 'linear-gradient(90deg, var(--quantum), var(--quantum-bright))'
    : 'linear-gradient(90deg, var(--classical), #6366f1)';

  document.querySelectorAll('.progress-fill').forEach(el => el.style.background = color);
}

function updateStatsUI(pktSize) {
  document.getElementById('u2-pkt-recv').textContent = state.packetsReceived;
  document.getElementById('u2-throughput').textContent = Math.floor(40 + Math.random() * 120) + ' KB/s';
  document.getElementById('u2-bytes').textContent = formatBytes(state.bytesReceived);
}

// ─────────────────────────────────────────────────────────────
// PHASE 2 — MITM SETUP
// ─────────────────────────────────────────────────────────────
function runMITMPhase() {
  nodes.hacker.visible = true;
  state.receivedHash = 'XXXXXXXXXXXXXXXX';
  addAlert('u1-alerts', '⚠ THREAT DETECTED: Unidentified node active on network path!', 'danger');
  addAlert('u2-alerts', '⚠ WARNING: Traffic analysis shows unauthorized intermediary!', 'danger');
  addTimeline('Man-in-the-Middle attack node detected on network segment.', 'danger');
  addLog('u1-log', 'ALERT: Rogue node detected between Alice and Bob!', 'danger');
  addLog('u2-log', 'ALERT: Unexpected routing change detected!', 'danger');

  // AI commentary
  setTimeout(() => {
    addAIMessage(1, `⚠️ **MITM Alert!** A hacker node has positioned itself between us. In classical networking, this is catastrophic — without quantum protection, they can read and modify every packet without either of us knowing. This is exactly why quantum cryptography was developed!`);
    addAIMessage(2, `⚠️ **Receiving tampered data!** The hacker is intercepting my incoming packets before I receive them. My hash check will fail. Bob strongly recommends upgrading to a quantum channel immediately!`);
  }, 800);

  // Auto-suggest start
  document.getElementById('sendBtn').disabled = false;
}

// ─────────────────────────────────────────────────────────────
// PHASE 3 — QKD (BB84)
// ─────────────────────────────────────────────────────────────
function runQKDPhase() {
  addTimeline('BB84 QKD protocol initiated between Alice and Bob.', 'quantum');
  addLog('u1-log', 'Initiating BB84 photon key exchange...', 'quantum');
  addLog('u2-log', 'Receiving photons from Alice. Selecting measurement bases...', 'quantum');

  // Show BB84 sections
  document.getElementById('u1-bb84-section').style.display = 'block';
  document.getElementById('u2-bb84-section').style.display = 'block';

  // Quantum flash
  const qf = document.getElementById('quantumFlash');
  qf.style.display = 'block';
  qf.classList.add('show');
  setTimeout(() => { qf.classList.remove('show'); qf.style.display = 'none'; }, 1500);

  // AI commentary
  addAIMessage(1, `⚛️ **BB84 QKD Starting!** I'm now sending photons with random polarizations (↕↔↗↘). Bob will measure each in a random basis. Any eavesdropping disturbs the quantum state — the Heisenberg Uncertainty Principle makes undetected interception physically impossible!`);
  addAIMessage(2, `⚛️ **Quantum photons arriving!** I'm measuring Alice's photons using randomly selected bases. After comparison over a classical channel, we'll have a shared secret key — with mathematical proof that no one else could have it!`);

  // Simulate BB84 key generation
  simulateBB84();
}

function simulateBB84() {
  const numQubits = 32;
  const aliceBits = [], aliceBases = [], bobBases = [], bobBits = [];
  const polarizations = ['↕', '↔', '↗', '↘'];

  // Generate Alice's bits and bases
  for (let i = 0; i < numQubits; i++) {
    aliceBits.push(Math.random() > 0.5 ? 1 : 0);
    aliceBases.push(Math.random() > 0.5 ? '+' : '×');
    bobBases.push(Math.random() > 0.5 ? '+' : '×');
  }

  // Bob measures
  for (let i = 0; i < numQubits; i++) {
    if (aliceBases[i] === bobBases[i]) {
      bobBits.push(aliceBits[i]); // Correct measurement
    } else {
      bobBits.push(Math.random() > 0.5 ? 1 : 0); // Random (wrong basis)
    }
  }

  // Sift: keep matching bases
  let siftedKey = '';
  const matchIndices = [];
  for (let i = 0; i < numQubits; i++) {
    if (aliceBases[i] === bobBases[i]) {
      siftedKey += aliceBits[i];
      matchIndices.push(i);
    }
  }

  state.bb84AliceBits = aliceBits;
  state.bb84BobBits = bobBits;
  state.siftedKey = siftedKey;
  state.quantumKeyEstablished = true;

  // Animate bit display
  const u1Container = document.getElementById('u1-bb84-bits');
  const u2Container = document.getElementById('u2-bb84-bits');
  u1Container.innerHTML = '';
  u2Container.innerHTML = '';

  let delay = 0;
  aliceBits.forEach((bit, i) => {
    setTimeout(() => {
      const matched = matchIndices.includes(i);
      const a1 = document.createElement('div');
      a1.className = `bb84-bit bb84-bit-${matched ? bit : 'x'}`;
      a1.title = `Qubit ${i+1}: Basis ${aliceBases[i]}, Bit ${bit}`;
      a1.textContent = matched ? bit : (aliceBases[i] === '+' ? '↕' : '↗');
      u1Container.appendChild(a1);

      const b1 = document.createElement('div');
      const bobMatch = aliceBases[i] === bobBases[i];
      b1.className = `bb84-bit bb84-bit-${bobMatch ? bobBits[i] : 'x'}`;
      b1.title = `Qubit ${i+1}: Basis ${bobBases[i]}, Bit ${bobBits[i]}`;
      b1.textContent = bobMatch ? bobBits[i] : '×';
      u2Container.appendChild(b1);
    }, delay);
    delay += 80;
  });

  // After display, show sifted key
  setTimeout(() => {
    const displayKey = siftedKey.slice(0, 16) + (siftedKey.length > 16 ? '...' : '');
    document.getElementById('u1-key-bits').textContent = displayKey;
    document.getElementById('u2-key-bits').textContent = displayKey;

    addTimeline(`BB84 complete — ${siftedKey.length}-bit sifted key established. QBER: 0.0%`, 'quantum');
    addLog('u1-log', `QKD complete: ${siftedKey.length}-bit key established (QBER: 0.0%)`, 'quantum');
    addLog('u2-log', `Sifted key received: ${siftedKey.length} bits. No eavesdroppers detected.`, 'quantum');
    addAlert('u1-alerts', `⚛️ Quantum key established (${siftedKey.length} bits). Channel is now quantum-secure!`, 'quantum');
    addAlert('u2-alerts', `⚛️ Key exchange confirmed! Zero QBER. Hacker detection: NONE. Ready for secure transfer.`, 'quantum');

    document.getElementById('sendBtn').disabled = false;
    setTimeout(() => {
      addAlert('u1-alerts', '→ Click "Next Phase" then "Transmit File" to begin quantum-secure transfer!', 'quantum');
      addAIMessage(1, `✅ **Key Exchange Successful!** We now share a ${siftedKey.length}-bit quantum key. The quantum channel guarantees: if anyone had eavesdropped, the QBER would have spiked above 25% and we'd have aborted. It stayed at 0.00% — the channel is verified clean!`);
    }, 1000);
  }, delay + 1000);
}

// ─────────────────────────────────────────────────────────────
// AI ASSISTANT
// ─────────────────────────────────────────────────────────────
const aiKnowledge = {
  'what is qkd': 'QKD (Quantum Key Distribution) uses quantum mechanical properties to generate and distribute cryptographic keys. Unlike classical key exchange, any eavesdropping disturbs the quantum state and is immediately detectable — making it information-theoretically secure.',
  'what is bb84': 'BB84, invented by Charles Bennett and Gilles Brassard in 1984, is the first quantum cryptography protocol. It sends qubits (photons) with random polarizations. The receiver measures in random bases; only matching basis measurements form the key. Eavesdropping introduces detectable errors.',
  'what is mitm': 'A Man-in-the-Middle (MITM) attack intercepts communication between two parties. The attacker reads, modifies, or replaces data before forwarding to the destination. On classical networks, this is silent and undetectable without quantum protection.',
  'how does quantum encryption work': 'Quantum encryption uses quantum key distribution (like BB84) to securely share a random key. Data is then encrypted with this key. Crucially, quantum mechanics guarantees that any interception disturbs photon states — creating detectable errors that abort the protocol.',
  'what is qber': 'QBER (Quantum Bit Error Rate) measures how many received qubits differ from what was sent. Under ideal conditions: QBER ≈ 0%. If QBER > ~11%, it indicates eavesdropping and the key exchange is aborted. Phase 4 shows QBER = 0.00%.',
  'what is heisenberg': 'The Heisenberg Uncertainty Principle states that measuring a quantum system inevitably disturbs it. This is why quantum cryptography is secure: a hacker measuring photons to steal the key unavoidably alters their quantum states, which shows up as QBER errors.',
  'why is classical not secure': 'Classical systems are vulnerable because: (1) keys can be copied without detection, (2) encrypted traffic can be stored and decrypted later with quantum computers (harvest-now decrypt-later attack), and (3) MITM attackers can silently intercept packets.',
  'what happened in phase 2': 'In Phase 2, a hacker node positioned itself between Alice and Bob on the classical network. It intercepted packets, read/modified their contents, then re-injected them. The file arrived corrupted (hash mismatch) and the breach went undetected until hash verification failed.',
  'is quantum safe from all attacks': 'QKD is theoretically immune to eavesdropping during key distribution. However: (1) Implementation flaws can be exploited, (2) The classical channel for basis reconciliation still needs authentication, (3) Physical side-channel attacks on hardware are possible. Perfect theory, imperfect implementation.',
  'default': 'Great question! The simulation demonstrates how quantum cryptography (specifically BB84 QKD) defeats classical attacks. Watch as Phase 1 shows vulnerable classical transfer, Phase 2 shows MITM attack success, Phase 3 shows quantum key establishment, and Phase 4 shows the hacker failing completely. Ask me about any specific concept!',
};

function getAIResponse(userMsg, user) {
  const msg = userMsg.toLowerCase();
  for (const [keyword, response] of Object.entries(aiKnowledge)) {
    if (keyword !== 'default' && msg.includes(keyword.split(' ')[1] || keyword)) {
      return response;
    }
  }

  // Phase-aware contextual responses
  const phase = state.phase;
  if (msg.includes('phase') || msg.includes('current') || msg.includes('happening')) {
    const phaseDescs = {
      1: `We're in Phase 1: Classical Transfer. Alice is sending a file over standard TCP/IP. The channel works but offers NO quantum protection — a hacker could intercept silently. Click "Next Phase" to see a MITM attack!`,
      2: `We're in Phase 2: MITM Attack! A hacker has compromised the channel. Every packet is being intercepted, read, and modified. The file's integrity is destroyed. This is why classical encryption isn't enough!`,
      3: `We're in Phase 3: Quantum Key Distribution! BB84 is generating a shared secret key using quantum photons. Any eavesdropping would disturb the quantum states and be immediately detected. The channel is being upgraded!`,
      4: `We're in Phase 4: Quantum Secure Transfer! The file is being re-sent over the quantum-encrypted channel. The hacker's MITM node is still there — but now any interception collapses the quantum state and is rejected. Watch the QBER!`,
    };
    return phaseDescs[phase] || aiKnowledge.default;
  }

  if (msg.includes('entangl')) {
    return 'Quantum entanglement links particles so that measuring one instantly affects the other, regardless of distance. While BB84 doesn\'t strictly require entanglement, more advanced QKD protocols (like E91) use entangled pairs for even stronger security guarantees.';
  }

  if (msg.includes('hacker') || msg.includes('attack')) {
    return phase <= 2
      ? 'On a classical network, a hacker can intercept packets, decode them (since classical encryption keys can be stolen or brute-forced by quantum computers), modify content, and re-inject — all without Alice or Bob knowing. The hash mismatch is the only clue!'
      : 'On the quantum channel, any hacker attempt to intercept photons collapses their quantum superposition. This introduces measurable errors (QBER spike). When QBER exceeds the threshold, Alice and Bob abort and try again. It\'s mathematically impossible to eavesdrop silently!';
  }

  return aiKnowledge.default;
}

function sendAIMessage(userId) {
  const inputId = `u${userId}-ai-input`;
  const messagesId = `u${userId}-ai-messages`;
  const input = document.getElementById(inputId);
  const userMsg = input.value.trim();
  if (!userMsg) return;

  // Add user message
  addUserAIMessage(userId, userMsg);
  input.value = '';

  // Typing indicator
  const msgs = document.getElementById(messagesId);
  const typing = document.createElement('div');
  typing.className = 'ai-msg';
  typing.innerHTML = `<div class="ai-msg-avatar">🤖</div><div class="ai-msg-content"><div class="typing-indicator"><span class="typing-dot"></span><span class="typing-dot"></span><span class="typing-dot"></span></div></div>`;
  msgs.appendChild(typing);
  msgs.scrollTop = msgs.scrollHeight;

  // Simulate response delay
  setTimeout(() => {
    msgs.removeChild(typing);
    const response = getAIResponse(userMsg, userId);
    addAIMessage(userId, response);
  }, 800 + Math.random() * 600);
}

function addUserAIMessage(userId, text) {
  const msgs = document.getElementById(`u${userId}-ai-messages`);
  const msg = document.createElement('div');
  msg.className = 'ai-msg ai-msg-user';
  msg.innerHTML = `<div class="ai-msg-content">${text}</div><div class="ai-msg-avatar">👤</div>`;
  msgs.appendChild(msg);
  msgs.scrollTop = msgs.scrollHeight;
}

function addAIMessage(userId, text) {
  const msgs = document.getElementById(`u${userId}-ai-messages`);
  const msg = document.createElement('div');
  msg.className = 'ai-msg';

  // Parse markdown-ish bold
  const formatted = text.replace(/\*\*(.*?)\*\*/g, '<strong style="color:var(--text-primary)">$1</strong>');

  msg.innerHTML = `<div class="ai-msg-avatar">🤖</div><div class="ai-msg-content">${formatted}</div>`;
  msgs.appendChild(msg);
  msgs.scrollTop = msgs.scrollHeight;
}

// ─────────────────────────────────────────────────────────────
// INITIALIZATION
// ─────────────────────────────────────────────────────────────
window.addEventListener('load', () => {
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);
  requestAnimationFrame(render);

  // Enable demo file button functionality
  useDemoFile();

  // Show phase banner briefly on load
  showPhaseBanner('PHASE 1', 'Classical TCP/IP Transfer', 'var(--classical)', 2000);
});

function showPhaseBanner(title, sub, color, duration) {
  const banner = document.getElementById('phaseBanner');
  const bannerTitle = document.getElementById('phaseBannerTitle');
  const bannerSub = document.getElementById('phaseBannerSub');

  bannerTitle.textContent = title;
  bannerTitle.style.color = color;
  bannerSub.textContent = sub;
  banner.classList.add('visible');

  setTimeout(() => banner.classList.remove('visible'), duration);
}

// Override goToPhase to add banners
const _goToPhase = goToPhase;
window.goToPhase = function(n) {
  _goToPhase(n);
  const bannerData = {
    1: { title: 'PHASE 1', sub: 'Classical TCP/IP Transfer',       color: 'var(--classical)' },
    2: { title: 'PHASE 2', sub: '☠ Man-in-the-Middle Attack',      color: 'var(--hacker)' },
    3: { title: 'PHASE 3', sub: '⚛️ Quantum Key Distribution',    color: 'var(--quantum-bright)' },
    4: { title: 'PHASE 4', sub: '🔐 Quantum-Secured Transfer',     color: 'var(--safe)' },
  };
  const d = bannerData[n];
  if (d) showPhaseBanner(d.title, d.sub, d.color, 2500);
};

window.advancePhase = function() {
  const next = Math.min(state.phase + 1, 4);
  window.goToPhase(next);
};

// Make globally accessible
window.state = state;
window.startTransfer = startTransfer;
window.resetSimulation = resetSimulation;
window.handleFileSelect = handleFileSelect;
window.handleFileDrop = handleFileDrop;
window.useDemoFile = useDemoFile;
window.sendAIMessage = sendAIMessage;
