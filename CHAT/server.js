const express = require('express');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const DB_FILE = path.join(__dirname, 'db.json');
const PORT = process.env.PORT || 3000;

const defaultData = {
  users: [
    'Andrei',
    'Andrei Fr.',
    'Tudor',
    'Matei',
    'David',
    'Maria'
  ],
  admins: [
    'David',
    'Andrei Fr.',
    'Matei'
  ],
  adminCode: 'ADMIN123',
  blocked: {
    'Andrei': false,
    'Andrei Fr.': false,
    'Tudor': false,
    'Matei': false,
    'David': false,
    'Maria': false
  },
  messages: []
};

function loadDb() {
  try {
    const content = fs.readFileSync(DB_FILE, 'utf8');
    return JSON.parse(content);
  } catch (err) {
    fs.writeFileSync(DB_FILE, JSON.stringify(defaultData, null, 2), 'utf8');
    return JSON.parse(JSON.stringify(defaultData));
  }
}

function saveDb(data) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf8');
}

const db = loadDb();

app.use(express.static(path.join(__dirname, 'public')));

io.on('connection', (socket) => {
  let currentUser = null;
  let isAdmin = false;

  socket.emit('init', {
    users: db.users,
    messages: db.messages,
    blocked: db.blocked
  });

  socket.on('join', ({ username, code }) => {
    if (!db.users.includes(username)) {
      socket.emit('join-error', 'Utilizator invalid.');
      return;
    }
    currentUser = username;
    isAdmin = db.admins.includes(username) && code === db.adminCode;
    socket.emit('join-success', { username, isAdmin });
  });

  socket.on('send-message', (text) => {
    if (!currentUser) {
      return;
    }
    if (db.blocked[currentUser]) {
      socket.emit('message-error', 'Ești blocat și nu poți scrie.');
      return;
    }
    const message = {
      user: currentUser,
      text: text.trim(),
      time: new Date().toISOString()
    };
    if (!message.text) {
      return;
    }
    db.messages.push(message);
    saveDb(db);
    io.emit('new-message', message);
  });

  socket.on('admin-action', ({ target, block }) => {
    if (!currentUser || !isAdmin) {
      return;
    }
    if (!db.users.includes(target) || target === currentUser) {
      return;
    }
    db.blocked[target] = !!block;
    saveDb(db);
    io.emit('block-update', { target, blocked: db.blocked[target] });
  });
});

server.listen(PORT, () => {
  console.log(`Serverul este pornit la http://localhost:${PORT}`);
});
