import { Injectable } from '@nestjs/common';
import { BaseCommand, CommandContext } from './command.interface';
import Sticker, { StickerTypes } from 'ws-sticker-maker';
import { downloadMediaMessage, getContentType } from '@whiskeysockets/baileys';

@Injectable()
export class StickerCommand extends BaseCommand {
  name = 'sticker';
  description = 'Convierte imágenes, GIFs, videos o documentos en stickers';

  async execute(context: CommandContext): Promise<string | any> {
    try {
      // Verificar si hay un mensaje multimedia en el contexto
      if (!context.mediaMessage) {
        return `❌ No se encontró ningún archivo multimedia.\n\n` +
               `📋 **Uso del comando:**\n` +
               `• Envía una imagen, GIF, video o documento junto con !sticker\n` +
               `• O responde a un mensaje multimedia con !sticker\n\n` +
               `💡 *Tipos de archivo soportados:* Imágenes, GIFs, videos, documentos`;
      }

      const messageType = getContentType(context.mediaMessage.message || context.mediaMessage);
      
      // Verificar si es un tipo de archivo soportado
      if (!this.isMediaSupported(messageType)) {
        return `❌ Tipo de archivo no soportado: ${messageType}\n\n` +
               `📋 **Tipos soportados:**\n` +
               `• Imágenes (jpg, png, webp)\n` +
               `• GIFs\n` +
               `• Videos (mp4, avi, mov)\n` +
               `• Documentos con imágenes`;
      }

      // Descargar el archivo multimedia
      let mediaBuffer: Buffer;
      try {
        mediaBuffer = await downloadMediaMessage(
          context.mediaMessage, // Pasar el mensaje completo, no solo message.message
          'buffer',
          {},
          {
            logger: {
              level: 'silent' as any,
              child: () => ({ level: 'silent' } as any)
            } as any,
            reuploadRequest: context.sock?.updateMediaMessage
          }
        ) as Buffer;
      } catch (error) {
        return `❌ Error al descargar el archivo multimedia. Intenta nuevamente.`;
      }

      if (!mediaBuffer || mediaBuffer.length === 0) {
        return `❌ No se pudo descargar el archivo multimedia.`;
      }

      // Crear configuración del sticker basada en el tipo de archivo
      const stickerConfig = this.getStickerConfig(messageType, context.message);
      
      // Crear el sticker
      let stickerBuffer: Buffer;
      try {
        const sticker = new Sticker(mediaBuffer)
          .setAuthor(stickerConfig.author)
          .setPack(stickerConfig.pack)
          .setQuality(stickerConfig.quality)
          .setId(this.generateStickerId())
          .setType(stickerConfig.type);

        // Configuraciones específicas para videos/GIFs
        if (messageType === 'videoMessage' || this.isAnimatedContent(messageType)) {
          sticker.setFps(stickerConfig.fps);
        }

        // Configuración de fondo si es necesario
        if (stickerConfig.backgroundColor) {
          sticker.setBackground(stickerConfig.backgroundColor as any);
        }

        stickerBuffer = await sticker.toBuffer();
      } catch (error) {
        return `❌ Error al crear el sticker. Verifica que el archivo sea válido.\n\n` +
               `💡 *Tip:* Algunos archivos muy grandes o corruptos pueden causar errores.`;
      }

      // Devolver el mensaje de sticker en formato Baileys
      return {
        sticker: stickerBuffer
      };

    } catch (error) {
      return `❌ Error interno al procesar el comando sticker. Intenta nuevamente.`;
    }
  }

  /**
   * Verifica si el tipo de mensaje está soportado para crear stickers
   */
  private isMediaSupported(messageType: string | undefined): boolean {
    const supportedTypes = [
      'imageMessage',
      'videoMessage', 
      'documentMessage'
    ];
    
    return supportedTypes.includes(messageType || '');
  }

  /**
   * Verifica si el contenido es animado (video/GIF)
   */
  private isAnimatedContent(messageType: string | undefined): boolean {
    return messageType === 'videoMessage';
  }

  /**
   * Obtiene la configuración del sticker basada en el tipo de archivo y argumentos
   */
  private getStickerConfig(messageType: string | undefined, args: string = '') {
    const config = {
      author: 'Kurisu Bot',
      pack: 'Kurisu Stickers',
      quality: 80,
      type: StickerTypes.DEFAULT,
      fps: 10,
      backgroundColor: null as string | null
    };

    // Analizar argumentos para personalización
    const argList = args.toLowerCase().split(' ');
    
    // Tipo de sticker
    if (argList.includes('cropped') || argList.includes('crop')) {
      config.type = StickerTypes.CROPPED;
    } else if (argList.includes('full')) {
      config.type = StickerTypes.FULL;
      config.backgroundColor = '#ffffff'; // Fondo blanco por defecto para full
    } else if (argList.includes('circle') || argList.includes('circular')) {
      config.type = StickerTypes.CIRCLE;
    }

    // Calidad para videos/GIFs (para mantener tamaño bajo)
    if (this.isAnimatedContent(messageType)) {
      config.quality = 15; // Menor calidad para videos para evitar archivos muy grandes
      config.fps = 8; // Menos FPS para mejor rendimiento
    }

    // Color de fondo personalizado
    const backgroundMatch = args.match(/#([a-fA-F0-9]{6})/);
    if (backgroundMatch) {
      config.backgroundColor = backgroundMatch[0];
    }

    // Autor personalizado
    const authorMatch = args.match(/author:([^\s]+)/i);
    if (authorMatch) {
      config.author = authorMatch[1];
    }

    return config;
  }

  /**
   * Genera un ID único para el sticker
   */
  private generateStickerId(): string {
    return `kurisu_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Obtiene una descripción legible del tipo de sticker
   */
  private getTypeDescription(type: StickerTypes): string {
    switch (type) {
      case StickerTypes.DEFAULT:
        return 'Normal (sin recorte)';
      case StickerTypes.CROPPED:
        return 'Recortado (cuadrado)';
      case StickerTypes.FULL:
        return 'Completo (con fondo)';
      case StickerTypes.CIRCLE:
        return 'Circular';
      default:
        return 'Normal';
    }
  }
}