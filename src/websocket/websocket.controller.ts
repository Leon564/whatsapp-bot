import { Controller, Get, Param } from '@nestjs/common';
import { WhatsAppWebSocketGateway, SessionMetrics } from './whatsapp-websocket.gateway';

@Controller('websocket')
export class WebSocketController {
  constructor(private readonly websocketGateway: WhatsAppWebSocketGateway) {}

  /**
   * Obtener métricas de todas las sesiones
   */
  @Get('sessions/metrics')
  getAllSessionsMetrics(): SessionMetrics[] {
    return this.websocketGateway.getAllSessionsMetrics();
  }

  /**
   * Obtener métricas de una sesión específica
   */
  @Get('sessions/:sessionId/metrics')
  getSessionMetrics(@Param('sessionId') sessionId: string): SessionMetrics | null {
    const metrics = this.websocketGateway.getSessionMetrics(sessionId);
    return metrics || null;
  }

  /**
   * Obtener información del gateway WebSocket
   */
  @Get('status')
  getWebSocketStatus() {
    const allSessions = this.websocketGateway.getAllSessionsMetrics();
    const connectedSessions = allSessions.filter(s => s.status === 'connected');
    
    return {
      totalSessions: allSessions.length,
      connectedSessions: connectedSessions.length,
      disconnectedSessions: allSessions.length - connectedSessions.length,
      sessions: allSessions.map(s => ({
        sessionId: s.sessionId,
        status: s.status,
        phoneNumber: s.phoneNumber,
        connectionDuration: s.connectionDuration,
        messageCount: s.messageCount,
        lastActivity: s.lastActivity
      }))
    };
  }
}