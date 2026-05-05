const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const cors = require('cors');

const serverApp = express();
serverApp.use(cors());
const httpServer = http.createServer(serverApp);

// Increase max payload size for file transfers
const io = new Server(httpServer, { 
  cors: { origin: "*" },
  maxHttpBufferSize: 1e8 // 100 MB
});

httpServer.listen(3000, () => {
  console.log('📡 Main Network Router running on port 3000');
});

function createClientServer(port, name, folder) {
  const app = express();
  app.use('/shared', express.static(path.join(__dirname, 'client/shared')));
  app.use(express.static(path.join(__dirname, 'client', folder)));
  app.listen(port, () => {
    console.log(`🖥️  ${name} Dashboard: http://localhost:${port}`);
  });
}

createClientServer(3001, 'Alice (Sender)', 'alice');
createClientServer(3002, 'Bob (Receiver)', 'bob');
createClientServer(3003, 'Eve (Hacker)', 'eve');

let systemState = 'NORMAL_MODE'; // NORMAL_MODE, ATTACK_DETECTED, QUANTUM_MODE
let eveIntercepting = false;
let eveSniffingQKD = false;

// QKD state
let qkdSession = {
  aliceBits: [],
  aliceBases: [],
  bobBases: [],
  sharedKey: null,
};

function broadcastState() {
  io.emit('state_sync', { systemState, eveIntercepting, eveSniffingQKD });
}

io.on('connection', (socket) => {
  socket.on('register', (role) => {
    socket.join(role);
    socket.emit('state_sync', { systemState, eveIntercepting, eveSniffingQKD });
  });

  socket.on('eve_start_intercept', () => {
    eveIntercepting = true;
    io.to('eve').emit('log', 'MITM Active: Intercepting classical traffic.', 'hacker');
    broadcastState();
  });

  socket.on('bob_attack_detected', (details) => {
    systemState = 'ATTACK_DETECTED';
    io.emit('alert_attack', details);
    broadcastState();
  });

  socket.on('alice_start_quantum', () => {
    systemState = 'QUANTUM_MODE';
    qkdSession = { aliceBits: [], aliceBases: [], bobBases: [], sharedKey: null };
    io.emit('log', 'System transitioned to QUANTUM_MODE', 'quantum');
    broadcastState();
  });

  // Simulation of QKD Phase
  socket.on('qkd_start', () => {
    io.to('alice').emit('log', 'Generating random bits and bases...', 'quantum');
    // Generate some bits
    const bits = Array.from({length: 64}, () => Math.random() > 0.5 ? 1 : 0);
    const bases = Array.from({length: 64}, () => Math.random() > 0.5 ? '+' : 'x');
    qkdSession.aliceBits = bits;
    qkdSession.aliceBases = bases;
    
    io.to('bob').emit('log', 'Receiving quantum bits and choosing measurement bases...', 'quantum');
    // Bob receives and chooses bases
    qkdSession.bobBases = Array.from({length: 64}, () => Math.random() > 0.5 ? '+' : 'x');
    
    io.emit('qkd_transmission', { bits: bits.length }); // Visual aid
    
    setTimeout(() => {
      // Bob measures
      let bobResults = [];
      let errorCount = 0;
      
      for(let i=0; i<64; i++) {
        let bit = qkdSession.aliceBits[i];
        if (eveSniffingQKD) {
          // Eve intercepts and measures, introducing 25% error rate mathematically
          if (Math.random() < 0.5) { // Eve guessed wrong basis
            bit = Math.random() > 0.5 ? 1 : 0; 
          }
        }
        
        if (qkdSession.aliceBases[i] === qkdSession.bobBases[i]) {
          bobResults.push(bit);
          if (bit !== qkdSession.aliceBits[i]) errorCount++;
        } else {
          bobResults.push(Math.random() > 0.5 ? 1 : 0); // Bob guessed wrong
        }
      }
      
      let matchingBasesIndex = [];
      for(let i=0; i<64; i++) {
        if(qkdSession.aliceBases[i] === qkdSession.bobBases[i]) matchingBasesIndex.push(i);
      }
      
      const errorRate = errorCount / matchingBasesIndex.length;
      
      if (errorRate > 0.1) {
        io.emit('qkd_abort', { errorRate: (errorRate*100).toFixed(1) });
      } else {
        qkdSession.sharedKey = 'QUANTUM_KEY_' + Math.random().toString(36).substr(2, 9);
        io.to('alice').emit('qkd_success', { key: qkdSession.sharedKey });
        io.to('bob').emit('qkd_success', { key: qkdSession.sharedKey });
        io.to('eve').emit('log', 'Quantum Key Generation successful. Key is fully hidden from Sniffers.', 'quantum');
      }
    }, 2000);
  });

  socket.on('eve_sniff_qkd', (sniff) => {
    eveSniffingQKD = sniff;
    if(sniff) {
        io.to('eve').emit('log', 'Deploying beam splitters. Intercepting photons...', 'hacker');
    } else {
        io.to('eve').emit('log', 'Withdrawn beam splitters.', 'secondary');
    }
  });

  // Normal file transfer mapping
  socket.on('transfer_start', (meta) => {
    if (systemState === 'NORMAL_MODE') {
      if (eveIntercepting) {
        io.to('eve').emit('eve_intercept_start', meta);
        io.to('bob').emit('receive_transfer_start', meta);
      } else {
        io.to('bob').emit('receive_transfer_start', meta);
      }
    } else if (systemState === 'QUANTUM_MODE') {
      io.to('eve').emit('eve_sniff_start', meta);
      io.to('bob').emit('receive_transfer_start', { ...meta, encrypted: true });
    }
  });

  socket.on('alice_send_packet', (data) => {
    if (systemState === 'NORMAL_MODE') {
      if (eveIntercepting) {
        io.to('eve').emit('eve_intercept_packet', data); // Eve must manually forward
      } else {
        io.to('bob').emit('bob_receive_packet', data);
      }
    } else if (systemState === 'QUANTUM_MODE') {
      // Encrypted with shared key, Eve sees gibberish
      const gibberishPayload = Buffer.alloc(data.payload.length).fill(Math.random().toString(36)).toString('base64');
      io.to('eve').emit('eve_sniff_quantum', { ...data, payload: gibberishPayload });
      io.to('bob').emit('bob_receive_packet', { ...data, encrypted: true });
    }
  });

  // Eve optionally modifies and forwards
  socket.on('eve_forward_packet', (data) => {
    io.to('bob').emit('bob_receive_packet', data);
  });
});

