import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../config/app-config.service';
import { CommandContext, CommandHandler } from './command.interface';
import { HelloCommand } from './hello.command';
import { StickerCommand } from './sticker.command';
import { DebugCommand } from './debug.command';

@Injectable()
export class CommandService {
  private commands: Map<string, CommandHandler> = new Map();

  constructor(
    private configService: AppConfigService,
    private helloCommand: HelloCommand,
    private stickerCommand: StickerCommand,
    private debugCommand: DebugCommand,
  ) {
    this.registerCommands();
  }

  private registerCommands(): void {
    // Registrar comandos
    this.commands.set(this.helloCommand.name, this.helloCommand);
    this.commands.set(this.stickerCommand.name, this.stickerCommand);
    this.commands.set(this.debugCommand.name, this.debugCommand);
  }

  async processMessage(message: string, context: CommandContext): Promise<string | any | null> {
    const prefix = this.configService.commandPrefix;
    
    // Verificar si el mensaje empieza con el prefijo
    if (!message.startsWith(prefix)) {
      return null;
    }

    // Extraer el comando y argumentos
    const messageWithoutPrefix = message.substring(prefix.length);
    const [commandName, ...args] = messageWithoutPrefix.split(' ');

    // Buscar el comando
    const command = this.commands.get(commandName.toLowerCase());
    if (!command) {
      return this.getUnknownCommandResponse(commandName);
    }

    try {
      // Ejecutar el comando
      const updatedContext = { ...context, message: args.join(' ') };
      return await command.execute(updatedContext);
    } catch (error) {
      console.error(`Error executing command ${commandName}:`, error);
      return `❌ Error al ejecutar el comando "${commandName}". Por favor, intenta nuevamente.`;
    }
  }

  private getUnknownCommandResponse(commandName: string): string {
    const availableCommands = Array.from(this.commands.keys());
    
    return `❓ Comando "${commandName}" no encontrado.\n\n` +
           `📋 **Comandos disponibles:**\n${availableCommands.map(cmd => `• ${this.configService.commandPrefix}${cmd}`).join('\n')}\n\n` +
           `💡 *Tip:* Usa ${this.configService.commandPrefix}hola para empezar.`;
  }

  getCommandsList(): CommandHandler[] {
    return Array.from(this.commands.values());
  }
}