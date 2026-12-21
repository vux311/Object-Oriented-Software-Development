import { ApiProperty } from '@nestjs/swagger';
import { IsNumber } from 'class-validator';

export class UpdateThresholdsDto {
  @ApiProperty({ example: 31.0 })
  @IsNumber()
  tempMax: number;

  @ApiProperty({ example: 75.0 })
  @IsNumber()
  humMin: number;

  @ApiProperty({ example: 5.0 })
  @IsNumber()
  lightMax: number;

  @ApiProperty({ example: 1000 })
  @IsNumber()
  co2Max: number;

  @ApiProperty({ example: 40 })
  @IsNumber()
  soundMin: number;
}
