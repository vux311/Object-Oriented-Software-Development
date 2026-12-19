import { IsInt, IsNumber, Min } from 'class-validator';

export class TelemetryPayloadDto {
  @IsNumber({ allowNaN: false, allowInfinity: false })
  temp: number;

  @IsNumber({ allowNaN: false, allowInfinity: false })
  hum: number;

  @IsNumber({ allowNaN: false, allowInfinity: false })
  light: number;

  @IsNumber({ allowNaN: false, allowInfinity: false })
  co2: number;

  @IsNumber({ allowNaN: false, allowInfinity: false })
  soundDb: number;

  @IsInt()
  @Min(0)
  ts: number;
}

export interface TelemetryEventPayload {
  houseId: string;
  zoneId: string;
  deviceId: string;
  temp: number;
  hum: number;
  light: number;
  co2: number;
  soundDb: number;
  ts: number;
}
