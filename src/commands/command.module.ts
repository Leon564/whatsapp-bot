import { Module } from '@nestjs/common';
import { AppConfigModule } from '../config/app-config.module';
import { CommandService } from './command.service';
import { HelloCommand } from './hello.command';
import { StickerCommand } from './sticker.command';
import { DebugCommand } from './debug.command';

@Module({
  imports: [AppConfigModule],
  providers: [CommandService, HelloCommand, StickerCommand, DebugCommand],
  exports: [CommandService],
})
export class CommandModule {}