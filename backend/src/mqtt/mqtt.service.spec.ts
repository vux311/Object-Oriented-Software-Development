import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { describe, expect, it, vi } from 'vitest';
import { DeviceStatusService } from '../devices/device-status.service.js';
import { TelemetryGateway } from '../telemetry/telemetry.gateway.js';
import { TelemetryService } from '../telemetry/telemetry.service.js';
import { MqttService } from './mqtt.service.js';

describe('MqttService', () => {
  const createService = async () => {
    const saveTelemetry = vi.fn().mockResolvedValue({});
    const emitTelemetryUpdate = vi.fn();
    const emitDeviceState = vi.fn();
    const emitDeviceStatus = vi.fn();
    const upsertDeviceState = vi.fn().mockResolvedValue(undefined);
    const upsertDeviceStatus = vi.fn().mockResolvedValue(undefined);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MqttService,
        {
          provide: ConfigService,
          useValue: { get: vi.fn((_k: string, def: string) => def) },
        },
        {
          provide: TelemetryService,
          useValue: { saveTelemetry },
        },
        {
          provide: TelemetryGateway,
          useValue: { emitTelemetryUpdate, emitDeviceState, emitDeviceStatus },
        },
        {
          provide: DeviceStatusService,
          useValue: { upsertDeviceState, upsertDeviceStatus },
        },
      ],
    }).compile();

    return {
      service: module.get<MqttService>(MqttService),
      saveTelemetry,
      emitTelemetryUpdate,
      emitDeviceState,
      emitDeviceStatus,
      upsertDeviceState,
      upsertDeviceStatus,
    };
  };

  it('saves telemetry and emits telemetry:update for valid MQTT message', async () => {
    const { service, saveTelemetry, emitTelemetryUpdate } = await createService();

    const topic = 'swiftlet/house_01/zone_floor1/node_r4_01/telemetry';
    const payload = Buffer.from(
      JSON.stringify({
        temp: 29.4,
        hum: 78.5,
        light: 1.2,
        co2: 450,
        soundDb: 68,
        ts: 1734180000,
      }),
    );

    await service.handleMessage(topic, payload);

    const expected = {
      houseId: 'house_01',
      zoneId: 'zone_floor1',
      deviceId: 'node_r4_01',
      temp: 29.4,
      hum: 78.5,
      light: 1.2,
      co2: 450,
      soundDb: 68,
      ts: 1734180000,
    };
    expect(saveTelemetry).toHaveBeenCalledWith(expected);
    expect(emitTelemetryUpdate).toHaveBeenCalledWith(expected);
  });

  it('rejects invalid telemetry payloads without saving', async () => {
    const { service, saveTelemetry, emitTelemetryUpdate } = await createService();

    const topic = 'swiftlet/house_01/zone_floor1/node_r4_01/telemetry';
    const invalidPayload = Buffer.from(
      JSON.stringify({ temp: 'bad', hum: 78.5 }),
    );

    await service.handleMessage(topic, invalidPayload);

    expect(saveTelemetry).not.toHaveBeenCalled();
    expect(emitTelemetryUpdate).not.toHaveBeenCalled();
  });

  it('saves device state and emits device:state for valid state topic', async () => {
    const { service, upsertDeviceState, emitDeviceState } = await createService();

    const topic = 'swiftlet/house_01/zone_floor1/node_r4_01/state';
    const payload = Buffer.from(
      JSON.stringify({
        mist: { state: 'ON', mode: 'AUTO' },
        fan: { state: 'OFF', mode: 'AUTO' },
        heater: { state: 'OFF', mode: 'MANUAL' },
        audio: { state: 'ON', mode: 'AUTO' },
        ts: 1734180000,
      }),
    );

    await service.handleMessage(topic, payload);

    const expected = {
      houseId: 'house_01',
      zoneId: 'zone_floor1',
      deviceId: 'node_r4_01',
      mist: { state: 'ON', mode: 'AUTO' },
      fan: { state: 'OFF', mode: 'AUTO' },
      heater: { state: 'OFF', mode: 'MANUAL' },
      audio: { state: 'ON', mode: 'AUTO' },
      ts: 1734180000,
    };
    expect(upsertDeviceState).toHaveBeenCalledWith(expected);
    expect(emitDeviceState).toHaveBeenCalledWith(expected);
  });

  it('handles LWT offline status without ts and emits device:status', async () => {
    const { service, upsertDeviceStatus, emitDeviceStatus } = await createService();

    const topic = 'swiftlet/house_01/zone_floor1/node_r4_01/status';
    const payload = Buffer.from(JSON.stringify({ online: false }));

    await service.handleMessage(topic, payload);

    expect(upsertDeviceStatus).toHaveBeenCalledWith(
      expect.objectContaining({
        houseId: 'house_01',
        zoneId: 'zone_floor1',
        deviceId: 'node_r4_01',
        online: false,
        ts: expect.any(Number),
      }),
    );
    expect(emitDeviceStatus).toHaveBeenCalledWith(
      expect.objectContaining({
        houseId: 'house_01',
        zoneId: 'zone_floor1',
        deviceId: 'node_r4_01',
        online: false,
      }),
    );
  });
});
