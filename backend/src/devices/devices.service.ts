import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { HousesService } from '../houses/houses.service.js';
import type { Zone } from '../houses/schemas/zone.schema.js';
import { MqttService } from '../mqtt/mqtt.service.js';
import { ControlDeviceDto } from './dto/control-device.dto.js';
import { UpdateThresholdsDto } from './dto/update-thresholds.dto.js';

export interface ControlCommandResult {
  requestId: string;
  houseId: string;
  zoneId: string;
  deviceId: string;
  device: ControlDeviceDto['device'];
  state: ControlDeviceDto['state'];
  mode: ControlDeviceDto['mode'];
}

@Injectable()
export class DevicesService {
  constructor(
    private readonly housesService: HousesService,
    private readonly mqttService: MqttService,
  ) {}

  async controlDevice(
    deviceId: string,
    ownerId: string,
    dto: ControlDeviceDto,
  ): Promise<ControlCommandResult> {
    const zone = await this.housesService.findZoneByDeviceId(deviceId);
    await this.housesService.assertHouseOwner(zone.houseId, ownerId);

    const requestId = `req_${randomUUID().slice(0, 8)}`;
    await this.mqttService.publishControl(zone.houseId, zone.zoneId, deviceId, {
      device: dto.device,
      state: dto.state,
      mode: dto.mode,
      requestId,
    });

    return {
      requestId,
      houseId: zone.houseId,
      zoneId: zone.zoneId,
      deviceId,
      device: dto.device,
      state: dto.state,
      mode: dto.mode,
    };
  }

  async updateZoneThresholds(
    zoneId: string,
    ownerId: string,
    dto: UpdateThresholdsDto,
  ): Promise<Zone> {
    const zone = await this.housesService.findZoneByZoneId(zoneId);
    await this.housesService.assertHouseOwner(zone.houseId, ownerId);

    const thresholds = {
      tempMax: dto.tempMax,
      humMin: dto.humMin,
      lightMax: dto.lightMax,
      co2Max: dto.co2Max,
      soundMin: dto.soundMin,
    };

    const updatedZone = await this.housesService.updateZoneThresholds(
      zoneId,
      thresholds,
    );

    const controllerDevices = updatedZone.devices.filter(
      (d) => d.type === 'controller',
    );
    await Promise.all(
      controllerDevices.map((d) =>
        this.mqttService.publishConfig(
          updatedZone.houseId,
          updatedZone.zoneId,
          d.deviceId,
          thresholds,
        ),
      ),
    );

    return updatedZone;
  }
}
