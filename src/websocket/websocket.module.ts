import { Module } from '@nestjs/common';
import { WhatsAppWebSocketGateway } from './whatsapp-websocket.gateway';
import { WebSocketController } from './websocket.controller';

@Module({
  providers: [WhatsAppWebSocketGateway],
  controllers: [WebSocketController],
  exports: [WhatsAppWebSocketGateway],
})
export class WebSocketModule {}