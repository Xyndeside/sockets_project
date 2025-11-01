const socket = io("http://localhost:3001");

let currentUser = null;
let currentRoom = null;
let typingTimeout = null;

const authScreen = document.getElementById('authScreen');
const chatScreen = document.getElementById('chatScreen');
const usernameInput = document.getElementById('usernameInput');
const loginBtn = document.getElementById('loginBtn');
const authError = document.getElementById('authError');
const currentUsername = document.getElementById('currentUsername');
const logoutBtn = document.getElementById('logoutBtn');
const roomsList = document.getElementById('roomsList');
const participantsList = document.getElementById('participantsList');
const messagesContainer = document.getElementById('messagesContainer');
const messageInput = document.getElementById('messageInput');
const sendBtn = document.getElementById('sendBtn');
const currentRoomName = document.getElementById('currentRoomName');
const currentRoomTopic = document.getElementById('currentRoomTopic');
const leaveRoomBtn = document.getElementById('leaveRoomBtn');
const typingIndicator = document.getElementById('typingIndicator');
const createRoomBtn = document.getElementById('createRoomBtn');
const createRoomModal = document.getElementById('createRoomModal');
const roomNameInput = document.getElementById('roomNameInput');
const roomTopicInput = document.getElementById('roomTopicInput');
const roomPrivateCheckbox = document.getElementById('roomPrivateCheckbox');
const allowedUsersContainer = document.getElementById('allowedUsersContainer');
const allowedUsersInput = document.getElementById('allowedUsersInput');
const confirmCreateRoomBtn = document.getElementById('confirmCreateRoomBtn');
const notificationToast = document.getElementById('notificationToast');


loginBtn.addEventListener('click', () => {
    const username = usernameInput.value.trim();
    if (!username) {
        authError.textContent = 'Введите никнейм';
        return;
    }

    socket.emit('register', { username }, (response) => {
        if (response.success) {
            currentUser = response.user;
            currentUsername.textContent = currentUser.username;
            authScreen.classList.remove('active');
            chatScreen.classList.add('active');
            authError.textContent = '';
        } else {
            authError.textContent = response.error;
        }
    });
});

usernameInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        loginBtn.click();
    }
});

logoutBtn.addEventListener('click', () => {
    location.reload();
});

socket.on('roomsList', (rooms) => {
    renderRooms(rooms);
});

socket.on('newRoom', (room) => {
    addRoomToList(room);
});

function renderRooms(rooms) {
    roomsList.innerHTML = '';
    rooms.forEach(room => addRoomToList(room));
}

function addRoomToList(room) {
    let roomElement = document.querySelector(`[data-room-id="${room.id}"]`);

    if (roomElement) {
        const metaDiv = roomElement.querySelector('.room-meta');
        if (metaDiv) {
            metaDiv.innerHTML = `${room.isPrivate ? 'Приватная' : 'Публичная'} • ${room.participantCount} участников`;
        }
    } else {
        roomElement = document.createElement('div');
        roomElement.className = 'room-item';

        if (currentRoom === room.id) {
            roomElement.classList.
            add('active');
        }

        roomElement.dataset.roomId = room.id;
        roomElement.innerHTML = `
            <h4>${room.name}</h4>
            <p>${room.topic}</p>
            <div class="room-meta">${room.isPrivate ? '🔒 Приватная' : '🌐 Публичная'} • ${room.participantCount} участников</div>
        `;

        roomElement.addEventListener('click', () => joinRoom(room.id));
        roomsList.appendChild(roomElement);
    }
}

function joinRoom(roomId) {
    socket.emit('joinRoom', { roomId }, (response) => {
        if (response.success) {
            currentRoom = roomId;
            messagesContainer.innerHTML = '';
            response.messages.forEach(msg => displayMessage(msg));
            renderParticipants(response.participants);

            const roomElement = document.querySelector(`[data-room-id="${roomId}"]`);
            if (roomElement) {
                document.querySelectorAll('.room-item').forEach(el => el.classList.remove('active'));
                roomElement.classList.add('active');
                currentRoomName.textContent = roomElement.querySelector('h4').textContent;
                currentRoomTopic.textContent = roomElement.querySelector('p').textContent;
            }

            leaveRoomBtn.style.display = 'block';
            messageInput.disabled = false;
            sendBtn.disabled = false;
        } else {
            showNotification('Ошибка', response.error);
        }
    });
}

leaveRoomBtn.addEventListener('click', () => {
    socket.emit('leaveRoom');
    currentRoom = null;
    messagesContainer.innerHTML = '';
    participantsList.innerHTML = '';
    currentRoomName.textContent = 'Выберите комнату';
    currentRoomTopic.textContent = '';
    leaveRoomBtn.style.display = 'none';
    messageInput.disabled = true;
    sendBtn.disabled = true;
    document.querySelectorAll('.room-item').forEach(el => el.classList.remove('active'));
});

createRoomBtn.addEventListener('click', () => {
    createRoomModal.classList.add('active');
});

document.querySelectorAll('.modal-close, .modal-cancel').forEach(btn => {
    btn.addEventListener('click', () => {
        createRoomModal.classList.remove('active');
        roomNameInput.value = '';
        roomTopicInput.value = '';
        roomPrivateCheckbox.checked = false;
        allowedUsersContainer.style.display = 'none';
        allowedUsersInput.value = '';
    });
});

