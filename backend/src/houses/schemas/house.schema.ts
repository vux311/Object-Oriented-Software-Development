import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type HouseDocument = HydratedDocument<House>;

@Schema({ collection: 'houses', timestamps: true })
export class House {
  @Prop({ required: true, unique: true, trim: true })
  houseId: string;

  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ required: true, trim: true })
  location: string;

  @Prop({ required: true, index: true })
  ownerId: string;
}

export const HouseSchema = SchemaFactory.createForClass(House);
