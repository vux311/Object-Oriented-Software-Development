import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import type { DeviceType } from '../schemas/zone.schema.js';

export class CreateZoneDeviceDto {
  @ApiProperty({ example: 'node_r4_01' })
  @IsString()
  @IsNotEmpty()
  deviceId: string;

  @ApiProperty({ example: 'Controller Node Floor 1' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ enum: ['controller', 'camera', 'sensor'], example: 'controller' })
  @IsIn(['controller', 'camera', 'sensor'])
  type: DeviceType;
}

export class CreateZoneDto {
  @ApiProperty({ example: 'Floor 1' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiPropertyOptional({
    example: 'zone_floor1',
    description: 'Optional custom zone identifier; auto-generated if omitted',
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  zoneId?: string;

  @ApiPropertyOptional({ type: [CreateZoneDeviceDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateZoneDeviceDto)
  devices?: CreateZoneDeviceDto[];
}
