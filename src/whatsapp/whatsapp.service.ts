import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import makeWASocket, { 
  ConnectionState, 
  WASocket, 
  AuthenticationState, 
  SignalDataTypeMap,
  DisconnectReason,
  fetchLatestBaileysVersion
} from '@whiskeysockets/baileys';
import { Boom } from '@hapi/boom';
import { Session, SessionDocument, SessionStatus } from '../database/session.schema';
import { AuthService } from '../database/auth.service';
import { CommandService } from '../commands/command.service';
import { CommandContext } from '../commands/command.interface';
import { WhatsAppWebSocketGateway } from '../websocket/whatsapp-websocket.gateway';

@Injectable()
export class WhatsAppService implements OnModuleInit {
  private readonly logger = new Logger(WhatsAppService.name);
  private sessions: Map<string, WASocket> = new Map();

  constructor(
    @InjectModel(Session.name) private sessionModel: Model<SessionDocument>,
    private authService: AuthService,
    private commandService: CommandService,
    private websocketGateway: WhatsAppWebSocketGateway,
  ) {}

  /**
   * Se ejecuta automáticamente al inicializar el módulo
   */
  async onModuleInit() {
    this.logger.log('Initializing WhatsApp Service...');
    await this.restoreExistingSessions();
  }

  /**
   * Restaura todas las sesiones activas desde MongoDB al iniciar la aplicación
   */
  private async restoreExistingSessions(): Promise<void> {
    try {
      this.logger.log('Restoring existing sessions from database...');

      // Buscar sesiones que estaban conectadas o conectándose
      const activeSessions = await this.sessionModel.find({
        status: { 
          $in: [SessionStatus.CONNECTED, SessionStatus.CONNECTING] 
        }
      });

      if (activeSessions.length === 0) {
        this.logger.log('No active sessions found to restore');
        return;
      }

      this.logger.log(`Found ${activeSessions.length} sessions to restore`);

      // Restaurar cada sesión de forma secuencial para evitar sobrecarga
      for (const sessionDoc of activeSessions) {
        try {
          this.logger.log(`Attempting to restore session: ${sessionDoc.sessionId}`);
          
          // Verificar que tenga credenciales válidas antes de intentar restaurar
          const hasValidCreds = await this.authService.hasValidCredentials(sessionDoc.sessionId);
          
          if (!hasValidCreds) {
            this.logger.warn(`Session ${sessionDoc.sessionId} has no valid credentials, marking as disconnected`);
            await this.sessionModel.updateOne(
              { sessionId: sessionDoc.sessionId },
              { status: SessionStatus.DISCONNECTED, lastActivity: new Date() }
            );
            continue;
          }

          // Restaurar la sesión
          await this.restoreSessionOnStartup(sessionDoc.sessionId);
          
          // Pequeña pausa entre restauraciones para evitar saturar WhatsApp servers
          await new Promise(resolve => setTimeout(resolve, 2000));
          
        } catch (error) {
          this.logger.error(`Failed to restore session ${sessionDoc.sessionId}:`, error);
          
          // Marcar como desconectada si hay error
          try {
            await this.sessionModel.updateOne(
              { sessionId: sessionDoc.sessionId },
              { status: SessionStatus.DISCONNECTED, lastActivity: new Date() }
            );
          } catch (updateError) {
            this.logger.error(`Failed to update session status for ${sessionDoc.sessionId}:`, updateError);
          }
        }
      }

      this.logger.log('Finished restoring existing sessions');
    } catch (error) {
      this.logger.error('Error restoring existing sessions:', error);
    }
  }

