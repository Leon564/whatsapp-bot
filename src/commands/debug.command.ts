import { Injectable } from '@nestjs/common';
import { BaseCommand, CommandContext } from './command.interface';
import { getContentType } from '@whiskeysockets/baileys';

@Injectable()
export class DebugCommand extends BaseCommand {
  name = 'debug';
  description = 'Comando de depuración para verificar el contexto del mensaje';

  async execute(context: CommandContext): Promise<string> {
    const debugInfo = {
      hasMediaMessage: !!context.mediaMessage,
      messageKeys: context.mediaMessage ? Object.keys(context.mediaMessage.message || {}) : 'No media',
      sock: !!context.sock,
      sessionId: context.sessionId,
      from: context.from,
      message: context.message
    };

    if (context.mediaMessage) {
      try {
        const contentType = getContentType(context.mediaMessage.message || context.mediaMessage);
        debugInfo['contentType'] = contentType;
      } catch (error) {
        debugInfo['contentTypeError'] = error.message;
      }
    }

    return `🔧 **Debug Info:**\n\n` +
           `📱 Has Media Message: ${debugInfo.hasMediaMessage}\n` +
           `📝 Message Keys: ${debugInfo.messageKeys}\n` +
           `🔌 Has Socket: ${debugInfo.sock}\n` +
           `📋 Session ID: ${debugInfo.sessionId}\n` +
           `👤 From: ${debugInfo.from}\n` +
           `💬 Message: ${debugInfo.message}\n` +
           `📦 Content Type: ${debugInfo['contentType'] || debugInfo['contentTypeError'] || 'N/A'}\n\n` +
           `✅ Sistema funcionando correctamente`;
  }
}