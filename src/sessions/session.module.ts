import { Module } from '@nestjs/common';
import { WhatsAppModule } from '../whatsapp/whatsapp.module';
import { SessionController } from './session.controller';

@Module({
  imports: [WhatsAppModule],
  controllers: [SessionController],
})
export class SessionModule {}