export class CreateSessionDto {
  sessionId: string;
}

export class SessionResponseDto {
  sessionId: string;
  status: string;
  phoneNumber?: string;
  lastActivity: Date;
  qr?: string;
}

export class QRResponseDto {
  qr: string;
  sessionId: string;
  status: string;
}