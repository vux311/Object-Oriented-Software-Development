import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { AuthenticatedUser } from '../auth/interfaces/jwt-payload.interface.js';
import { CreateHouseDto } from './dto/create-house.dto.js';
import { CreateZoneDto } from './dto/create-zone.dto.js';
import { HousesService } from './houses.service.js';
import { House } from './schemas/house.schema.js';
import { Zone } from './schemas/zone.schema.js';

@ApiTags('Houses')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('houses')
export class HousesController {
  constructor(private readonly housesService: HousesService) {}

  @Get()
  @ApiOperation({ summary: 'List swiftlet houses owned by the current user' })
  @ApiOkResponse({ description: 'List of owned swiftlet houses' })
  async getHouses(@CurrentUser() user: AuthenticatedUser): Promise<House[]> {
    return this.housesService.findByOwner(user.id);
  }

  @Post()
  @ApiOperation({ summary: 'Create a new swiftlet house' })
  @ApiCreatedResponse({ description: 'Swiftlet house created' })
  async createHouse(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateHouseDto,
  ): Promise<House> {
    return this.housesService.createHouse(user.id, dto);
  }

  @Get(':houseId/zones')
  @ApiOperation({ summary: 'List zones and devices inside a swiftlet house' })
  @ApiParam({ name: 'houseId', example: 'house_01' })
  @ApiOkResponse({ description: 'List of zones and devices' })
  async getHouseZones(
    @CurrentUser() user: AuthenticatedUser,
    @Param('houseId') houseId: string,
  ): Promise<Zone[]> {
    return this.housesService.findZonesByHouse(houseId, user.id);
  }

  @Post(':houseId/zones')
  @ApiOperation({ summary: 'Add a new zone and devices to a swiftlet house' })
  @ApiParam({ name: 'houseId', example: 'house_01' })
  @ApiCreatedResponse({ description: 'Zone created' })
  async createHouseZone(
    @CurrentUser() user: AuthenticatedUser,
    @Param('houseId') houseId: string,
    @Body() dto: CreateZoneDto,
  ): Promise<Zone> {
    return this.housesService.createZone(houseId, user.id, dto);
  }
}
