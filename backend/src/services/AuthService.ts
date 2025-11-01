import { User } from '../models/User';

export class AuthService {
    private users: Map<string, User>;
    private usernameToId: Map<string, string>;

    constructor() {
        this.users = new Map();
        this.usernameToId = new Map();
    }

    register(socketId: string, username: string): { success: boolean; user?: User; error?: string } {
        if (!username || username.trim().length === 0) {
            return { success: false, error: 'Username cannot be empty' };
        }

        if (username.length > 20) {
            return { success: false, error: 'Username too long (max 20 characters)' };
        }

        if (this.usernameToId.has(username)) {
            return { success: false, error: 'Username already taken' };
        }

        const user = new User(socketId, username);
        this.users.set(socketId, user);
        this.usernameToId.set(username, socketId);

        return { success: true, user };
    }

    getUser(socketId: string): User | undefined {
        return this.users.get(socketId);
    }

    getUserByUsername(username: string): User | undefined {
        const socketId = this.usernameToId.get(username);
        return socketId ? this.users.get(socketId) : undefined;
    }

    removeUser(socketId: string): void {
        const user = this.users.get(socketId);
        if (user) {
            this.usernameToId.delete(user.username);
            this.users.delete(socketId);
        }
    }

    getAllUsers(): User[] {
        return Array.from(this.users.values());
    }

    isUserOnline(username: string): boolean {
        return this.usernameToId.has(username);
    }
}