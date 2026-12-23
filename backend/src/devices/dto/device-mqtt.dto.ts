import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsNumber,
  IsOptional,
  ValidateNested,
} from 'class-validator';
import type { ControlMode, RelayState } from './control-device.dto.js';

export class DeviceChannelStateDto {
  @IsIn(['ON', 'OFF'])
  state: RelayState;

  @IsIn(['AUTO', 'MANUAL'])
  mode: ControlMode;
}

export class DeviceStatePayloadDto {
  @ValidateNested()
  @Type(() => DeviceChannelStateDto)
  mist: DeviceChannelStateDto;

  @ValidateNested()
  @Type(() => DeviceChannelStateDto)
  fan: DeviceChannelStateDto;

  @ValidateNested()
  @Type(() => DeviceChannelStateDto)
  heater: DeviceChannelStateDto;

  @ValidateNested()
  @Type(() => DeviceChannelStateDto)
  audio: DeviceChannelStateDto;

  @IsNumber()
  ts: number;
}

export class DeviceStatusPayloadDto {
  @IsBoolean()
  online: boolean;

  @IsOptional()
  @IsNumber()
  ts?: number;
}
