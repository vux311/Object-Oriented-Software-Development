import { Module } from '@nestjs/common';
import { HousesModule } from '../houses/houses.module.js';
import { MqttModule } from '../mqtt/mqtt.module.js';
import { DeviceStatusModule } from './device-status.module.js';
import { DevicesController } from './devices.controller.js';
import { DevicesService } from './devices.service.js';

@Module({
  imports: [HousesModule, MqttModule, DeviceStatusModule],
  controllers: [DevicesController],
  providers: [DevicesService],
  exports: [DevicesService],
})
export class DevicesModule {}
