import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { describe, expect, it, vi } from 'vitest';
import { HousesService } from './houses.service.js';
import { House } from './schemas/house.schema.js';
import { Zone } from './schemas/zone.schema.js';

describe('HousesService', () => {
  it('filters houses by ownerId in findByOwner', async () => {
    const execMock = vi.fn().mockResolvedValue([{ houseId: 'house_01', ownerId: 'u1' }]);
    const leanMock = vi.fn().mockReturnValue({ exec: execMock });
    const sortMock = vi.fn().mockReturnValue({ lean: leanMock });
    const findMock = vi.fn().mockReturnValue({ sort: sortMock });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        HousesService,
        { provide: getModelToken(House.name), useValue: { find: findMock } },
        { provide: getModelToken(Zone.name), useValue: {} },
      ],
    }).compile();

    const service = module.get<HousesService>(HousesService);
    const houses = await service.findByOwner('u1');

    expect(findMock).toHaveBeenCalledWith({ ownerId: 'u1' });
    expect(houses).toHaveLength(1);
  });

  it('throws NotFoundException when house does not exist', async () => {
    const execMock = vi.fn().mockResolvedValue(null);
    const leanMock = vi.fn().mockReturnValue({ exec: execMock });
    const findOneMock = vi.fn().mockReturnValue({ lean: leanMock });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        HousesService,
        { provide: getModelToken(House.name), useValue: { findOne: findOneMock } },
        { provide: getModelToken(Zone.name), useValue: {} },
      ],
    }).compile();

    const service = module.get<HousesService>(HousesService);
    await expect(
      service.assertHouseOwner('missing_house', 'u1'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('throws ForbiddenException when user does not own the house', async () => {
    const execMock = vi
      .fn()
      .mockResolvedValue({ houseId: 'house_01', ownerId: 'owner_1' });
    const leanMock = vi.fn().mockReturnValue({ exec: execMock });
    const findOneMock = vi.fn().mockReturnValue({ lean: leanMock });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        HousesService,
        { provide: getModelToken(House.name), useValue: { findOne: findOneMock } },
        { provide: getModelToken(Zone.name), useValue: {} },
      ],
    }).compile();

    const service = module.get<HousesService>(HousesService);
    await expect(
      service.assertHouseOwner('house_01', 'other_user'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