roomPrivateCheckbox.addEventListener('change', (e) => {
    allowedUsersContainer.style.display = e.target.checked ? 'block' : 'none';
});

confirmCreateRoomBtn.addEventListener('click', () => {
    const name = roomNameInput.value.trim();
    const topic = roomTopicInput.value.trim();
    const isPrivate = roomPrivateCheckbox.checked;
    const allowedUsers = isPrivate ? allowedUsersInput.value.split(',').map(u => u.trim()).filter(u => u) : [];

    if (!name || !topic) {
        alert('Заполните название и тему комнаты');
        return;
    }

    socket.emit('createRoom', { name, topic, isPrivate, allowedUsers }, (response) => {
        if (response.success) {
            createRoomModal.classList.remove('active');
            roomNameInput.value = '';
            roomTopicInput.value = '';
            roomPrivateCheckbox.checked = false;
            allowedUsersContainer.style.display = 'none';
            allowedUsersInput.value = '';
            showNotification('Успех', `Комната "${response.room.name}" создана`);
        } else {
            alert(response.error);
        }
    });
});

sendBtn.addEventListener('click', sendMessage);
messageInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
    }
});

function sendMessage() {
    const content = messageInput.value.trim();
    if (!content || !currentRoom) return;

    socket.emit('roomMessage', { content }, (response) => {
        if (response.success) {
            messageInput.value = '';
            socket.emit('typing', { isTyping: false });
        } else {
            showNotification('Ошибка', response.error);
        }
    });
}

socket.on('newMessage', (message) => {
    displayMessage(message);
});

function displayMessage(message) {
    const messageElement = document.createElement('div');
    messageElement.className = 'message';
    messageElement.dataset.messageId = message.id;

    if (message.username === currentUser.username) {
        messageElement.classList.add('own');
    }

    const content = highlightMentions(message.content);
    const time = new Date(message.timestamp).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });

    messageElement.innerHTML = `
        <div class="message-header">
            <span class="message-username">${message.username}</span>
            <span class="message-time">${time}</span>
        </div>
        <div class="message-content">${content}</div>
        <div class="message-footer">
            <button class="like-btn ${message.likes.includes(currentUser.username) ? 'liked' : ''}" data-message-id="${message.id}">
                ❤️ <span class="like-count">${message.likeCount}</span>
            </button>
        </div>
    `;

    const likeBtn = messageElement.querySelector('.like-btn');
    likeBtn.addEventListener('click', () => {
        socket.emit('likeMessage', { messageId: message.id }, (response) => {
            if (!response.success) {
                showNotification('Ошибка', response.error);
            }
        });
    });

    messagesContainer.appendChild(messageElement);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

function highlightMentions(content) {
    return content.replace(/@(\w+)/g, '<span class="mention">@$1</span>');
}

messageInput.addEventListener('input', () => {
    if (!currentRoom) return;

    socket.emit('typing', { isTyping: true });

    clearTimeout(typingTimeout);
    typingTimeout = setTimeout(() => {
        socket.emit('typing', { isTyping: false });
    }, 3000);
});

socket.on('userTyping', (data) => {
    if (data.isTyping) {
        typingIndicator.textContent = `${data.username} печатает...`;
    } else {
        typingIndicator.textContent = '';
    }
});

socket.on('userJoined', (data) => {
    if (data.roomId === currentRoom) {
        showNotification('Присоединился', `${data.username} присоединился к комнате`);
    }
});

socket.on('userLeft', (data) => {
    if (data.roomId === currentRoom) {
        showNotification('Покинул', `${data.username} покинул комнату`);
    }
});

socket.on('participantsUpdate', (participants) => {
    renderParticipants(participants);
});

function renderParticipants(participants) {
    participantsList.innerHTML = '';
    participants.forEach(participant => {
        const participantElement = document.createElement('div');
        participantElement.className = 'participant-item';
        participantElement.innerHTML = `
            <span class="status-indicator ${participant.status}"></span>
            ${participant.username}
        `;
        participantsList.appendChild(participantElement);
    });
}

socket.on('messageLiked', (data) => {
    const messageElement = document.querySelector(`[data-message-id="${data.messageId}"]`);
    if (messageElement) {
        const likeBtn = messageElement.querySelector('.like-btn');
        const likeCount = messageElement.querySelector('.like-count');
        likeCount.textContent = data.likeCount;

        if (data.likes.includes(currentUser.username)) {
            likeBtn.classList.add('liked');
        } else {
            likeBtn.classList.remove('liked');
        }
    }
});

socket.on('mentionNotification', (data) => {
    showNotification(`Упоминание от ${data.from}`, data.message.content.substring(0, 50) + '...');
});

socket.on('offlineMessages', (messages) => {
    if (messages.length > 0) {
        showNotification('Офлайн сообщения', `У вас ${messages.length} новых сообщений`);
    }
});

function showNotification(title, message) {
    notificationToast.innerHTML = `<strong>${title}</strong><div>${message}</div>`;
    notificationToast.classList.add('show');

    setTimeout(() => {
        notificationToast.classList.remove('show');
    }, 4000);
}

socket.on('connect', () => {
    console.log('Connected to server');
});

socket.on('disconnect', () => {
    console.log('Disconnected from server');
    showNotification('Отключено', 'Соединение с сервером потеряно');
});