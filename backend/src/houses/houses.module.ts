import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { HousesController } from './houses.controller.js';
import { HousesService } from './houses.service.js';
import { House, HouseSchema } from './schemas/house.schema.js';
import { Zone, ZoneSchema } from './schemas/zone.schema.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: House.name, schema: HouseSchema },
      { name: Zone.name, schema: ZoneSchema },
    ]),
  ],
  controllers: [HousesController],
  providers: [HousesService],
  exports: [HousesService],
})
export class HousesModule {}
