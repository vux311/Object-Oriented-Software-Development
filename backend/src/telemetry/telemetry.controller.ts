import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { GetTelemetryQueryDto } from './dto/get-telemetry-query.dto.js';
import { Telemetry } from './schemas/telemetry.schema.js';
import { TelemetryService } from './telemetry.service.js';

@ApiTags('Telemetry')
@Controller('houses/:houseId/telemetry')
export class TelemetryController {
  constructor(private readonly telemetryService: TelemetryService) {}

  @Get()
  @ApiOperation({
    summary: 'Get telemetry history for a swiftlet house',
    description:
      'Returns historical sensor telemetry (temp, hum, light, co2, soundDb) filtered by optional zoneId and Unix timestamp range.',
  })
  @ApiParam({
    name: 'houseId',
    description: 'Swiftlet house identifier',
    example: 'house_01',
  })
  @ApiOkResponse({
    description: 'List of telemetry records sorted by newest timestamp first',
  })
  async getHouseTelemetry(
    @Param('houseId') houseId: string,
    @Query() query: GetTelemetryQueryDto,
  ): Promise<Telemetry[]> {
    return this.telemetryService.findByHouse(houseId, query);
  }
}
