import { Injectable, Logger } from '@nestjs/common';
import { 
  WebSocketGateway, 
  WebSocketServer, 
  SubscribeMessage, 
  OnGatewayConnection, 
  OnGatewayDisconnect,
  MessageBody,
  ConnectedSocket
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

export interface SessionStatusUpdate {
  sessionId: string;
  status: 'connecting' | 'connected' | 'disconnected' | 'paused' | 'error' | 'qr-ready';
  timestamp: Date;
  phoneNumber?: string;
  userData?: any;
  qrCode?: string;
  error?: string;
  connectionTime?: number; // tiempo en segundos desde que se conectó
}

export interface SessionMetrics {
  sessionId: string;
  status: string;
  connectedSince?: Date;
  connectionDuration?: number; // en segundos
  lastActivity: Date;
  phoneNumber?: string;
  messageCount?: number;
}

@WebSocketGateway({
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
    credentials: true,
  },
  namespace: 'whatsapp'
})
@Injectable()
export class WhatsAppWebSocketGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(WhatsAppWebSocketGateway.name);
  private connectedClients: Map<string, Socket> = new Map();
  private sessionConnectedTimes: Map<string, Date> = new Map();
  private sessionMetrics: Map<string, SessionMetrics> = new Map();
  private metricsInterval: NodeJS.Timeout;

  afterInit(server: Server) {
    this.logger.log('WebSocket Gateway initialized');
    
    // Iniciar el envío de métricas cada 5 segundos
    this.startMetricsInterval();
  }

  handleConnection(client: Socket) {
    this.logger.log(`Client connected: ${client.id}`);
    this.connectedClients.set(client.id, client);
    
    // Enviar estado inicial de todas las sesiones
    this.sendCurrentSessionsStatus(client);
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Client disconnected: ${client.id}`);
    this.connectedClients.delete(client.id);
  }

  /**
   * Permite a los clientes suscribirse a una sesión específica
   */
  @SubscribeMessage('subscribe-session')
  handleSubscribeToSession(
    @MessageBody() data: { sessionId: string },
    @ConnectedSocket() client: Socket
  ) {
    const { sessionId } = data;
    client.join(`session-${sessionId}`);
    this.logger.log(`Client ${client.id} subscribed to session ${sessionId}`);
    
    // Enviar estado actual de la sesión
    const metrics = this.sessionMetrics.get(sessionId);
    if (metrics) {
      client.emit('session-status', this.formatSessionMetrics(metrics));
    }
  }

  /**
   * Permite a los clientes desuscribirse de una sesión específica
   */
  @SubscribeMessage('unsubscribe-session')
  handleUnsubscribeFromSession(
    @MessageBody() data: { sessionId: string },
    @ConnectedSocket() client: Socket
  ) {
    const { sessionId } = data;
    client.leave(`session-${sessionId}`);
    this.logger.log(`Client ${client.id} unsubscribed from session ${sessionId}`);
  }

  /**
   * Solicita el estado actual de todas las sesiones
   */
  @SubscribeMessage('get-all-sessions')
  handleGetAllSessions(@ConnectedSocket() client: Socket) {
    this.sendCurrentSessionsStatus(client);
  }

  /**
   * Notifica sobre cambios de estado de una sesión
   */
  notifySessionStatusChange(update: SessionStatusUpdate) {
    this.logger.log(`Broadcasting session status change: ${update.sessionId} -> ${update.status}`);
    
    // Actualizar métricas
    this.updateSessionMetrics(update);
    
    // Enviar a todos los clientes conectados
    this.server.emit('session-status-change', update);
    
    // Enviar a clientes suscritos a esta sesión específica
    this.server.to(`session-${update.sessionId}`).emit('session-status', update);
  }

  /**
   * Notifica cuando se genera un código QR
   */
  notifyQRCode(sessionId: string, qrCode: string) {
    const update: SessionStatusUpdate = {
      sessionId,
      status: 'qr-ready',
      timestamp: new Date(),
      qrCode
    };
    
    this.logger.log(`Broadcasting QR code for session: ${sessionId}`);
    this.notifySessionStatusChange(update);
  }

  /**
   * Notifica cuando una sesión se conecta exitosamente
   */
  notifySessionConnected(sessionId: string, phoneNumber?: string, userData?: any) {
    const now = new Date();
    this.sessionConnectedTimes.set(sessionId, now);
    
    const update: SessionStatusUpdate = {
      sessionId,
      status: 'connected',
      timestamp: now,
      phoneNumber,
      userData,
      connectionTime: 0
    };
    
    this.logger.log(`Session connected: ${sessionId} - ${phoneNumber}`);
    this.notifySessionStatusChange(update);
  }

  /**
   * Notifica cuando una sesión se desconecta
   */
  notifySessionDisconnected(sessionId: string, error?: string) {
    this.sessionConnectedTimes.delete(sessionId);
    
    const update: SessionStatusUpdate = {
      sessionId,
      status: 'disconnected',
      timestamp: new Date(),
      error
    };
    
    this.logger.log(`Session disconnected: ${sessionId}`);
    this.notifySessionStatusChange(update);
  }

  /**
   * Notifica errores en una sesión
   */
  notifySessionError(sessionId: string, error: string) {
    const update: SessionStatusUpdate = {
      sessionId,
      status: 'error',
      timestamp: new Date(),
      error
    };
    
    this.logger.log(`Session error: ${sessionId} - ${error}`);
    this.notifySessionStatusChange(update);
  }

  /**
   * Actualiza las métricas de una sesión
   */
  private updateSessionMetrics(update: SessionStatusUpdate) {
    const existing = this.sessionMetrics.get(update.sessionId) || {
      sessionId: update.sessionId,
      status: update.status,
      lastActivity: update.timestamp,
      messageCount: 0
    };

    // Actualizar métricas
    existing.status = update.status;
    existing.lastActivity = update.timestamp;
    existing.phoneNumber = update.phoneNumber || existing.phoneNumber;

    if (update.status === 'connected' && !existing.connectedSince) {
      existing.connectedSince = update.timestamp;
    }

    if (update.status === 'disconnected' || update.status === 'error') {
      existing.connectedSince = undefined;
      existing.connectionDuration = 0;
    }

    // Calcular duración de conexión
    if (existing.connectedSince) {
      existing.connectionDuration = Math.floor(
        (update.timestamp.getTime() - existing.connectedSince.getTime()) / 1000
      );
    }

    this.sessionMetrics.set(update.sessionId, existing);
  }

  /**
   * Incrementa el contador de mensajes para una sesión
   */
  incrementMessageCount(sessionId: string) {
    const metrics = this.sessionMetrics.get(sessionId);
    if (metrics) {
      metrics.messageCount = (metrics.messageCount || 0) + 1;
      metrics.lastActivity = new Date();
      this.sessionMetrics.set(sessionId, metrics);
    }
  }

  /**
   * Envía el estado actual de todas las sesiones a un cliente
   */
  private sendCurrentSessionsStatus(client: Socket) {
    const allSessions = Array.from(this.sessionMetrics.values()).map(metrics => 
      this.formatSessionMetrics(metrics)
    );
    
    client.emit('all-sessions-status', allSessions);
  }

  /**
   * Formatea las métricas de sesión para envío
   */
  private formatSessionMetrics(metrics: SessionMetrics) {
    return {
      ...metrics,
      connectionDuration: metrics.connectedSince ? 
        Math.floor((Date.now() - metrics.connectedSince.getTime()) / 1000) : 0
    };
  }

  /**
   * Inicia el intervalo de envío de métricas
   */
  private startMetricsInterval() {
    this.metricsInterval = setInterval(() => {
      this.broadcastSessionMetrics();
    }, 5000); // Cada 5 segundos
  }

  /**
   * Envía métricas actualizadas a todos los clientes
   */
  private broadcastSessionMetrics() {
    const allSessions = Array.from(this.sessionMetrics.values()).map(metrics => 
      this.formatSessionMetrics(metrics)
    );
    
    this.server.emit('sessions-metrics', allSessions);
  }

  /**
   * Detiene el intervalo de métricas al destruir el gateway
   */
  onDestroy() {
    if (this.metricsInterval) {
      clearInterval(this.metricsInterval);
    }
  }

  /**
   * Obtiene métricas de una sesión específica
   */
  getSessionMetrics(sessionId: string): SessionMetrics | undefined {
    return this.sessionMetrics.get(sessionId);
  }

  /**
   * Obtiene métricas de todas las sesiones
   */
  getAllSessionsMetrics(): SessionMetrics[] {
    return Array.from(this.sessionMetrics.values());
  }
}