  /**
   * Restaura una sesión específica al inicializar la aplicación (sin auto-reconexión)
   */
  private async restoreSessionOnStartup(sessionId: string): Promise<void> {
    try {
      const { state, saveCreds } = await this.authService.useMongoDBAuthState(sessionId);
      const { version } = await fetchLatestBaileysVersion();

      this.logger.log(`Restoring session ${sessionId} on startup with WA v${version.join('.')}`);

      const socket = makeWASocket({
        version,
        auth: state,
        printQRInTerminal: false,
      });

      // Configurar eventos básicos para startup
      socket.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect } = update;
        
        if (connection === 'open') {
          this.logger.log(`Session ${sessionId} restored and connected successfully on startup`);
          await this.onSessionConnected(sessionId, socket);
        } else if (connection === 'close') {
          const shouldReconnect = (lastDisconnect?.error as Boom)?.output?.statusCode !== DisconnectReason.loggedOut;
          
          if (shouldReconnect) {
            this.logger.log(`Session ${sessionId} closed on startup, will be handled by normal reconnection logic`);
            // Marcar como desconectada, será manejada por la lógica normal de reconexión
            await this.sessionModel.updateOne(
              { sessionId },
              { status: SessionStatus.DISCONNECTED, lastActivity: new Date() }
            );
          } else {
            this.logger.log(`Session ${sessionId} logged out on startup, cleaning up...`);
            await this.cleanupSession(sessionId);
          }
          
          // Remover de memory si falló la conexión inicial
          this.sessions.delete(sessionId);
        } else if (connection === 'connecting') {
          this.logger.log(`Session ${sessionId} is connecting on startup...`);
        }
      });

      socket.ev.on('creds.update', saveCreds);
      this.setupMessageHandlers(sessionId, socket);

      // Guardar socket en memoria
      this.sessions.set(sessionId, socket);

      // Actualizar estado en base de datos
      await this.sessionModel.updateOne(
        { sessionId },
        { status: SessionStatus.CONNECTING, lastActivity: new Date() }
      );

    } catch (error) {
      this.logger.error(`Critical error restoring session ${sessionId} on startup:`, error);
      
      // Si hay un error crítico (como datos corruptos), limpiar la sesión
      if (error.message.includes('ERR_INVALID_ARG_TYPE') || 
          error.message.includes('Buffer') || 
          error.message.includes('Object')) {
        this.logger.warn(`Detected data corruption in session ${sessionId} on startup, cleaning up...`);
        await this.cleanupSession(sessionId);
        await this.authService.deleteSessionAuth(sessionId);
      }
      
      throw error;
    }
  }

  /**
   * Crea una nueva sesión de WhatsApp
   */
  async createSession(sessionId: string): Promise<{ qr: string; session: any }> {
    try {
      this.logger.log(`Creating new session: ${sessionId}`);

      // Verificar si la sesión ya existe
      const existingSession = await this.sessionModel.findOne({ sessionId });
      if (existingSession) {
        throw new Error(`Session ${sessionId} already exists`);
      }

      // Configurar autenticación usando MongoDB
      const { state, saveCreds } = await this.authService.useMongoDBAuthState(sessionId);
      const { version, isLatest } = await fetchLatestBaileysVersion();

      this.logger.log(`Using WA v${version.join('.')}, isLatest: ${isLatest}`);

      // Crear socket de WhatsApp
      const socket = makeWASocket({
        version,
        auth: state,
        printQRInTerminal: false,
        // logger: undefined, // Disable logging to avoid logger interface issues
      });

      let qrString: string;
      const qrPromise = new Promise<string>((resolve, reject) => {
        const timeout = setTimeout(() => {
          reject(new Error('QR code generation timeout'));
        }, 30000);

        socket.ev.on('connection.update', async (update) => {
          const { connection, lastDisconnect, qr } = update;

          if (qr) {
            qrString = qr;
            clearTimeout(timeout);
            
            // Notificar WebSocket que el QR está listo
            this.websocketGateway.notifyQRCode(sessionId, qr);
            
            resolve(qr);
          }

          if (connection === 'close') {
            const shouldReconnect = (lastDisconnect?.error as Boom)?.output?.statusCode !== DisconnectReason.loggedOut;
            
            // Notificar desconexión
            const error = lastDisconnect?.error?.message || 'Connection closed';
            this.websocketGateway.notifySessionDisconnected(sessionId, error);
            
            if (shouldReconnect) {
              this.logger.log(`Session ${sessionId} closed, attempting to reconnect...`);
              // Reintentar la conexión después del emparejamiento exitoso
              setTimeout(async () => {
                try {
                  await this.restoreSession(sessionId);
                } catch (error) {
                  this.logger.error(`Failed to restore session ${sessionId}:`, error);
                  this.websocketGateway.notifySessionError(sessionId, error.message);
                }
              }, 3000);
            }
          } else if (connection === 'open') {
            this.logger.log(`Session ${sessionId} connected successfully`);
            await this.onSessionConnected(sessionId, socket);
          } else if (connection === 'connecting') {
            this.logger.log(`Session ${sessionId} is connecting...`);
            
            // Notificar que está conectándose
            this.websocketGateway.notifySessionStatusChange({
              sessionId,
              status: 'connecting',
              timestamp: new Date()
            });
          }
        });

        socket.ev.on('creds.update', saveCreds);
      });

      // Configurar manejo de mensajes
      this.setupMessageHandlers(sessionId, socket);

      // Guardar sesión en la base de datos
      const newSession = new this.sessionModel({
        sessionId,
        status: SessionStatus.CONNECTING,
        lastActivity: new Date(),
      });
      await newSession.save();

      // Guardar socket en memoria
      this.sessions.set(sessionId, socket);

      // Esperar el QR code
      const qr = await qrPromise;

      return {
        qr,
        session: {
          sessionId,
          status: SessionStatus.CONNECTING,
          createdAt: new Date(),
        }
      };

    } catch (error) {
      this.logger.error(`Error creating session ${sessionId}:`, error);
      throw error;
    }
  }

  /**
   * Configura los manejadores de mensajes para una sesión
   */
  private setupMessageHandlers(sessionId: string, socket: WASocket): void {
    socket.ev.on('messages.upsert', async (messageUpdate) => {
      const messages = messageUpdate.messages;

      for (const message of messages) {
        // Ignorar mensajes propios y mensajes sin contenido
        if (message.key.fromMe || !message.message) continue;

        // Extraer texto del mensaje
        const messageContent = message.message.conversation || 
                              message.message.extendedTextMessage?.text || 
                              message.message.imageMessage?.caption || 
                              message.message.videoMessage?.caption ||
                              message.message.documentMessage?.caption ||
                              '';

        // Si no hay texto ni contenido multimedia, continuar
        if (!messageContent && !this.hasMediaContent(message.message)) continue;

        try {
          // Incrementar contador de mensajes para métricas WebSocket
          this.websocketGateway.incrementMessageCount(sessionId);
          
          // Obtener mensaje multimedia si existe
          const mediaMessage = this.getMediaMessage(message);
          
          // Crear contexto del comando
          const context: CommandContext = {
            sessionId,
            from: message.key.remoteJid!,
            message: messageContent,
            messageId: message.key.id!,
            isGroup: message.key.remoteJid!.includes('@g.us'),
            sender: message.pushName,
            mediaMessage: mediaMessage,
            sock: socket
          };

          // Procesar mensaje a través del servicio de comandos solo si hay un comando
          if (messageContent) {
            const response = await this.commandService.processMessage(messageContent, context);

            if (response) {
              await this.sendMessage(sessionId, message.key.remoteJid!, response);
            }
          }

        } catch (error) {
          this.logger.error(`Error processing message in session ${sessionId}:`, error);
        }
      }
    });
  }

  /**
   * Verifica si un mensaje contiene contenido multimedia
   */
  private hasMediaContent(message: any): boolean {
    if (!message) return false;
    return !!(
      message.imageMessage || 
      message.videoMessage || 
      message.documentMessage || 
      message.audioMessage ||
      message.stickerMessage
    );
  }

  /**
   * Obtiene el mensaje multimedia si existe
   */
  private getMediaMessage(message: any): any | null {
    if (!message || !message.message) return null;

    // Verificar multimedia directo en el mensaje
    const directMedia = message.message;
    if (this.hasMediaContent(directMedia)) {
      return message;
    }
    
    // También buscar en mensajes citados (quotedMessage)
    if (message.message.extendedTextMessage?.contextInfo?.quotedMessage) {
      const quoted = message.message.extendedTextMessage.contextInfo.quotedMessage;
      if (this.hasMediaContent(quoted)) {
        // Crear un mensaje con el contenido citado
        return {
          ...message,
          message: quoted
        };
      }
    }
    
    return null;
  }

  /**
   * Maneja cuando una sesión se conecta exitosamente
   */
  private async onSessionConnected(sessionId: string, socket: WASocket): Promise<void> {
    try {
      // Obtener información del usuario
      const user = socket.user;
      const phoneNumber = user?.id?.split(':')[0] || 'unknown';
      
      // Actualizar sesión en la base de datos
      await this.sessionModel.updateOne(
        { sessionId },
        {
          status: SessionStatus.CONNECTED,
          phoneNumber: phoneNumber,
          lastActivity: new Date(),
          metadata: {
            name: user?.name,
            // verified: user?.verified, // Property might not exist in current Baileys version
          }
        }
      );

      // Notificar WebSocket que la sesión está conectada
      this.websocketGateway.notifySessionConnected(sessionId, phoneNumber, {
        name: user?.name,
        sessionId: sessionId
      });

      this.logger.log(`Session ${sessionId} authenticated for user: ${user?.name || 'Unknown'}`);

    } catch (error) {
      this.logger.error(`Error updating connected session ${sessionId}:`, error);
      this.websocketGateway.notifySessionError(sessionId, `Failed to update session: ${error.message}`);
    }
  }

  /**
   * Envía un mensaje a través de una sesión específica
   */
  async sendMessage(sessionId: string, to: string, message: string | any): Promise<void> {
    const socket = this.sessions.get(sessionId);
    if (!socket) {
      throw new Error(`Session ${sessionId} not found`);
    }

    try {
      // Si el mensaje es un string, enviarlo como texto
      if (typeof message === 'string') {
        await socket.sendMessage(to, { text: message });
        this.logger.log(`Text message sent from session ${sessionId} to ${to}`);
      } else {
        // Si el mensaje es un objeto (multimedia), enviarlo como tal
        await socket.sendMessage(to, message);
        this.logger.log(`Media message sent from session ${sessionId} to ${to}`);
      }
    } catch (error) {
      this.logger.error(`Error sending message from session ${sessionId}:`, error);
      throw error;
    }
  }

  /**
   * Pausa una sesión
   */
  async pauseSession(sessionId: string): Promise<void> {
    const socket = this.sessions.get(sessionId);
    if (!socket) {
      throw new Error(`Session ${sessionId} not found`);
    }

    try {
      socket.ws.close();
      await this.sessionModel.updateOne(
        { sessionId },
        { status: SessionStatus.PAUSED, lastActivity: new Date() }
      );
      
      this.logger.log(`Session ${sessionId} paused`);
    } catch (error) {
      this.logger.error(`Error pausing session ${sessionId}:`, error);
      throw error;
    }
  }

  /**
   * Reanuda una sesión pausada
   */
  async resumeSession(sessionId: string): Promise<void> {
    try {
      // Recrear la sesión desde las credenciales guardadas
      await this.restoreSession(sessionId);
      this.logger.log(`Session ${sessionId} resumed`);
    } catch (error) {
      this.logger.error(`Error resuming session ${sessionId}:`, error);
      throw error;
    }
  }

  /**
   * Restaura una sesión desde las credenciales guardadas en MongoDB
   */
  private async restoreSession(sessionId: string): Promise<void> {
    try {
      // Verificar si la sesión tiene credenciales válidas
      const hasValidCreds = await this.authService.hasValidCredentials(sessionId);
      
      if (!hasValidCreds) {
        throw new Error(`No valid credentials found for session ${sessionId}`);
      }

      // Eliminar socket anterior si existe
      const existingSocket = this.sessions.get(sessionId);
      if (existingSocket) {
        try {
          existingSocket.ws.close();
        } catch (error) {
          // Ignorar errores al cerrar socket anterior
        }
        this.sessions.delete(sessionId);
      }

      const { state, saveCreds } = await this.authService.useMongoDBAuthState(sessionId);
      const { version } = await fetchLatestBaileysVersion();

      this.logger.log(`Restoring session ${sessionId} with WA v${version.join('.')}`);

      const socket = makeWASocket({
        version,
        auth: state,
        printQRInTerminal: false,
        // logger: undefined, // Disable logging
      });

      // Configurar eventos de reconexión
      socket.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect } = update;
        
        if (connection === 'open') {
          this.logger.log(`Session ${sessionId} restored and connected successfully`);
          await this.onSessionConnected(sessionId, socket);
        } else if (connection === 'close') {
          const shouldReconnect = (lastDisconnect?.error as Boom)?.output?.statusCode !== DisconnectReason.loggedOut;
          if (shouldReconnect) {
            this.logger.log(`Restored session ${sessionId} closed, will retry...`);
            // No hacer reintentos automáticos aquí para evitar bucles infinitos
          } else {
            this.logger.log(`Session ${sessionId} logged out, cleaning up...`);
            await this.cleanupSession(sessionId);
          }
        } else if (connection === 'connecting') {
          this.logger.log(`Session ${sessionId} is reconnecting...`);
        }
      });

      socket.ev.on('creds.update', saveCreds);
      this.setupMessageHandlers(sessionId, socket);

      // Guardar socket
      this.sessions.set(sessionId, socket);

      // Actualizar estado en base de datos
      await this.sessionModel.updateOne(
        { sessionId },
        { status: SessionStatus.CONNECTING, lastActivity: new Date() }
      );

    } catch (error) {
      this.logger.error(`Critical error restoring session ${sessionId}:`, error);
      
      // Si hay un error crítico (como datos corruptos), limpiar la sesión
      if (error.message.includes('ERR_INVALID_ARG_TYPE') || 
          error.message.includes('Buffer') || 
          error.message.includes('Object')) {
        this.logger.warn(`Detected data corruption in session ${sessionId}, cleaning up...`);
        await this.cleanupSession(sessionId);
        await this.authService.deleteSessionAuth(sessionId);
      }
      
      throw error;
    }
  }

  /**
   * Limpia una sesión cuando se desconecta permanentemente
   */
  private async cleanupSession(sessionId: string): Promise<void> {
    try {
      // Cerrar socket si existe
      const socket = this.sessions.get(sessionId);
      if (socket) {
        socket.ws.close();
        this.sessions.delete(sessionId);
      }

      // Actualizar estado en base de datos
      await this.sessionModel.updateOne(
        { sessionId },
        { status: SessionStatus.DISCONNECTED, lastActivity: new Date() }
      );

      this.logger.log(`Session ${sessionId} cleaned up`);
    } catch (error) {
      this.logger.error(`Error cleaning up session ${sessionId}:`, error);
    }
  }

  /**
   * Elimina una sesión y todos sus datos de autenticación
   */
  async deleteSession(sessionId: string): Promise<void> {
    try {
      // Cerrar socket si existe
      const socket = this.sessions.get(sessionId);
      if (socket) {
        socket.ws.close();
        this.sessions.delete(sessionId);
      }

      // Eliminar datos de autenticación de MongoDB
      await this.authService.deleteSessionAuth(sessionId);

      // Eliminar de base de datos
      await this.sessionModel.deleteOne({ sessionId });

      this.logger.log(`Session ${sessionId} deleted successfully`);
    } catch (error) {
      this.logger.error(`Error deleting session ${sessionId}:`, error);
      throw error;
    }
  }

  /**
   * Elimina solo los datos de autenticación de una sesión (mantiene la metadata)
   */
  async deleteSessionAuth(sessionId: string): Promise<void> {
    try {
      // Eliminar datos de autenticación de MongoDB
      await this.authService.deleteSessionAuth(sessionId);

      // Actualizar estado en base de datos (mantener la sesión pero marcar como desconectada)
      await this.sessionModel.updateOne(
        { sessionId },
        { 
          status: SessionStatus.DISCONNECTED, 
          lastActivity: new Date(),
          phoneNumber: undefined,
          metadata: {}
        }
      );

      this.logger.log(`Auth data for session ${sessionId} deleted successfully`);
    } catch (error) {
      this.logger.error(`Error deleting auth data for session ${sessionId}:`, error);
      throw error;
    }
  }

  /**
   * Obtiene todas las sesiones
   */
  async getAllSessions(): Promise<SessionDocument[]> {
    return this.sessionModel.find().exec();
  }

  /**
   * Obtiene una sesión específica
   */
  async getSession(sessionId: string): Promise<SessionDocument | null> {
    return this.sessionModel.findOne({ sessionId }).exec();
  }

  /**
   * Obtiene estadísticas de autenticación de una sesión
   */
  async getAuthStats(sessionId: string): Promise<any> {
    return this.authService.getAuthStats(sessionId);
  }
}