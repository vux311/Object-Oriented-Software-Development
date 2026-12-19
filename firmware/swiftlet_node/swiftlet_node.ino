#include <WiFiS3.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include "secrets.h"

// ===== CẤU HÌNH TOPIC THEO docs/contracts.md =====
const char* TOPIC_TELEMETRY = "swiftlet/" HOUSE_ID "/" ZONE_ID "/" DEVICE_ID "/telemetry";
const char* TOPIC_STATE     = "swiftlet/" HOUSE_ID "/" ZONE_ID "/" DEVICE_ID "/state";
const char* TOPIC_CONTROL   = "swiftlet/" HOUSE_ID "/" ZONE_ID "/" DEVICE_ID "/control";
const char* TOPIC_STATUS    = "swiftlet/" HOUSE_ID "/" ZONE_ID "/" DEVICE_ID "/status";

WiFiClient wifiClient;
PubSubClient mqtt(wifiClient);

unsigned long lastTelemetryMs = 0;
unsigned long lastReconnectMs = 0;
const unsigned long TELEMETRY_INTERVAL_MS = 2000;
const unsigned long RECONNECT_INTERVAL_MS = 5000;

bool mistOn = false;

void publishState() {
  StaticJsonDocument<256> doc;
  doc["mist"]["state"]   = mistOn ? "ON" : "OFF";
  doc["mist"]["mode"]    = "MANUAL";
  doc["fan"]["state"]    = "OFF";
  doc["fan"]["mode"]     = "AUTO";
  doc["heater"]["state"] = "OFF";
  doc["heater"]["mode"]  = "AUTO";
  doc["audio"]["state"]  = "ON";
  doc["audio"]["mode"]   = "AUTO";
  doc["ts"]              = (unsigned long)(millis() / 1000);

  char buffer[256];
  serializeJson(doc, buffer);
  mqtt.publish(TOPIC_STATE, buffer, true);
}

void onMqttMessage(char* topic, byte* payload, unsigned int length) {
  StaticJsonDocument<256> doc;
  DeserializationError err = deserializeJson(doc, payload, length);
  if (err) {
    Serial.print("[MQTT] JSON parse error: ");
    Serial.println(err.c_str());
    return;
  }

  const char* device = doc["device"] | "";
  const char* state  = doc["state"]  | "";

  Serial.print("[CONTROL] device=");
  Serial.print(device);
  Serial.print(" state=");
  Serial.println(state);

  // Hello World: dùng LED_BUILTIN trên UNO R4 WiFi giả lập Relay phun sương (mist)
  if (strcmp(device, "mist") == 0) {
    mistOn = (strcmp(state, "ON") == 0);
    digitalWrite(LED_BUILTIN, mistOn ? HIGH : LOW);
    publishState();
  }
}

void connectWiFi() {
  if (WiFi.status() == WL_CONNECTED) return;

  Serial.print("[WiFi] Dang ket noi toi ");
  Serial.println(WIFI_SSID);
  WiFi.begin(WIFI_SSID, WIFI_PASS);

  int retries = 0;
  while (WiFi.status() != WL_CONNECTED && retries < 20) {
    delay(500);
    Serial.print(".");
    retries++;
  }

  if (WiFi.status() == WL_CONNECTED) {
    Serial.print("\n[WiFi] Da ket noi! IP: ");
    Serial.println(WiFi.localIP());
  } else {
    Serial.println("\n[WiFi] Ket noi that bai, se thu lai...");
  }
}

bool connectMqtt() {
  String clientId = String("swiftlet_") + DEVICE_ID + "_" + String(random(1000, 9999));
  Serial.print("[MQTT] Dang ket noi toi ");
  Serial.print(MQTT_HOST);
  Serial.print(":");
  Serial.println(MQTT_PORT);

  // Cai dat LWT (Last Will and Testament) theo contracts.md
  if (mqtt.connect(clientId.c_str(), nullptr, nullptr, TOPIC_STATUS, 1, true, "{\"online\":false}")) {
    Serial.println("[MQTT] Ket noi thanh cong!");
    mqtt.publish(TOPIC_STATUS, "{\"online\":true}", true);
    mqtt.subscribe(TOPIC_CONTROL, 1);
    publishState();
    return true;
  }

  Serial.print("[MQTT] That bai, rc=");
  Serial.println(mqtt.state());
  return false;
}

void publishMockTelemetry() {
  // Du lieu gia lap de test Hello World (SW-1) truoc khi gan cam bien that
  float temp = 28.5 + (random(0, 30) / 10.0);
  float hum  = 76.0 + (random(0, 60) / 10.0);
  float light = 1.2;
  int co2     = random(420, 600);
  int soundDb = random(58, 72);

  StaticJsonDocument<256> doc;
  doc["temp"]    = temp;
  doc["hum"]     = hum;
  doc["light"]   = light;
  doc["co2"]     = co2;
  doc["soundDb"] = soundDb;
  doc["ts"]      = (unsigned long)(millis() / 1000);

  char buffer[256];
  serializeJson(doc, buffer);
  mqtt.publish(TOPIC_TELEMETRY, buffer);

  Serial.print("[TELEMETRY] ");
  Serial.println(buffer);
}

void setup() {
  Serial.begin(115200);
  pinMode(LED_BUILTIN, OUTPUT);
  digitalWrite(LED_BUILTIN, LOW);

  connectWiFi();
  mqtt.setServer(MQTT_HOST, MQTT_PORT);
  mqtt.setBufferSize(512);
  mqtt.setCallback(onMqttMessage);
}

void loop() {
  unsigned long now = millis();

  if (WiFi.status() != WL_CONNECTED) {
    connectWiFi();
  }

  if (WiFi.status() == WL_CONNECTED && !mqtt.connected()) {
    if (now - lastReconnectMs >= RECONNECT_INTERVAL_MS) {
      lastReconnectMs = now;
      connectMqtt();
    }
  }

  if (mqtt.connected()) {
    mqtt.loop();

    if (now - lastTelemetryMs >= TELEMETRY_INTERVAL_MS) {
      lastTelemetryMs = now;
      publishMockTelemetry();
    }
  }
}
