import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { AppConfigService } from './config/app-config.service';
import { Logger } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { join } from 'path';

async function bootstrap() {
  const logger = new Logger('Bootstrap');

  try {
    // Crear aplicación NestJS con Express
    const app = await NestFactory.create<NestExpressApplication>(AppModule, {
      logger: ['log', 'error', 'warn'],
    });

    // Configurar archivos estáticos
    app.useStaticAssets(join(__dirname, '..', 'public'));

    // Obtener servicio de configuración
    const configService = app.get(AppConfigService);
    const port = configService.port;

    // Configurar CORS si es necesario
    app.enableCors({
      origin: true,
      methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
      credentials: true,
    });

    // Configurar prefijo global para API
    app.setGlobalPrefix('api/v1');

    // Iniciar servidor
    await app.listen(port);

    logger.log(`🚀 Application is running on: http://localhost:${port}`);
    logger.log(`📱 WhatsApp Bot API: http://localhost:${port}/api/v1`);
    logger.log(`🔍 Health check: http://localhost:${port}/api/v1/health`);
    logger.log(`📋 Sessions API: http://localhost:${port}/api/v1/sessions`);
    logger.log(`🌐 WebSocket Demo: http://localhost:${port}/websocket-demo.html`);
    logger.log(`🔌 WebSocket endpoint: ws://localhost:${port}/whatsapp`);
    logger.log(`🔧 Environment: ${configService.nodeEnv}`);
    logger.log(`📊 MongoDB URI: ${configService.mongodbUri}`);
    logger.log(`💬 Command prefix: ${configService.commandPrefix}`);

  } catch (error) {
    logger.error('❌ Error starting application:', error);
    process.exit(1);
  }
}

bootstrap();