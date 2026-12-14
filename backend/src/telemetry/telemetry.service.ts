import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { GetTelemetryQueryDto } from './dto/get-telemetry-query.dto.js';
import { TelemetryEventPayload } from './dto/telemetry-payload.dto.js';
import { Telemetry, TelemetryDocument } from './schemas/telemetry.schema.js';

@Injectable()
export class TelemetryService {
  constructor(
    @InjectModel(Telemetry.name)
    private readonly telemetryModel: Model<TelemetryDocument>,
  ) {}

  async saveTelemetry(data: TelemetryEventPayload): Promise<Telemetry> {
    const created = new this.telemetryModel(data);
    return created.save();
  }

  async findByHouse(
    houseId: string,
    query: GetTelemetryQueryDto,
  ): Promise<Telemetry[]> {
    const filter: Record<string, unknown> = { houseId };

    if (query.zoneId) {
      filter.zoneId = query.zoneId;
    }

    if (query.from !== undefined || query.to !== undefined) {
      const tsFilter: { $gte?: number; $lte?: number } = {};
      if (query.from !== undefined) {
        tsFilter.$gte = query.from;
      }
      if (query.to !== undefined) {
        tsFilter.$lte = query.to;
      }
      filter.ts = tsFilter;
    }

    const limit = query.limit ?? 100;

    return this.telemetryModel
      .find(filter)
      .sort({ ts: -1 })
      .limit(limit)
      .lean()
      .exec();
  }
}
