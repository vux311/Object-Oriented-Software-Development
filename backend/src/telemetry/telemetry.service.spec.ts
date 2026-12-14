import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { describe, expect, it, vi } from 'vitest';
import { Telemetry } from './schemas/telemetry.schema.js';
import { TelemetryService } from './telemetry.service.js';

describe('TelemetryService', () => {
  it('filters by houseId, zoneId, and timestamp range in findByHouse', async () => {
    const execMock = vi.fn().mockResolvedValue([{ houseId: 'house_01', temp: 29.4 }]);
    const leanMock = vi.fn().mockReturnValue({ exec: execMock });
    const limitMock = vi.fn().mockReturnValue({ lean: leanMock });
    const sortMock = vi.fn().mockReturnValue({ limit: limitMock });
    const findMock = vi.fn().mockReturnValue({ sort: sortMock });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TelemetryService,
        {
          provide: getModelToken(Telemetry.name),
          useValue: {
            find: findMock,
          },
        },
      ],
    }).compile();

    const service = module.get<TelemetryService>(TelemetryService);
    const result = await service.findByHouse('house_01', {
      zoneId: 'zone_floor1',
      from: 1734180000,
      to: 1734183600,
      limit: 50,
    });

    expect(findMock).toHaveBeenCalledWith({
      houseId: 'house_01',
      zoneId: 'zone_floor1',
      ts: { $gte: 1734180000, $lte: 1734183600 },
    });
    expect(sortMock).toHaveBeenCalledWith({ ts: -1 });
    expect(limitMock).toHaveBeenCalledWith(50);
    expect(result).toHaveLength(1);
  });
});
