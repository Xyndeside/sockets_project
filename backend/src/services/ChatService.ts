import { Room } from '../models/Room';
import { Message } from '../models/Message';

export class ChatService {
    private rooms: Map<string, Room>;
    private messages: Map<string, Message[]>;
    private offlineMessages: Map<string, Message[]>;
    private userLastMessages: Map<string, { content: string; timestamp: number }[]>;
    private readonly SPAM_WINDOW = 5000;
    private readonly MAX_DUPLICATE_MESSAGES = 3;

    constructor() {
        this.rooms = new Map();
        this.messages = new Map();
        this.offlineMessages = new Map();
        this.userLastMessages = new Map();
    }

    createRoom(id: string, name: string, topic: string, isPrivate: boolean, createdBy: string, allowedUsers: string[] = []): Room {
        const room = new Room(id, name, topic, isPrivate, createdBy, allowedUsers);
        this.rooms.set(id, room);
        this.messages.set(id, []);
        return room;
    }

    getRoom(roomId: string): Room | undefined {
        return this.rooms.get(roomId);
    }

    getPublicRooms(): Room[] {
        return Array.from(this.rooms.values()).filter(room => !room.isPrivate);
    }

    validateMessage(content: string, userId: string): { valid: boolean; error?: string } {
        if (!content || content.trim().length === 0) {
            return { valid: false, error: 'Message cannot be empty' };
        }

        if (content.length > 300) {
            return { valid: false, error: 'Message too long (max 300 characters)' };
        }

        const userMessages = this.userLastMessages.get(userId) || [];
        const now = Date.now();

        const recentMessages = userMessages.filter(msg => now - msg.timestamp < this.SPAM_WINDOW);

        const duplicateCount = recentMessages.filter(msg => msg.content === content).length;
        if (duplicateCount >= this.MAX_DUPLICATE_MESSAGES) {
            return { valid: false, error: 'Spam detected. Please wait before sending the same message again.' };
        }

        recentMessages.push({ content, timestamp: now });
        this.userLastMessages.set(userId, recentMessages);

        return { valid: true };
    }

    addMessage(roomId: string, userId: string, username: string, content: string): Message {
        const message = new Message(roomId, userId, username, content);
        const roomMessages = this.messages.get(roomId) || [];
        roomMessages.push(message);
        this.messages.set(roomId, roomMessages);
        return message;
    }

    getMessage(messageId: string): Message | undefined {
        for (const messages of this.messages.values()) {
            const message = messages.find(msg => msg.id === messageId);
            if (message) return message;
        }
        return undefined;
    }

    getRoomMessages(roomId: string, limit: number = 50): Message[] {
        const messages = this.messages.get(roomId) || [];
        return messages.slice(-limit);
    }

    addOfflineMessage(username: string, message: Message): void {
        const userOfflineMessages = this.offlineMessages.get(username) || [];
        userOfflineMessages.push(message);
        this.offlineMessages.set(username, userOfflineMessages);
    }

    getOfflineMessages(username: string): Message[] {
        const messages = this.offlineMessages.get(username) || [];
        this.offlineMessages.delete(username);
        return messages;
    }

    likeMessage(messageId: string, username: string): Message | undefined {
        const message = this.getMessage(messageId);
        if (message) {
            message.addLike(username);
        }
        return message;
    }
}