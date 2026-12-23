import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateHouseDto {
  @ApiProperty({ example: 'Nha Yen Binh Phuoc 01' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: 'Dong Xoai, Binh Phuoc' })
  @IsString()
  @IsNotEmpty()
  location: string;

  @ApiPropertyOptional({
    example: 'house_01',
    description: 'Optional custom house identifier; auto-generated if omitted',
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  houseId?: string;
}
