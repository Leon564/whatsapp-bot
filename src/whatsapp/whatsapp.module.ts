import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { CommandModule } from '../commands/command.module';
import { WebSocketModule } from '../websocket/websocket.module';
import { WhatsAppService } from './whatsapp.service';

@Module({
  imports: [DatabaseModule, CommandModule, WebSocketModule],
  providers: [WhatsAppService],
  exports: [WhatsAppService],
})
export class WhatsAppModule {}