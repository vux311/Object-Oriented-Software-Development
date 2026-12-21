import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type ZoneDocument = HydratedDocument<Zone>;

export type DeviceType = 'controller' | 'camera' | 'sensor';

@Schema({ _id: false })
export class ZoneDevice {
  @Prop({ required: true, trim: true })
  deviceId: string;

  @Prop({ required: true, trim: true })
  name: string;

  @Prop({
    type: String,
    required: true,
    enum: ['controller', 'camera', 'sensor'],
  })
  type: DeviceType;
}

export const ZoneDeviceSchema = SchemaFactory.createForClass(ZoneDevice);

@Schema({ _id: false })
export class ZoneThresholds {
  @Prop({ default: 31.0 })
  tempMax: number;

  @Prop({ default: 75.0 })
  humMin: number;

  @Prop({ default: 5.0 })
  lightMax: number;

  @Prop({ default: 1000 })
  co2Max: number;

  @Prop({ default: 40 })
  soundMin: number;
}

export const ZoneThresholdsSchema =
  SchemaFactory.createForClass(ZoneThresholds);

@Schema({ collection: 'zones', timestamps: true })
export class Zone {
  @Prop({ required: true, index: true, trim: true })
  houseId: string;

  @Prop({ required: true, unique: true, trim: true })
  zoneId: string;

  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ type: [ZoneDeviceSchema], default: [] })
  devices: ZoneDevice[];

  @Prop({ type: ZoneThresholdsSchema, default: () => ({}) })
  thresholds: ZoneThresholds;
}

export const ZoneSchema = SchemaFactory.createForClass(Zone);
ZoneSchema.index({ houseId: 1, zoneId: 1 });
