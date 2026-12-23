import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { DeviceStatusService } from './device-status.service.js';
import {
  DeviceStatus,
  DeviceStatusSchema,
} from './schemas/device-status.schema.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: DeviceStatus.name, schema: DeviceStatusSchema },
    ]),
  ],
  providers: [DeviceStatusService],
  exports: [DeviceStatusService],
})
export class DeviceStatusModule {}
