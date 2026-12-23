import { Test, TestingModule } from '@nestjs/testing';
import { describe, expect, it, vi } from 'vitest';
import { HousesService } from '../houses/houses.service.js';
import { MqttService } from '../mqtt/mqtt.service.js';
import { DevicesService } from './devices.service.js';

describe('DevicesService', () => {
  it('verifies ownership and publishes control command over MQTT', async () => {
    const findZoneByDeviceId = vi.fn().mockResolvedValue({
      houseId: 'house_01',
      zoneId: 'zone_floor1',
    });
    const assertHouseOwner = vi.fn().mockResolvedValue({});
    const publishControl = vi.fn().mockResolvedValue(undefined);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DevicesService,
        {
          provide: HousesService,
          useValue: { findZoneByDeviceId, assertHouseOwner },
        },
        { provide: MqttService, useValue: { publishControl } },
      ],
    }).compile();

    const service = module.get<DevicesService>(DevicesService);
    const result = await service.controlDevice('node_r4_01', 'user_1', {
      device: 'mist',
      state: 'ON',
      mode: 'MANUAL',
    });

    expect(findZoneByDeviceId).toHaveBeenCalledWith('node_r4_01');
    expect(assertHouseOwner).toHaveBeenCalledWith('house_01', 'user_1');
    expect(publishControl).toHaveBeenCalledWith(
      'house_01',
      'zone_floor1',
      'node_r4_01',
      expect.objectContaining({
        device: 'mist',
        state: 'ON',
        mode: 'MANUAL',
        requestId: expect.stringMatching(/^req_/),
      }),
    );
    expect(result.requestId).toMatch(/^req_/);
  });

  it('updates zone thresholds and syncs config only to controller devices', async () => {
    const zone = {
      houseId: 'house_01',
      zoneId: 'zone_floor1',
      devices: [
        { deviceId: 'node_r4_01', name: 'R4', type: 'controller' },
        { deviceId: 'cam_01', name: 'Cam', type: 'camera' },
      ],
    };
    const findZoneByZoneId = vi.fn().mockResolvedValue(zone);
    const assertHouseOwner = vi.fn().mockResolvedValue({});
    const updateZoneThresholds = vi.fn().mockResolvedValue(zone);
    const publishConfig = vi.fn().mockResolvedValue(undefined);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DevicesService,
        {
          provide: HousesService,
          useValue: {
            findZoneByZoneId,
            assertHouseOwner,
            updateZoneThresholds,
          },
        },
        { provide: MqttService, useValue: { publishConfig } },
      ],
    }).compile();

    const service = module.get<DevicesService>(DevicesService);
    const thresholds = {
      tempMax: 31,
      humMin: 75,
      lightMax: 5,
      co2Max: 1000,
      soundMin: 40,
    };

    await service.updateZoneThresholds('zone_floor1', 'user_1', thresholds);

    expect(updateZoneThresholds).toHaveBeenCalledWith('zone_floor1', thresholds);
    expect(publishConfig).toHaveBeenCalledTimes(1);
    expect(publishConfig).toHaveBeenCalledWith(
      'house_01',
      'zone_floor1',
      'node_r4_01',
      thresholds,
    );
  });
});
