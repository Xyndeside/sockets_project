export class Room {
    public id: string;
    public name: string;
    public topic: string;
    public isPrivate: boolean;
    public allowedUsers: string[];
    public participants: Set<string>;
    public createdBy: string;

    constructor(id: string, name: string, topic: string, isPrivate: boolean, createdBy: string, allowedUsers: string[] = []) {
        this.id = id;
        this.name = name;
        this.topic = topic;
        this.isPrivate = isPrivate;
        this.allowedUsers = allowedUsers;
        this.participants = new Set();
        this.createdBy = createdBy;
    }

    canJoin(username: string): boolean {
        if (!this.isPrivate) return true;
        return this.allowedUsers.includes(username) || this.createdBy === username;
    }

    addParticipant(userId: string): void {
        this.participants.add(userId);
    }

    removeParticipant(userId: string): void {
        this.participants.delete(userId);
    }

    getParticipantCount(): number {
        return this.participants.size;
    }
}