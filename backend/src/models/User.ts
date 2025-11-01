export class User {
    public id: string;
    public username: string;
    public status: 'online' | 'typing' | 'away';
    public currentRoom: string | null;
    public lastActivity: number;

    constructor(id: string, username: string) {
        this.id = id;
        this.username = username;
        this.status = 'online';
        this.currentRoom = null;
        this.lastActivity = Date.now();
    }

    updateActivity(): void {
        this.lastActivity = Date.now();
        if (this.status === 'away') {
            this.status = 'online';
        }
    }

    setStatus(status: 'online' | 'typing' | 'away'): void {
        this.status = status;
        this.lastActivity = Date.now();
    }

    joinRoom(roomId: string): void {
        this.currentRoom = roomId;
    }

    leaveRoom(): void {
        this.currentRoom = null;
    }
}