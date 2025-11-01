export class Message {
    public id: string;
    public roomId: string;
    public userId: string;
    public username: string;
    public content: string;
    public timestamp: number;
    public likes: Set<string>;
    public mentions: string[];

    constructor(roomId: string, userId: string, username: string, content: string) {
        this.id = `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        this.roomId = roomId;
        this.userId = userId;
        this.username = username;
        this.content = content;
        this.timestamp = Date.now();
        this.likes = new Set();
        this.mentions = this.extractMentions(content);
    }

    private extractMentions(content: string): string[] {
        const mentionRegex = /@(\w+)/g;
        const mentions: string[] = [];
        let match: string[];
        while ((match = mentionRegex.exec(content)) !== null) {
            mentions.push(match[1]);
        }
        return mentions;
    }

    addLike(username: string): void {
        this.likes.add(username);
    }

    removeLike(username: string): void {
        this.likes.delete(username);
    }

    getLikeCount(): number {
        return this.likes.size;
    }

    getLikers(): string[] {
        return Array.from(this.likes);
    }

    toJSON() {
        return {
            id: this.id,
            roomId: this.roomId,
            userId: this.userId,
            username: this.username,
            content: this.content,
            timestamp: this.timestamp,
            likes: this.getLikers(),
            likeCount: this.getLikeCount(),
            mentions: this.mentions
        };
    }
}