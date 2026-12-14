"""
Mock Edge Simulator for SwiftletCare.
Simulates IoT telemetry (every 2s) and AI vision counts (every 30s) over MQTT
matching docs/contracts.md so Backend, Web, and Mobile teams can test immediately.
"""

import json
import os
import random
import time
import paho.mqtt.client as mqtt

MQTT_HOST = os.getenv("MQTT_HOST", "localhost")
MQTT_PORT = int(os.getenv("MQTT_PORT", "1883"))

HOUSE_ID = "house_01"
ZONE_ID = "zone_floor1"
IOT_DEVICE_ID = "node_r4_01"
CAM_DEVICE_ID = "cam_01"


def main() -> None:
    client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2, client_id="swiftlet_mock_edge")
    client.will_set(
        f"swiftlet/{HOUSE_ID}/{ZONE_ID}/{IOT_DEVICE_ID}/status",
        json.dumps({"online": False}),
        qos=1,
        retain=True,
    )

    print(f"Connecting to MQTT Broker at {MQTT_HOST}:{MQTT_PORT}...")
    client.connect(MQTT_HOST, MQTT_PORT, keepalive=60)
    client.loop_start()

    # Publish initial online status and relay state
    now = int(time.time())
    client.publish(
        f"swiftlet/{HOUSE_ID}/{ZONE_ID}/{IOT_DEVICE_ID}/status",
        json.dumps({"online": True, "ts": now}),
        qos=1,
        retain=True,
    )
    client.publish(
        f"swiftlet/{HOUSE_ID}/{ZONE_ID}/{IOT_DEVICE_ID}/state",
        json.dumps(
            {
                "mist": {"state": "ON", "mode": "AUTO"},
                "fan": {"state": "OFF", "mode": "AUTO"},
                "heater": {"state": "OFF", "mode": "MANUAL"},
                "audio": {"state": "ON", "mode": "AUTO"},
                "ts": now,
            }
        ),
        qos=1,
        retain=True,
    )

    total_in = 120
    total_out = 95
    last_vision_ts = 0

    try:
        while True:
            now = int(time.time())

            # 1. IoT Telemetry every 2 seconds
            telemetry = {
                "temp": round(random.uniform(27.5, 31.8), 1),
                "hum": round(random.uniform(73.0, 84.0), 1),
                "light": round(random.uniform(0.5, 3.0), 2),
                "co2": random.randint(400, 750),
                "soundDb": random.randint(55, 75),
                "ts": now,
            }
            telemetry_topic = f"swiftlet/{HOUSE_ID}/{ZONE_ID}/{IOT_DEVICE_ID}/telemetry"
            client.publish(telemetry_topic, json.dumps(telemetry), qos=0)
            print(f"[TELEMETRY] {telemetry}")

            # 2. AI Vision Count every 30 seconds
            if now - last_vision_ts >= 30:
                in_count = random.randint(1, 10)
                out_count = random.randint(0, 5)
                total_in += in_count
                total_out += out_count
                vision_payload = {
                    "in": in_count,
                    "out": out_count,
                    "totalInToday": total_in,
                    "totalOutToday": total_out,
                    "ts": now,
                }
                vision_topic = f"swiftlet/{HOUSE_ID}/{ZONE_ID}/{CAM_DEVICE_ID}/vision/count"
                client.publish(vision_topic, json.dumps(vision_payload), qos=1)
                print(f"[VISION]    {vision_payload}")
                last_vision_ts = now

            time.sleep(2)
    except KeyboardInterrupt:
        print("\nStopping simulator...")
    finally:
        client.publish(
            f"swiftlet/{HOUSE_ID}/{ZONE_ID}/{IOT_DEVICE_ID}/status",
            json.dumps({"online": False}),
            qos=1,
            retain=True,
        )
        client.loop_stop()
        client.disconnect()


if __name__ == "__main__":
    main()
