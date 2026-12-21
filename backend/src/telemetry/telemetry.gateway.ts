import { Logger } from '@nestjs/common';
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { TelemetryEventPayload } from './dto/telemetry-payload.dto.js';

export interface DeviceChannelStatePayload {
  state: 'ON' | 'OFF';
  mode: 'AUTO' | 'MANUAL';
}

export interface DeviceStateEventPayload {
  houseId: string;
  zoneId: string;
  deviceId: string;
  mist: DeviceChannelStatePayload;
  fan: DeviceChannelStatePayload;
  heater: DeviceChannelStatePayload;
  audio: DeviceChannelStatePayload;
  ts: number;
}

export interface DeviceStatusEventPayload {
  houseId: string;
  zoneId: string;
  deviceId: string;
  online: boolean;
  ts: number;
}

@WebSocketGateway({
  cors: {
    origin: '*',
  },
})
export class TelemetryGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  private readonly logger = new Logger(TelemetryGateway.name);

  @WebSocketServer()
  server: Server;

  handleConnection(client: Socket): void {
    const houseId = client.handshake.query.houseId;
    if (typeof houseId === 'string' && houseId.trim().length > 0) {
      void client.join(`house:${houseId}`);
    }
    this.logger.log(`WebSocket client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket): void {
    this.logger.log(`WebSocket client disconnected: ${client.id}`);
  }

  @SubscribeMessage('joinHouse')
  handleJoinHouse(
    @ConnectedSocket() client: Socket,
    @MessageBody() houseId: string,
  ): void {
    if (typeof houseId === 'string' && houseId.trim().length > 0) {
      void client.join(`house:${houseId}`);
      this.logger.log(`Client ${client.id} joined room house:${houseId}`);
    }
  }

  /**
   * Emits real-time telemetry updates matching docs/contracts.md (`telemetry:update`).
   */
  emitTelemetryUpdate(payload: TelemetryEventPayload): void {
    if (!this.server) {
      return;
    }
    this.server.emit('telemetry:update', payload);
  }

  /**
   * Emits real-time device relay state updates matching docs/contracts.md (`device:state`).
   */
  emitDeviceState(payload: DeviceStateEventPayload): void {
    if (!this.server) {
      return;
    }
    this.server.to(`house:${payload.houseId}`).emit('device:state', payload);
  }

  /**
   * Emits real-time device online/offline status matching docs/contracts.md (`device:status`).
   */
  emitDeviceStatus(payload: DeviceStatusEventPayload): void {
    if (!this.server) {
      return;
    }
    this.server.to(`house:${payload.houseId}`).emit('device:status', payload);
  }
}
