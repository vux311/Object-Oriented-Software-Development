import { Module } from '@nestjs/common';
import { TelemetryModule } from '../telemetry/telemetry.module.js';
import { MqttService } from './mqtt.service.js';

@Module({
  imports: [TelemetryModule],
  providers: [MqttService],
})
export class MqttModule {}
