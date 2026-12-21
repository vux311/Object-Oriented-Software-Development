import { Body, Controller, Param, Post, Put, UseGuards } from '@nestjs/common';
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
import type { Zone } from '../houses/schemas/zone.schema.js';
import {
  DevicesService,
  type ControlCommandResult,
} from './devices.service.js';
import { ControlDeviceDto } from './dto/control-device.dto.js';
import { UpdateThresholdsDto } from './dto/update-thresholds.dto.js';

@ApiTags('Devices & Control')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller()
export class DevicesController {
  constructor(private readonly devicesService: DevicesService) {}

  @Post('devices/:deviceId/control')
  @ApiOperation({
    summary: 'Send relay control command to a device over MQTT',
  })
  @ApiParam({ name: 'deviceId', example: 'node_r4_01' })
  @ApiOkResponse({ description: 'Control command published to MQTT broker' })
  async controlDevice(
    @CurrentUser() user: AuthenticatedUser,
    @Param('deviceId') deviceId: string,
    @Body() dto: ControlDeviceDto,
  ): Promise<ControlCommandResult> {
    return this.devicesService.controlDevice(deviceId, user.id, dto);
  }

  @Put('zones/:zoneId/thresholds')
  @ApiOperation({
    summary: 'Update zone auto-control thresholds and sync config over MQTT',
  })
  @ApiParam({ name: 'zoneId', example: 'zone_floor1' })
  @ApiOkResponse({ description: 'Thresholds updated and synced to devices' })
  async updateZoneThresholds(
    @CurrentUser() user: AuthenticatedUser,
    @Param('zoneId') zoneId: string,
    @Body() dto: UpdateThresholdsDto,
  ): Promise<Zone> {
    return this.devicesService.updateZoneThresholds(zoneId, user.id, dto);
  }
}
