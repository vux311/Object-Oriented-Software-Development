import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { AuthenticatedUser } from '../auth/interfaces/jwt-payload.interface.js';
import { HousesService } from '../houses/houses.service.js';
import { GetTelemetryQueryDto } from './dto/get-telemetry-query.dto.js';
import { Telemetry } from './schemas/telemetry.schema.js';
import { TelemetryService } from './telemetry.service.js';

@ApiTags('Telemetry')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('houses/:houseId/telemetry')
export class TelemetryController {
  constructor(
    private readonly telemetryService: TelemetryService,
    private readonly housesService: HousesService,
  ) {}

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
    @CurrentUser() user: AuthenticatedUser,
    @Param('houseId') houseId: string,
    @Query() query: GetTelemetryQueryDto,
  ): Promise<Telemetry[]> {
    await this.housesService.assertHouseOwner(houseId, user.id);
    return this.telemetryService.findByHouse(houseId, query);
  }
}
