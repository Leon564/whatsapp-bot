import { Injectable } from '@nestjs/common';
import { BaseCommand, CommandContext } from './command.interface';

@Injectable()
export class HelloCommand extends BaseCommand {
  name = 'hola';
  description = 'Responde con un saludo personalizado al usuario';

  async execute(context: CommandContext): Promise<string> {
    const timeOfDay = this.getTimeOfDay();
    const greeting = this.getRandomGreeting();
    
    return `${greeting} ${timeOfDay}! 👋\n\n` +
           `Soy Kurisu, tu asistente de WhatsApp. ¿En qué puedo ayudarte hoy?\n\n` +
           `💡 *Tip:* Usa el prefijo ! seguido de un comando para interactuar conmigo.`;
  }

  private getTimeOfDay(): string {
    const hour = new Date().getHours();
    
    if (hour >= 5 && hour < 12) return '¡Buenos días!';
    if (hour >= 12 && hour < 18) return '¡Buenas tardes!';
    return '¡Buenas noches!';
  }

  private getRandomGreeting(): string {
    const greetings = [
      '¡Hola!',
      '¡Hey!',
      '¡Saludos!',
      '¡Qué tal!',
      '¡Un gusto saludarte!'
    ];
    
    return greetings[Math.floor(Math.random() * greetings.length)];
  }
}