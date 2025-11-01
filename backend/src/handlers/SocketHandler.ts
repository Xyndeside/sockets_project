import {Server, Socket} from 'socket.io';
import {AuthService} from '../services/AuthService';
import {ChatService} from '../services/ChatService';

export class SocketHandler {
    constructor(
        private io: Server,
        private authService: AuthService,
        private chatService: ChatService
    ) {
    }

    handleConnection(socket: Socket): void {
        console.log('Client connected:', socket.id);
        this.registerEventHandlers(socket);
    }

    private registerEventHandlers(socket: Socket): void {
        socket.on('register', (data, callback) => this.handleRegister(socket, data, callback));
        socket.on('createRoom', (data, callback) => this.handleCreateRoom(socket, data, callback));
        socket.on('joinRoom', (data, callback) => this.handleJoinRoom(socket, data, callback));
        socket.on('leaveRoom', () => this.handleLeaveRoom(socket));
        socket.on('roomMessage', (data, callback) => this.handleRoomMessage(socket, data, callback));
        socket.on('typing', (data) => this.handleTyping(socket, data));
        socket.on('likeMessage', (data, callback) => this.handleLikeMessage(socket, data, callback));
        socket.on('disconnect', () => this.handleDisconnect(socket));
    }

    private async handleRegister(
        socket: Socket,
        data: { username: string },
        callback: Function
    ): Promise<void> {
        const result = this.authService.register(socket.id, data.username);

        if (result.success && result.user) {
            console.log('User registered:', result.user.username);

            const offlineMessages = this.chatService.getOfflineMessages(result.user.username);
            if (offlineMessages.length > 0) {
                socket.emit('offlineMessages', offlineMessages.map(msg => msg.toJSON()));
            }

            const publicRooms = this.chatService.getPublicRooms();
            socket.emit('roomsList', publicRooms.map(room => this.formatRoomInfo(room)));

            callback({success: true, user: {id: result.user.id, username: result.user.username}});
        } else {
            callback({success: false, error: result.error});
        }
    }

    private handleCreateRoom(
        socket: Socket,
        data: { name: string; topic: string; isPrivate: boolean; allowedUsers: string[] },
        callback: Function
    ): void {
        const user = this.authService.getUser(socket.id);
        if (!user) {
            callback({success: false, error: 'Not authenticated'});
            return;
        }

        const roomId = this.generateRoomId();
        const room = this.chatService.createRoom(
            roomId,
            data.name,
            data.topic,
            data.isPrivate,
            user.username,
            data.allowedUsers
        );

        this.io.emit('newRoom', this.formatRoomInfo(room));
        callback({success: true, room: {id: room.id, name: room.name}});
    }

    private handleJoinRoom(
        socket: Socket,
        data: { roomId: string },
        callback: Function
    ): void {
        const user = this.authService.getUser(socket.id);
        if (!user) {
            callback({success: false, error: 'Not authenticated'});
            return;
        }

        const room = this.chatService.getRoom(data.roomId);
        if (!room) {
            callback({success: false, error: 'Room not found'});
            return;
        }

        if (!room.canJoin(user.username)) {
            callback({success: false, error: 'Access denied to private room'});
            return;
        }

        this.leaveCurrentRoom(socket, user);

        socket.join(data.roomId);
        user.joinRoom(data.roomId);
        room.addParticipant(socket.id);

        const messages = this.chatService.getRoomMessages(data.roomId);
        const participants = this.getRoomParticipants(data.roomId);

        socket.to(data.roomId).emit('userJoined', {username: user.username, roomId: data.roomId});
        this.updateRoomParticipants(data.roomId);

        callback({
            success: true,
            messages: messages.map(msg => msg.toJSON()),
            participants
        });
    }

    private handleLeaveRoom(socket: Socket): void {
        const user = this.authService.getUser(socket.id);
        if (!user || !user.currentRoom) return;

        this.leaveRoom(socket, user, user.currentRoom);
    }

    private handleRoomMessage(
        socket: Socket,
        data: { content: string },
        callback: Function
    ): void {
        const user = this.authService.getUser(socket.id);
        if (!user || !user.currentRoom) {
            callback({success: false, error: 'Not in a room'});
            return;
        }

        const validation = this.chatService.validateMessage(data.content, socket.id);
        if (!validation.valid) {
            callback({success: false, error: validation.error});
            return;
        }

        user.updateActivity();
        const message = this.chatService.addMessage(user.currentRoom, socket.id, user.username, data.content);

        this.io.to(user.currentRoom).emit('newMessage', message.toJSON());
        this.handleMentions(message, user);

        callback({success: true, messageId: message.id});
    }

