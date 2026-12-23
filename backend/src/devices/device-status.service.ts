import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import type {
  DeviceStateEventPayload,
  DeviceStatusEventPayload,
} from '../telemetry/telemetry.gateway.js';
import {
  DeviceStatus,
  DeviceStatusDocument,
} from './schemas/device-status.schema.js';

@Injectable()
export class DeviceStatusService {
  constructor(
    @InjectModel(DeviceStatus.name)
    private readonly deviceStatusModel: Model<DeviceStatusDocument>,
  ) {}

  async upsertDeviceState(payload: DeviceStateEventPayload): Promise<void> {
    await this.deviceStatusModel
      .findOneAndUpdate(
        { deviceId: payload.deviceId },
        {
          $set: {
            houseId: payload.houseId,
            zoneId: payload.zoneId,
            lastSeenTs: payload.ts,
            channels: {
              mist: payload.mist,
              fan: payload.fan,
              heater: payload.heater,
              audio: payload.audio,
            },
          },
        },
        { upsert: true },
      )
      .exec();
  }

  async upsertDeviceStatus(payload: DeviceStatusEventPayload): Promise<void> {
    await this.deviceStatusModel
      .findOneAndUpdate(
        { deviceId: payload.deviceId },
        {
          $set: {
            houseId: payload.houseId,
            zoneId: payload.zoneId,
            online: payload.online,
            lastSeenTs: payload.ts,
          },
        },
        { upsert: true },
      )
      .exec();
  }
}
