import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type AuthCredDocument = AuthCred & Document;

@Schema({
  timestamps: true,
  collection: 'auth_creds',
})
export class AuthCred {
  @Prop({ required: true, unique: true, index: true })
  sessionId: string;

  @Prop({ required: true, type: Object })
  credentials: any;

  @Prop({ default: Date.now })
  createdAt?: Date;

  @Prop({ default: Date.now })
  updatedAt?: Date;
}

export const AuthCredSchema = SchemaFactory.createForClass(AuthCred);