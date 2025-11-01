import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import { AuthService } from './services/AuthService';
import { ChatService } from './services/ChatService';
import { SocketHandler } from './handlers/SocketHandler';

const app = express();
app.use(cors());

const httpServer = createServer(app);
const io = new Server(httpServer, {
    cors: {
        origin: '*',
        methods: ['GET', 'POST']
    }
});

const authService = new AuthService();
const chatService = new ChatService();
const socketHandler = new SocketHandler(io, authService, chatService);

socketHandler.startActivityMonitoring();

io.on('connection', (socket) => socketHandler.handleConnection(socket));

const PORT = 3001;
httpServer.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});