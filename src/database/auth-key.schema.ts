import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type AuthKeyDocument = AuthKey & Document;

@Schema({
  timestamps: true,
  collection: 'auth_keys',
})
export class AuthKey {
  @Prop({ required: true, index: true })
  sessionId: string;

  @Prop({ required: true, index: true })
  keyId: string;

  @Prop({ required: true, type: Object })
  keyData: any;

  @Prop({ default: Date.now })
  createdAt?: Date;

  @Prop({ default: Date.now })
  updatedAt?: Date;
}

export const AuthKeySchema = SchemaFactory.createForClass(AuthKey);

// Índice compuesto para sessionId y keyId
AuthKeySchema.index({ sessionId: 1, keyId: 1 }, { unique: true });