    private handleTyping(socket: Socket, data: { isTyping: boolean }): void {
        const user = this.authService.getUser(socket.id);
        if (!user || !user.currentRoom) return;

        user.setStatus(data.isTyping ? 'typing' : 'online');
        socket.to(user.currentRoom).emit('userTyping', {username: user.username, isTyping: data.isTyping});

        this.updateRoomParticipants(user.currentRoom);
    }

    private handleLikeMessage(
        socket: Socket,
        data: { messageId: string },
        callback: Function
    ): void {
        const user = this.authService.getUser(socket.id);
        if (!user) {
            callback({success: false, error: 'Not authenticated'});
            return;
        }

        const message = this.chatService.likeMessage(data.messageId, user.username);
        if (message) {
            this.io.to(message.roomId).emit('messageLiked', {
                messageId: message.id,
                likes: message.getLikers(),
                likeCount: message.getLikeCount()
            });
            callback({success: true});
        } else {
            callback({success: false, error: 'Message not found'});
        }
    }

    private handleDisconnect(socket: Socket): void {
        const user = this.authService.getUser(socket.id);
        if (user) {
            console.log('User disconnected:', user.username);

            if (user.currentRoom) {
                this.leaveRoom(socket, user, user.currentRoom);
            }

            this.authService.removeUser(socket.id);
        }
    }

    private leaveRoom(socket: Socket, user: any, roomId: string): void {
        const room = this.chatService.getRoom(roomId);
        if (room) {
            room.removeParticipant(socket.id);
            this.io.to(roomId).emit('userLeft', {username: user.username, roomId});
            this.updateRoomParticipants(roomId);
        }

        socket.leave(roomId);
        user.leaveRoom();
    }

    private leaveCurrentRoom(socket: Socket, user: any): void {
        if (user.currentRoom) {
            this.leaveRoom(socket, user, user.currentRoom);
        }
    }

    private updateRoomParticipants(roomId: string): void {
        const participants = this.getRoomParticipants(roomId);
        this.io.to(roomId).emit('participantsUpdate', participants);
        this.broadcastRoomsList();
    }

    private handleMentions(message: any, user: any): void {
        if (message.mentions.length > 0) {
            message.mentions.forEach((mentionedUsername: string) => {
                const mentionedUser = this.authService.getUserByUsername(mentionedUsername);
                if (mentionedUser) {
                    if (this.authService.isUserOnline(mentionedUsername)) {
                        this.io.to(mentionedUser.id).emit('mentionNotification', {
                            from: user.username,
                            message: message.toJSON(),
                            roomId: user.currentRoom
                        });
                    } else {
                        this.chatService.addOfflineMessage(mentionedUsername, message);
                    }
                }
            });
        }
    }

    private getRoomParticipants(roomId: string): Array<{ username: string; status: string }> {
        const room = this.chatService.getRoom(roomId);
        if (!room) return [];

        return Array.from(room.participants)
            .map(id => this.authService.getUser(id))
            .filter(u => u !== undefined)
            .map(u => ({username: u!.username, status: u!.status}));
    }

    private broadcastRoomsList(): void {
        const publicRooms = this.chatService.getPublicRooms();
        this.io.emit('roomsList', publicRooms.map(room => this.formatRoomInfo(room)));
    }

    private formatRoomInfo(room: any) {
        return {
            id: room.id,
            name: room.name,
            topic: room.topic,
            isPrivate: room.isPrivate,
            participantCount: room.getParticipantCount()
        };
    }

    private generateRoomId(): string {
        return `room_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    startActivityMonitoring(): void {
        setInterval(() => {
            const users = this.authService.getAllUsers();
            const now = Date.now();
            users.forEach(user => {
                if (now - user.lastActivity > 60000 && user.status !== 'away') {
                    user.setStatus('away');
                    this.io.emit('userStatusChanged', {username: user.username, status: 'away'});

                    if (user.currentRoom) {
                        this.updateRoomParticipants(user.currentRoom);
                    }
                }
            });
        }, 10000);
    }
}