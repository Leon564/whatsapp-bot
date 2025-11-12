import { 
  Controller, 
  Post, 
  Delete, 
  Patch, 
  Get, 
  Body, 
  Param, 
  HttpException, 
  HttpStatus,
  Logger
} from '@nestjs/common';
import { WhatsAppService } from '../whatsapp/whatsapp.service';
import { CreateSessionDto, SessionResponseDto, QRResponseDto } from './session.dto';

@Controller('sessions')
export class SessionController {
  private readonly logger = new Logger(SessionController.name);

  constructor(private whatsappService: WhatsAppService) {}

  /**
   * POST /sessions - Crea una nueva sesión
   */
  @Post()
  async createSession(@Body() createSessionDto: CreateSessionDto): Promise<QRResponseDto> {
    try {
      this.logger.log(`Creating session: ${createSessionDto.sessionId}`);
      
      const result = await this.whatsappService.createSession(createSessionDto.sessionId);
      
      return {
        qr: result.qr,
        sessionId: createSessionDto.sessionId,
        status: 'connecting'
      };
    } catch (error) {
      this.logger.error(`Error creating session: ${error.message}`);
      throw new HttpException(
        `Failed to create session: ${error.message}`,
        HttpStatus.BAD_REQUEST
      );
    }
  }

  /**
   * GET /sessions - Obtiene todas las sesiones
   */
  @Get()
  async getAllSessions(): Promise<SessionResponseDto[]> {
    try {
      const sessions = await this.whatsappService.getAllSessions();
      
      return sessions.map(session => ({
        sessionId: session.sessionId,
        status: session.status,
        phoneNumber: session.phoneNumber,
        lastActivity: session.lastActivity,
      }));
    } catch (error) {
      this.logger.error(`Error getting sessions: ${error.message}`);
      throw new HttpException(
        'Failed to retrieve sessions',
        HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

  /**
   * GET /sessions/:id - Obtiene una sesión específica
   */
  @Get(':id')
  async getSession(@Param('id') sessionId: string): Promise<SessionResponseDto> {
    try {
      const session = await this.whatsappService.getSession(sessionId);
      
      if (!session) {
        throw new HttpException('Session not found', HttpStatus.NOT_FOUND);
      }

      return {
        sessionId: session.sessionId,
        status: session.status,
        phoneNumber: session.phoneNumber,
        lastActivity: session.lastActivity,
      };
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }
      
      this.logger.error(`Error getting session ${sessionId}: ${error.message}`);
      throw new HttpException(
        'Failed to retrieve session',
        HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

  /**
   * DELETE /sessions/:id - Elimina una sesión
   */
  @Delete(':id')
  async deleteSession(@Param('id') sessionId: string): Promise<{ message: string }> {
    try {
      this.logger.log(`Deleting session: ${sessionId}`);
      
      await this.whatsappService.deleteSession(sessionId);
      
      return { message: `Session ${sessionId} deleted successfully` };
    } catch (error) {
      this.logger.error(`Error deleting session ${sessionId}: ${error.message}`);
      throw new HttpException(
        `Failed to delete session: ${error.message}`,
        HttpStatus.BAD_REQUEST
      );
    }
  }

  /**
   * DELETE /sessions/:id/auth - Elimina solo los datos de autenticación de una sesión
   */
  @Delete(':id/auth')
  async deleteSessionAuth(@Param('id') sessionId: string): Promise<{ message: string }> {
    try {
      this.logger.log(`Deleting auth data for session: ${sessionId}`);
      
      await this.whatsappService.deleteSessionAuth(sessionId);
      
      return { message: `Auth data for session ${sessionId} deleted successfully` };
    } catch (error) {
      this.logger.error(`Error deleting auth data for session ${sessionId}: ${error.message}`);
      throw new HttpException(
        `Failed to delete session auth data: ${error.message}`,
        HttpStatus.BAD_REQUEST
      );
    }
  }

  /**
   * PATCH /sessions/:id/pause - Pausa una sesión
   */
  @Patch(':id/pause')
  async pauseSession(@Param('id') sessionId: string): Promise<{ message: string }> {
    try {
      this.logger.log(`Pausing session: ${sessionId}`);
      
      await this.whatsappService.pauseSession(sessionId);
      
      return { message: `Session ${sessionId} paused successfully` };
    } catch (error) {
      this.logger.error(`Error pausing session ${sessionId}: ${error.message}`);
      throw new HttpException(
        `Failed to pause session: ${error.message}`,
        HttpStatus.BAD_REQUEST
      );
    }
  }

  /**
   * GET /sessions/:id/auth-stats - Obtiene estadísticas de autenticación de una sesión
   */
  @Get(':id/auth-stats')
  async getAuthStats(@Param('id') sessionId: string): Promise<any> {
    try {
      const stats = await this.whatsappService.getAuthStats(sessionId);
      
      return {
        sessionId,
        ...stats,
      };
    } catch (error) {
      this.logger.error(`Error getting auth stats for session ${sessionId}: ${error.message}`);
      throw new HttpException(
        'Failed to retrieve auth stats',
        HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

  /**
   * PATCH /sessions/:id/resume - Reanuda una sesión
   */
  @Patch(':id/resume')
  async resumeSession(@Param('id') sessionId: string): Promise<{ message: string }> {
    try {
      this.logger.log(`Resuming session: ${sessionId}`);
      
      await this.whatsappService.resumeSession(sessionId);
      
      return { message: `Session ${sessionId} resumed successfully` };
    } catch (error) {
      this.logger.error(`Error resuming session ${sessionId}: ${error.message}`);
      throw new HttpException(
        `Failed to resume session: ${error.message}`,
        HttpStatus.BAD_REQUEST
      );
    }
  }
}