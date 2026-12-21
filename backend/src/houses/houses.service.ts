import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { randomUUID } from 'node:crypto';
import { Model } from 'mongoose';
import { CreateHouseDto } from './dto/create-house.dto.js';
import { CreateZoneDto } from './dto/create-zone.dto.js';
import { House, HouseDocument } from './schemas/house.schema.js';
import {
  Zone,
  ZoneDocument,
  ZoneThresholds,
} from './schemas/zone.schema.js';

@Injectable()
export class HousesService {
  constructor(
    @InjectModel(House.name)
    private readonly houseModel: Model<HouseDocument>,
    @InjectModel(Zone.name)
    private readonly zoneModel: Model<ZoneDocument>,
  ) {}

  async findByOwner(ownerId: string): Promise<House[]> {
    return this.houseModel
      .find({ ownerId })
      .sort({ createdAt: -1 })
      .lean()
      .exec();
  }

  async createHouse(ownerId: string, dto: CreateHouseDto): Promise<House> {
    const houseId =
      dto.houseId?.trim() || `house_${randomUUID().slice(0, 8)}`;

    const existing = await this.houseModel.findOne({ houseId }).lean().exec();
    if (existing) {
      throw new ConflictException(`House '${houseId}' already exists`);
    }

    return new this.houseModel({
      houseId,
      name: dto.name.trim(),
      location: dto.location.trim(),
      ownerId,
    }).save();
  }

  async assertHouseOwner(houseId: string, ownerId: string): Promise<House> {
    const house = await this.houseModel.findOne({ houseId }).lean().exec();
    if (!house) {
      throw new NotFoundException(`House '${houseId}' not found`);
    }
    if (house.ownerId !== ownerId) {
      throw new ForbiddenException('You do not have access to this house');
    }
    return house;
  }

  async findZonesByHouse(houseId: string, ownerId: string): Promise<Zone[]> {
    await this.assertHouseOwner(houseId, ownerId);
    return this.zoneModel
      .find({ houseId })
      .sort({ createdAt: 1 })
      .lean()
      .exec();
  }

  async createZone(
    houseId: string,
    ownerId: string,
    dto: CreateZoneDto,
  ): Promise<Zone> {
    await this.assertHouseOwner(houseId, ownerId);

    const zoneId = dto.zoneId?.trim() || `zone_${randomUUID().slice(0, 8)}`;
    const existing = await this.zoneModel.findOne({ zoneId }).lean().exec();
    if (existing) {
      throw new ConflictException(`Zone '${zoneId}' already exists`);
    }

    return new this.zoneModel({
      houseId,
      zoneId,
      name: dto.name.trim(),
      devices: dto.devices ?? [],
    }).save();
  }

  async findZoneByZoneId(zoneId: string): Promise<Zone> {
    const zone = await this.zoneModel.findOne({ zoneId }).lean().exec();
    if (!zone) {
      throw new NotFoundException(`Zone '${zoneId}' not found`);
    }
    return zone;
  }

  async findZoneByDeviceId(deviceId: string): Promise<Zone> {
    const zone = await this.zoneModel
      .findOne({ 'devices.deviceId': deviceId })
      .lean()
      .exec();
    if (!zone) {
      throw new NotFoundException(
        `Device '${deviceId}' is not registered in any zone`,
      );
    }
    return zone;
  }

  async updateZoneThresholds(
    zoneId: string,
    thresholds: ZoneThresholds,
  ): Promise<Zone> {
    const updated = await this.zoneModel
      .findOneAndUpdate(
        { zoneId },
        { $set: { thresholds } },
        { returnDocument: 'after' },
      )
      .lean()
      .exec();
    if (!updated) {
      throw new NotFoundException(`Zone '${zoneId}' not found`);
    }
    return updated;
  }
}
