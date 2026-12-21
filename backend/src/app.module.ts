import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuthModule } from './auth/auth.module.js';
import { DevicesModule } from './devices/devices.module.js';
import { HousesModule } from './houses/houses.module.js';
import { MqttModule } from './mqtt/mqtt.module.js';
import { TelemetryModule } from './telemetry/telemetry.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../.env'],
    }),
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const explicitUri = configService.get<string>('MONGO_URI');
        if (explicitUri) {
          return { uri: explicitUri };
        }

        const user = configService.get<string>(
          'MONGO_INITDB_ROOT_USERNAME',
          'swiftlet',
        );
        const pass = configService.get<string>(
          'MONGO_INITDB_ROOT_PASSWORD',
          'swiftlet_secret',
        );
        const host = configService.get<string>('MONGO_HOST', 'localhost');
        const port = configService.get<string>('MONGO_PORT', '27017');
        const dbName = configService.get<string>('MONGO_DB_NAME', 'swiftletcare');

        return {
          uri: `mongodb://${encodeURIComponent(user)}:${encodeURIComponent(pass)}@${host}:${port}/${dbName}?authSource=admin`,
        };
      },
    }),
    AuthModule,
    HousesModule,
    DevicesModule,
    TelemetryModule,
    MqttModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
