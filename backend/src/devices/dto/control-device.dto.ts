import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';

export type ControllableDevice = 'mist' | 'fan' | 'heater' | 'audio';
export type RelayState = 'ON' | 'OFF';
export type ControlMode = 'AUTO' | 'MANUAL';

export class ControlDeviceDto {
  @ApiProperty({
    enum: ['mist', 'fan', 'heater', 'audio'],
    example: 'mist',
  })
  @IsIn(['mist', 'fan', 'heater', 'audio'])
  device: ControllableDevice;

  @ApiProperty({ enum: ['ON', 'OFF'], example: 'ON' })
  @IsIn(['ON', 'OFF'])
  state: RelayState;

  @ApiProperty({ enum: ['AUTO', 'MANUAL'], example: 'MANUAL' })
  @IsIn(['AUTO', 'MANUAL'])
  mode: ControlMode;
}
