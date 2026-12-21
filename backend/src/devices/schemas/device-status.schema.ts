import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import type { ControlMode, RelayState } from '../dto/control-device.dto.js';

export type DeviceStatusDocument = HydratedDocument<DeviceStatus>;

@Schema({ _id: false })
export class ChannelState {
  @Prop({ type: String, required: true, enum: ['ON', 'OFF'], default: 'OFF' })
  state: RelayState;

  @Prop({
    type: String,
    required: true,
    enum: ['AUTO', 'MANUAL'],
    default: 'AUTO',
  })
  mode: ControlMode;
}

export const ChannelStateSchema = SchemaFactory.createForClass(ChannelState);

@Schema({ _id: false })
export class DeviceChannels {
  @Prop({ type: ChannelStateSchema, default: () => ({}) })
  mist: ChannelState;

  @Prop({ type: ChannelStateSchema, default: () => ({}) })
  fan: ChannelState;

  @Prop({ type: ChannelStateSchema, default: () => ({}) })
  heater: ChannelState;

  @Prop({ type: ChannelStateSchema, default: () => ({}) })
  audio: ChannelState;
}

export const DeviceChannelsSchema =
  SchemaFactory.createForClass(DeviceChannels);

@Schema({ collection: 'device_statuses', timestamps: true })
export class DeviceStatus {
  @Prop({ required: true, index: true, trim: true })
  houseId: string;

  @Prop({ required: true, index: true, trim: true })
  zoneId: string;

  @Prop({ required: true, unique: true, trim: true })
  deviceId: string;

  @Prop({ default: false })
  online: boolean;

  @Prop({ default: 0 })
  lastSeenTs: number;

  @Prop({ type: DeviceChannelsSchema, default: () => ({}) })
  channels: DeviceChannels;
}

export const DeviceStatusSchema = SchemaFactory.createForClass(DeviceStatus);
