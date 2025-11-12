import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class AppConfigService {
  constructor(private configService: ConfigService) {}

  get port(): number {
    return this.configService.get<number>('PORT', 3000);
  }

  get mongodbUri(): string {
    return this.configService.get<string>('MONGODB_URI', 'mongodb://localhost:27017/kurisu-whatsapp-bot');
  }

  get commandPrefix(): string {
    return this.configService.get<string>('COMMAND_PREFIX', '!');
  }

  get nodeEnv(): string {
    return this.configService.get<string>('NODE_ENV', 'development');
  }
}