import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getInfo(): any {
    return {
      name: 'Kurisu WhatsApp Bot',
      version: '1.0.0',
      description: 'Multi-session WhatsApp bot using NestJS and Baileys',
      status: 'running',
      timestamp: new Date().toISOString(),
      features: [
        'Multi-session support',
        'MongoDB storage',
        'Command system',
        'REST API endpoints',
      ],
    };
  }

  getHealth(): any {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      memory: process.memoryUsage(),
    };
  }
}