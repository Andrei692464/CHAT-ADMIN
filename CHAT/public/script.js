const socket = io();
const userButtons = document.getElementById('userButtons');
const adminCodeRow = document.getElementById('adminCodeRow');
const adminCodeInput = document.getElementById('adminCode');
const joinBtn = document.getElementById('joinBtn');
const joinError = document.getElementById('joinError');
const connectionStatus = document.getElementById('connectionStatus');
const loginPanel = document.getElementById('loginPanel');
const chatPanel = document.getElementById('chatPanel');
const userLabel = document.getElementById('userLabel');
const chatWindow = document.getElementById('chatWindow');
const messageInput = document.getElementById('messageInput');
const sendBtn = document.getElementById('sendBtn');
const messageError = document.getElementById('messageError');
const adminPanel = document.getElementById('adminPanel');
const targetSelect = document.getElementById('targetSelect');
const blockBtn = document.getElementById('blockBtn');
const unblockBtn = document.getElementById('unblockBtn');
const adminInfo = document.getElementById('adminInfo');

let currentUser = null;
let currentIsAdmin = false;
let selectedUser = null;
let blockedUsers = {};
const defaultUsers = ['Andrei', 'Andrei Fr.', 'Tudor', 'Matei', 'David', 'Maria'];

populateUserButtons(defaultUsers);

socket.on('connect', () => {
  connectionStatus.textContent = 'Conectat la server.';
  connectionStatus.style.color = 'green';
});

socket.on('disconnect', () => {
  connectionStatus.textContent = 'Deconectat de la server. Pornește serverul pentru a continua.';
  connectionStatus.style.color = 'var(--danger)';
});

socket.on('connect_error', () => {
  connectionStatus.textContent = 'Eroare de conectare la server.';
  connectionStatus.style.color = 'var(--danger)';
});

socket.on('init', ({ users, messages, blocked }) => {
  blockedUsers = blocked;
  populateUserButtons(users);
  messages.forEach(addMessage);
});

function populateUserButtons(users) {
  userButtons.innerHTML = '';
  users.forEach((user) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'user-select-button';
    button.textContent = user;
    button.addEventListener('click', () => selectUser(user, button));
    userButtons.appendChild(button);
  });

  if (!selectedUser && users.length > 0) {
    const firstButton = userButtons.querySelector('button');
    if (firstButton) {
      selectUser(users[0], firstButton);
    }
  }
}

function selectUser(user, button) {
  selectedUser = user;
  adminCodeInput.value = '';
  userButtons.querySelectorAll('button').forEach((btn) => btn.classList.toggle('active', btn === button));
  const needsAdminCode = ['David', 'Matei', 'Andrei Fr.'].includes(user);
  adminCodeRow.classList.toggle('hidden', !needsAdminCode);
  joinError.textContent = '';
}

socket.on('join-error', (message) => {
  joinError.textContent = message;
});

socket.on('join-success', ({ username, isAdmin }) => {
  currentUser = username;
  currentIsAdmin = isAdmin;
  loginPanel.classList.add('hidden');
  chatPanel.classList.remove('hidden');
  userLabel.textContent = `Ești conectat ca ${username}`;
  if (isAdmin) {
    adminPanel.classList.remove('hidden');
    adminInfo.textContent = 'Ești admin. Poți bloca/debloca un utilizator.';
    populateTargetSelect();
  } else {
    adminInfo.textContent = 'Nu ești admin.';
  }
});

socket.on('new-message', addMessage);
socket.on('message-error', (message) => {
  messageError.textContent = message;
  setTimeout(() => (messageError.textContent = ''), 3000);
});
socket.on('block-update', ({ target, blocked }) => {
  blockedUsers[target] = blocked;
  if (target === currentUser && blocked) {
    messageError.textContent = 'Ai fost blocat și nu poți trimite mesaje.';
  }
  populateTargetSelect();
});

joinBtn.addEventListener('click', () => {
  if (!selectedUser) {
    joinError.textContent = 'Alege un utilizator înainte de conectare.';
    return;
  }
  if (socket.disconnected) {
    joinError.textContent = 'Nu ești conectat la server. Pornește serverul și reîncarcă pagina.';
    return;
  }
  const code = adminCodeInput.value.trim();
  socket.emit('join', { username: selectedUser, code });
});

sendBtn.addEventListener('click', sendMessage);
messageInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    sendMessage();
  }
});

blockBtn.addEventListener('click', () => {
  const target = targetSelect.value;
  if (!target) {
    return;
  }
  socket.emit('admin-action', { target, block: true });
});

unblockBtn.addEventListener('click', () => {
  const target = targetSelect.value;
  if (!target) {
    return;
  }
  socket.emit('admin-action', { target, block: false });
});

function populateTargetSelect() {
  targetSelect.innerHTML = '';
  Object.keys(blockedUsers).forEach((user) => {
    if (user === currentUser) {
      return;
    }
    const option = document.createElement('option');
    option.value = user;
    option.textContent = `${user} ${blockedUsers[user] ? '(blocată)' : '(activ)'}`;
    targetSelect.appendChild(option);
  });
}

function addMessage(message) {
  const messageRow = document.createElement('div');
  messageRow.className = 'message';
  messageRow.innerHTML = `<strong>${message.user}</strong><span>${escapeHtml(message.text)}</span><div class="meta">${new Date(message.time).toLocaleTimeString()}</div>`;
  chatWindow.appendChild(messageRow);
  chatWindow.scrollTop = chatWindow.scrollHeight;
}

function sendMessage() {
  const text = messageInput.value.trim();
  if (!text) return;
  socket.emit('send-message', text);
  messageInput.value = '';
}

function escapeHtml(unsafe) {
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
