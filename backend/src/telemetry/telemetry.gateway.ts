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
}
