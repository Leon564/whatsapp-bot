import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type SessionDocument = Session & Document;

export enum SessionStatus {
  CONNECTING = 'connecting',
  CONNECTED = 'connected',
  PAUSED = 'paused',
  DISCONNECTED = 'disconnected',
}

@Schema({ timestamps: true })
export class Session {
  @Prop({ required: true, unique: true })
  sessionId: string;

  @Prop({ type: Object })
  credentials: any;

  @Prop({ 
    type: String, 
    enum: SessionStatus, 
    default: SessionStatus.DISCONNECTED 
  })
  status: SessionStatus;

  @Prop({ type: Object })
  phoneNumber: string;

  @Prop({ type: Date })
  lastActivity: Date;

  @Prop({ type: Object, default: {} })
  metadata: any;
}

export const SessionSchema = SchemaFactory.createForClass(Session);