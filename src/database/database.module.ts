import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AppConfigModule } from '../config/app-config.module';
import { AppConfigService } from '../config/app-config.service';
import { Session, SessionSchema } from './session.schema';
import { AuthKey, AuthKeySchema } from './auth-key.schema';
import { AuthCred, AuthCredSchema } from './auth-cred.schema';
import { AuthService } from './auth.service';

@Module({
  imports: [
    MongooseModule.forRootAsync({
      imports: [AppConfigModule],
      useFactory: async (configService: AppConfigService) => ({
        uri: configService.mongodbUri,
      }),
      inject: [AppConfigService],
    }),
    MongooseModule.forFeature([
      { name: Session.name, schema: SessionSchema },
      { name: AuthKey.name, schema: AuthKeySchema },
      { name: AuthCred.name, schema: AuthCredSchema },
    ]),
  ],
  providers: [AuthService],
  exports: [MongooseModule, AuthService],
})
export class DatabaseModule {}