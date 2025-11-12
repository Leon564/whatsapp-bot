import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  /**
   * GET / - Información general del bot
   */
  @Get()
  getInfo(): any {
    return this.appService.getInfo();
  }

  /**
   * GET /health - Estado de salud del servicio
   */
  @Get('health')
  getHealth(): any {
    return this.appService.getHealth();
  }
}