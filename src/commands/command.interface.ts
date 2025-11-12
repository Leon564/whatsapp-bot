export interface CommandContext {
  sessionId: string;
  from: string;
  message: string;
  messageId: string;
  isGroup: boolean;
  groupMetadata?: any;
  sender?: any;
  mediaMessage?: any; // Mensaje multimedia de Baileys
  sock?: any; // Socket de WhatsApp para funciones adicionales
}

export interface CommandHandler {
  name: string;
  description: string;
  execute(context: CommandContext): Promise<string | any>;
}

export abstract class BaseCommand implements CommandHandler {
  abstract name: string;
  abstract description: string;
  abstract execute(context: CommandContext): Promise<string | any>;
}