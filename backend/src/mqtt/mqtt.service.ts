import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import mqtt, { MqttClient } from 'mqtt';
import { DeviceStatusService } from '../devices/device-status.service.js';
import {
  DeviceStatePayloadDto,
  DeviceStatusPayloadDto,
} from '../devices/dto/device-mqtt.dto.js';
import {
  TelemetryEventPayload,
  TelemetryPayloadDto,
} from '../telemetry/dto/telemetry-payload.dto.js';
import {
  DeviceStateEventPayload,
  DeviceStatusEventPayload,
  TelemetryGateway,
} from '../telemetry/telemetry.gateway.js';
import { TelemetryService } from '../telemetry/telemetry.service.js';

const TELEMETRY_TOPIC_PATTERN = 'swiftlet/+/+/+/telemetry';
const STATE_TOPIC_PATTERN = 'swiftlet/+/+/+/state';
const STATUS_TOPIC_PATTERN = 'swiftlet/+/+/+/status';

export interface ControlMqttPayload {
  device: 'mist' | 'fan' | 'heater' | 'audio';
  state: 'ON' | 'OFF';
  mode: 'AUTO' | 'MANUAL';
  requestId: string;
}

export interface ConfigMqttPayload {
  tempMax: number;
  humMin: number;
  lightMax: number;
  co2Max: number;
  soundMin: number;
}

@Injectable()
export class MqttService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(MqttService.name);
  private client: MqttClient | null = null;

  constructor(
    private readonly configService: ConfigService,
    private readonly telemetryService: TelemetryService,
    private readonly telemetryGateway: TelemetryGateway,
    private readonly deviceStatusService: DeviceStatusService,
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
      this.subscribeTopic(TELEMETRY_TOPIC_PATTERN, 0);
      this.subscribeTopic(STATE_TOPIC_PATTERN, 1);
      this.subscribeTopic(STATUS_TOPIC_PATTERN, 1);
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

  async publishControl(
    houseId: string,
    zoneId: string,
    deviceId: string,
    payload: ControlMqttPayload,
  ): Promise<void> {
    const topic = `swiftlet/${houseId}/${zoneId}/${deviceId}/control`;
    await this.publishJson(topic, payload, 1, false);
  }

  async publishConfig(
    houseId: string,
    zoneId: string,
    deviceId: string,
    payload: ConfigMqttPayload,
  ): Promise<void> {
    const topic = `swiftlet/${houseId}/${zoneId}/${deviceId}/config`;
    await this.publishJson(topic, payload, 1, true);
  }

  /**
   * Routes incoming `swiftlet/{houseId}/{zoneId}/{deviceId}/{channel}` messages,
   * validates payloads, persists to MongoDB, and broadcasts WebSocket events.
   */
  async handleMessage(topic: string, message: Buffer): Promise<void> {
    const parts = topic.split('/');
    if (parts.length !== 5 || parts[0] !== 'swiftlet') {
      return;
    }

    const [, houseId, zoneId, deviceId, channel] = parts;
    if (
      channel !== 'telemetry' &&
      channel !== 'state' &&
      channel !== 'status'
    ) {
      return;
    }

    let rawJson: unknown;
    try {
      rawJson = JSON.parse(message.toString('utf-8'));
    } catch (error) {
      this.logger.error(
        `Invalid JSON received on topic ${topic}: ${(error as Error).message}`,
      );
      return;
    }

    if (channel === 'telemetry') {
      await this.handleTelemetry(topic, houseId, zoneId, deviceId, rawJson);
      return;
    }

    if (channel === 'state') {
      await this.handleDeviceState(topic, houseId, zoneId, deviceId, rawJson);
      return;
    }

    await this.handleDeviceStatus(topic, houseId, zoneId, deviceId, rawJson);
  }

  private subscribeTopic(topic: string, qos: 0 | 1): void {
    this.client?.subscribe(topic, { qos }, (err) => {
      if (err) {
        this.logger.error(`Failed to subscribe to ${topic}: ${err.message}`);
        return;
      }
      this.logger.log(`Subscribed to topic: ${topic} (QoS ${qos})`);
    });
  }

  private async publishJson(
    topic: string,
    payload: unknown,
    qos: 0 | 1,
    retain: boolean,
  ): Promise<void> {
    if (!this.client || !this.client.connected) {
      throw new ServiceUnavailableException(
        'MQTT broker is not connected; cannot publish command',
      );
    }

    await new Promise<void>((resolve, reject) => {
      this.client?.publish(
        topic,
        JSON.stringify(payload),
        { qos, retain },
        (err) => {
          if (err) {
            reject(err);
            return;
          }
          resolve();
        },
      );
    });
  }

  private async handleTelemetry(
    topic: string,
    houseId: string,
    zoneId: string,
    deviceId: string,
    rawJson: unknown,
  ): Promise<void> {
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

  private async handleDeviceState(
    topic: string,
    houseId: string,
    zoneId: string,
    deviceId: string,
    rawJson: unknown,
  ): Promise<void> {
    const dto = plainToInstance(DeviceStatePayloadDto, rawJson);
    const errors = validateSync(dto, { whitelist: true });
    if (errors.length > 0) {
      this.logger.warn(
        `Rejected invalid state payload on ${topic}: ${JSON.stringify(errors)}`,
      );
      return;
    }

    const payload: DeviceStateEventPayload = {
      houseId,
      zoneId,
      deviceId,
      mist: { state: dto.mist.state, mode: dto.mist.mode },
      fan: { state: dto.fan.state, mode: dto.fan.mode },
      heater: { state: dto.heater.state, mode: dto.heater.mode },
      audio: { state: dto.audio.state, mode: dto.audio.mode },
      ts: dto.ts,
    };

    try {
      await this.deviceStatusService.upsertDeviceState(payload);
      this.telemetryGateway.emitDeviceState(payload);
    } catch (error) {
      this.logger.error(
        `Failed to process device state for ${topic}: ${(error as Error).message}`,
      );
    }
  }

  private async handleDeviceStatus(
    topic: string,
    houseId: string,
    zoneId: string,
    deviceId: string,
    rawJson: unknown,
  ): Promise<void> {
    const dto = plainToInstance(DeviceStatusPayloadDto, rawJson);
    const errors = validateSync(dto, { whitelist: true });
    if (errors.length > 0) {
      this.logger.warn(
        `Rejected invalid status payload on ${topic}: ${JSON.stringify(errors)}`,
      );
      return;
    }

    const payload: DeviceStatusEventPayload = {
      houseId,
      zoneId,
      deviceId,
      online: dto.online,
      ts: dto.ts ?? Math.floor(Date.now() / 1000),
    };

    try {
      await this.deviceStatusService.upsertDeviceStatus(payload);
      this.telemetryGateway.emitDeviceStatus(payload);
    } catch (error) {
      this.logger.error(
        `Failed to process device status for ${topic}: ${(error as Error).message}`,
      );
    }
  }
}
