import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import mqtt, { MqttClient } from 'mqtt';
import {
  TelemetryEventPayload,
  TelemetryPayloadDto,
} from '../telemetry/dto/telemetry-payload.dto.js';
import { TelemetryGateway } from '../telemetry/telemetry.gateway.js';
import { TelemetryService } from '../telemetry/telemetry.service.js';

const TELEMETRY_TOPIC_PATTERN = 'swiftlet/+/+/+/telemetry';

@Injectable()
export class MqttService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(MqttService.name);
  private client: MqttClient | null = null;

  constructor(
    private readonly configService: ConfigService,
    private readonly telemetryService: TelemetryService,
    private readonly telemetryGateway: TelemetryGateway,
  ) {}

  onModuleInit(): void {
    const host = this.configService.get<string>('MQTT_HOST', 'localhost');
    const port = this.configService.get<string>('MQTT_PORT', '1883');
    const brokerUrl = `mqtt://${host}:${port}`;

    this.logger.log(`Connecting to MQTT broker at ${brokerUrl}...`);

    this.client = mqtt.connect(brokerUrl, {
      clientId: `swiftletcare-backend-${Date.now()}`,
      reconnectPeriod: 5000,
    });

    this.client.on('connect', () => {
      this.logger.log(`Connected to MQTT broker at ${brokerUrl}`);
      this.client?.subscribe(TELEMETRY_TOPIC_PATTERN, { qos: 0 }, (err) => {
        if (err) {
          this.logger.error(
            `Failed to subscribe to ${TELEMETRY_TOPIC_PATTERN}: ${err.message}`,
          );
          return;
        }
        this.logger.log(`Subscribed to topic: ${TELEMETRY_TOPIC_PATTERN}`);
      });
    });

    this.client.on('error', (err) => {
      this.logger.error(`MQTT connection error: ${err.message}`);
    });

    this.client.on('message', (topic: string, message: Buffer) => {
      void this.handleMessage(topic, message);
    });
  }

  onModuleDestroy(): void {
    if (this.client) {
      this.client.end(true);
      this.client = null;
      this.logger.log('Disconnected from MQTT broker');
    }
  }

  /**
   * Parses `swiftlet/{houseId}/{zoneId}/{deviceId}/telemetry`, validates payload,
   * persists to MongoDB, and broadcasts `telemetry:update` over WebSocket.
   */
  async handleMessage(topic: string, message: Buffer): Promise<void> {
    const parts = topic.split('/');
    if (
      parts.length !== 5 ||
      parts[0] !== 'swiftlet' ||
      parts[4] !== 'telemetry'
    ) {
      return;
    }

    const [, houseId, zoneId, deviceId] = parts;

    let rawJson: unknown;
    try {
      rawJson = JSON.parse(message.toString('utf-8'));
    } catch (error) {
      this.logger.error(
        `Invalid JSON received on topic ${topic}: ${(error as Error).message}`,
      );
      return;
    }

    const dto = plainToInstance(TelemetryPayloadDto, rawJson);
    const errors = validateSync(dto, { whitelist: true });
    if (errors.length > 0) {
      this.logger.warn(
        `Rejected invalid telemetry payload on ${topic}: ${JSON.stringify(errors)}`,
      );
      return;
    }

    const payload: TelemetryEventPayload = {
      houseId,
      zoneId,
      deviceId,
      temp: dto.temp,
      hum: dto.hum,
      light: dto.light,
      co2: dto.co2,
      soundDb: dto.soundDb,
      ts: dto.ts,
    };

    try {
      await this.telemetryService.saveTelemetry(payload);
      this.telemetryGateway.emitTelemetryUpdate(payload);
    } catch (error) {
      this.logger.error(
        `Failed to process telemetry for ${topic}: ${(error as Error).message}`,
      );
    }
  }
}
