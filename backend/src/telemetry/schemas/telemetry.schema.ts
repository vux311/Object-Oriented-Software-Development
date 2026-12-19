import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type TelemetryDocument = HydratedDocument<Telemetry>;

@Schema({ collection: 'telemetries', timestamps: true })
export class Telemetry {
  @Prop({ required: true, index: true })
  houseId: string;

  @Prop({ required: true, index: true })
  zoneId: string;

  @Prop({ required: true, index: true })
  deviceId: string;

  @Prop({ required: true })
  temp: number;

  @Prop({ required: true })
  hum: number;

  @Prop({ required: true })
  light: number;

  @Prop({ required: true })
  co2: number;

  @Prop({ required: true })
  soundDb: number;

  @Prop({ required: true, index: true })
  ts: number;
}

export const TelemetrySchema = SchemaFactory.createForClass(Telemetry);
TelemetrySchema.index({ houseId: 1, zoneId: 1, ts: -1 });
