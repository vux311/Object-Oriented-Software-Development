import { Module } from '@nestjs/common';
import { DeviceStatusModule } from '../devices/device-status.module.js';
import { TelemetryModule } from '../telemetry/telemetry.module.js';
import { MqttService } from './mqtt.service.js';

@Module({
  imports: [TelemetryModule, DeviceStatusModule],
  providers: [MqttService],
  exports: [MqttService],
})
export class MqttModule {}
