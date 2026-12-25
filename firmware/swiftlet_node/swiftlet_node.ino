#include <Wire.h>
#include <EEPROM.h>
#include <WiFiS3.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include <Adafruit_SHT31.h>
#include <BH1750.h>
#include "Arduino_LED_Matrix.h"
#include "secrets.h"

// ===== PHAN CUNG (KHOP docs/schematics/breadboard_full_layout.svg) =====
#define PIN_MQ135        A0
#define PIN_MAX9814      A1

#define PIN_LED_RED      2
#define PIN_LED_YELLOW   3
#define PIN_LED_GREEN    4

#define PIN_RELAY_MIST   5  // IN1
#define PIN_RELAY_FAN    6  // IN2
#define PIN_RELAY_HEATER 7  // IN3
#define PIN_RELAY_AUDIO  8  // IN4

// Bo Relay do 4 kenh: jumper de phia H -> HIGH la BAT
const bool RELAY_ACTIVE_HIGH = true;

// ===== CAU HINH MQTT TOPICS THEO docs/contracts.md =====
const char* TOPIC_TELEMETRY = "swiftlet/" HOUSE_ID "/" ZONE_ID "/" DEVICE_ID "/telemetry";
const char* TOPIC_STATE     = "swiftlet/" HOUSE_ID "/" ZONE_ID "/" DEVICE_ID "/state";
const char* TOPIC_CONTROL   = "swiftlet/" HOUSE_ID "/" ZONE_ID "/" DEVICE_ID "/control";
const char* TOPIC_CONFIG    = "swiftlet/" HOUSE_ID "/" ZONE_ID "/" DEVICE_ID "/config";
const char* TOPIC_STATUS    = "swiftlet/" HOUSE_ID "/" ZONE_ID "/" DEVICE_ID "/status";

// ===== CAU TRUC NGUONG LUU TRONG EEPROM (OFFLINE RESILIENCY) =====
const uint8_t EEPROM_MAGIC = 0x57; // 'W' - danh dau da tung luu config
struct ThresholdConfig {
  uint8_t magic;
  float tempMax;
  float humMin;
  float lightMax;
  int   co2Max;
  int   soundMin;
};

ThresholdConfig cfg = {
  EEPROM_MAGIC,
  31.0f, // tempMax (C)
  75.0f, // humMin (%)
  5.0f,  // lightMax (Lux)
  1000,  // co2Max (ppm)
  40     // soundMin (dB)
};

// ===== TRANG THAI 4 KENH RELAY =====
enum ChannelIdx { CH_MIST = 0, CH_FAN = 1, CH_HEATER = 2, CH_AUDIO = 3 };
const int RELAY_PINS[4] = { PIN_RELAY_MIST, PIN_RELAY_FAN, PIN_RELAY_HEATER, PIN_RELAY_AUDIO };
const char* RELAY_KEYS[4] = { "mist", "fan", "heater", "audio" };

struct ChannelState {
  bool isOn;
  bool isAuto;
};

ChannelState channels[4] = {
  { false, true }, // mist:   AUTO
  { false, true }, // fan:    AUTO
  { false, true }, // heater: AUTO
  { true,  true }  // audio:  AUTO (mac dinh bat loa ru)
};

// ===== DOI TUONG CAM BIEN & MANG =====
Adafruit_SHT31 sht30 = Adafruit_SHT31();
BH1750 lightMeter;
ArduinoLEDMatrix matrix;
WiFiClient wifiClient;
PubSubClient mqtt(wifiClient);

bool shtOk = false;
bool bhOk  = false;
bool txHeartbeat = false;

float lastTemp  = 29.0f;
float lastHum   = 78.0f;
float lastLight = 1.0f;
int   lastCo2   = 450;
int   lastSound = 60;

// ===== BO DEM THOI GIAN NON-BLOCKING (KHONG DUNG delay() TRONG loop()) =====
unsigned long lastSensorMs      = 0;
unsigned long lastWifiAttemptMs = 0;
unsigned long lastMqttAttemptMs = 0;
unsigned long lastLedRefreshMs  = 0;

const unsigned long SENSOR_INTERVAL_MS       = 2000;
const unsigned long WIFI_RECONNECT_INTERVAL  = 10000;
const unsigned long MQTT_RECONNECT_INTERVAL  = 5000;
const unsigned long LED_REFRESH_INTERVAL_MS  = 500;

// ===== BIEU TUONG MA TRAN LED 12x8 =====
uint8_t FRAME_ERROR[8][12] = {
  {0,0,0,0,0,0,0,0,0,0,0,0},
  {0,0,1,0,0,0,0,0,0,1,0,0},
  {0,0,0,1,0,0,0,0,1,0,0,0},
  {0,0,0,0,1,0,0,1,0,0,0,0},
  {0,0,0,0,1,0,0,1,0,0,0,0},
  {0,0,0,1,0,0,0,0,1,0,0,0},
  {0,0,1,0,0,0,0,0,0,1,0,0},
  {0,0,0,0,0,0,0,0,0,0,0,0}
};

uint8_t FRAME_OK[8][12] = {
  {0,0,0,0,0,0,0,0,0,0,0,0},
  {0,0,0,0,0,0,0,0,0,1,0,0},
  {0,0,0,0,0,0,0,0,1,0,0,0},
  {0,0,0,0,0,0,0,1,0,0,0,0},
  {0,0,1,0,0,0,1,0,0,0,0,0},
  {0,0,0,1,0,1,0,0,0,0,0,0},
  {0,0,0,0,1,0,0,0,0,0,0,0},
  {0,0,0,0,0,0,0,0,0,0,0,0}
};

uint8_t FRAME_WARN[8][12] = {
  {0,0,0,0,0,1,1,0,0,0,0,0},
  {0,0,0,0,0,1,1,0,0,0,0,0},
  {0,0,0,0,0,1,1,0,0,0,0,0},
  {0,0,0,0,0,1,1,0,0,0,0,0},
  {0,0,0,0,0,1,1,0,0,0,0,0},
  {0,0,0,0,0,0,0,0,0,0,0,0},
  {0,0,0,0,0,1,1,0,0,0,0,0},
  {0,0,0,0,0,1,1,0,0,0,0,0}
};

uint8_t FRAME_MIST[8][12] = {
  {0,0,0,0,0,1,1,0,0,0,0,0},
  {0,0,0,0,1,1,1,1,0,0,0,0},
  {0,0,0,1,1,0,1,1,1,0,0,0},
  {0,0,1,1,0,0,0,1,1,1,0,0},
  {0,0,1,1,0,0,0,1,1,1,0,0},
  {0,0,1,1,1,1,1,1,1,1,0,0},
  {0,0,0,1,1,1,1,1,1,0,0,0},
  {0,0,0,0,0,0,0,0,0,0,0,0}
};

uint8_t activeFrame[8][12];

unsigned long getTsSeconds() {
  return (unsigned long)(millis() / 1000);
}

void loadConfigFromEEPROM() {
  ThresholdConfig stored;
  EEPROM.get(0, stored);
  if (stored.magic == EEPROM_MAGIC &&
      !isnan(stored.tempMax) && !isnan(stored.humMin) && !isnan(stored.lightMax)) {
    cfg = stored;
    Serial.println("[EEPROM] Da nap nguong tu dong da luu.");
  } else {
    EEPROM.put(0, cfg);
    Serial.println("[EEPROM] Chua co cau hinh, dung nguong mac dinh.");
  }
}

void saveConfigToEEPROM() {
  cfg.magic = EEPROM_MAGIC;
  EEPROM.put(0, cfg);
  Serial.println("[EEPROM] Da luu nguong moi.");
}

void applyRelayHardware(int idx) {
  int level = (channels[idx].isOn == RELAY_ACTIVE_HIGH) ? HIGH : LOW;
  digitalWrite(RELAY_PINS[idx], level);
  if (idx == CH_MIST) {
    digitalWrite(LED_BUILTIN, channels[idx].isOn ? HIGH : LOW);
  }
}

void renderMatrixWithHeartbeat(uint8_t src[8][12]) {
  memcpy(activeFrame, src, sizeof(activeFrame));
  activeFrame[0][11] = txHeartbeat ? 1 : 0;
  matrix.renderBitmap(activeFrame, 8, 12);
}

void setTrafficLeds(bool red, bool yellow, bool green) {
  digitalWrite(PIN_LED_RED,    red    ? HIGH : LOW);
  digitalWrite(PIN_LED_YELLOW, yellow ? HIGH : LOW);
  digitalWrite(PIN_LED_GREEN,  green  ? HIGH : LOW);
}

void updateIndicators() {
  if (WiFi.status() != WL_CONNECTED || !mqtt.connected()) {
    setTrafficLeds(true, false, false);
    renderMatrixWithHeartbeat(FRAME_ERROR);
    return;
  }

  bool isWarning = (lastTemp > cfg.tempMax) || (lastHum < cfg.humMin) || (lastCo2 > cfg.co2Max);
  if (isWarning) {
    setTrafficLeds(false, true, false);
  } else {
    setTrafficLeds(false, false, true);
  }

  if (channels[CH_MIST].isOn) {
    renderMatrixWithHeartbeat(FRAME_MIST);
  } else if (isWarning) {
    renderMatrixWithHeartbeat(FRAME_WARN);
  } else {
    renderMatrixWithHeartbeat(FRAME_OK);
  }
}

void publishState() {
  if (!mqtt.connected()) return;

  StaticJsonDocument<384> doc;
  for (int i = 0; i < 4; i++) {
    doc[RELAY_KEYS[i]]["state"] = channels[i].isOn ? "ON" : "OFF";
    doc[RELAY_KEYS[i]]["mode"]  = channels[i].isAuto ? "AUTO" : "MANUAL";
  }
  doc["ts"] = getTsSeconds();

  char buffer[384];
  serializeJson(doc, buffer);
  // Gui state voi co retain = true theo docs/contracts.md
  mqtt.publish(TOPIC_STATE, buffer, true);

  Serial.print("[STATE] ");
  Serial.println(buffer);
}

void handleControlMessage(const JsonDocument& doc) {
  const char* device = doc["device"] | "";
  const char* state  = doc["state"]  | "";
  const char* mode   = doc["mode"]   | "";

  int targetIdx = -1;
  for (int i = 0; i < 4; i++) {
    if (strcmp(device, RELAY_KEYS[i]) == 0) {
      targetIdx = i;
      break;
    }
  }

  if (targetIdx == -1) {
    Serial.print("[CONTROL] Khong nhan dien duoc thiet bi: ");
    Serial.println(device);
    return;
  }

  if (strcmp(mode, "AUTO") == 0) {
    channels[targetIdx].isAuto = true;
  } else if (strcmp(mode, "MANUAL") == 0) {
    channels[targetIdx].isAuto = false;
  }

  if (strcmp(state, "ON") == 0) {
    channels[targetIdx].isOn = true;
  } else if (strcmp(state, "OFF") == 0) {
    channels[targetIdx].isOn = false;
  }

  applyRelayHardware(targetIdx);
  Serial.print("[CONTROL] ");
  Serial.print(RELAY_KEYS[targetIdx]);
  Serial.print(" -> state=");
  Serial.print(channels[targetIdx].isOn ? "ON" : "OFF");
  Serial.print(", mode=");
  Serial.println(channels[targetIdx].isAuto ? "AUTO" : "MANUAL");

  publishState();
  updateIndicators();
}

void handleConfigMessage(const JsonDocument& doc) {
  bool changed = false;
  if (doc.containsKey("tempMax"))  { cfg.tempMax  = doc["tempMax"].as<float>(); changed = true; }
  if (doc.containsKey("humMin"))   { cfg.humMin   = doc["humMin"].as<float>();  changed = true; }
  if (doc.containsKey("lightMax")) { cfg.lightMax = doc["lightMax"].as<float>(); changed = true; }
  if (doc.containsKey("co2Max"))   { cfg.co2Max   = doc["co2Max"].as<int>();    changed = true; }
  if (doc.containsKey("soundMin")) { cfg.soundMin = doc["soundMin"].as<int>();  changed = true; }

  if (changed) {
    saveConfigToEEPROM();
    Serial.print("[CONFIG] tempMax="); Serial.print(cfg.tempMax);
    Serial.print(" humMin=");          Serial.print(cfg.humMin);
    Serial.print(" co2Max=");          Serial.println(cfg.co2Max);
  }
}

void onMqttMessage(char* topic, byte* payload, unsigned int length) {
  StaticJsonDocument<384> doc;
  DeserializationError err = deserializeJson(doc, payload, length);
  if (err) {
    Serial.print("[MQTT] Loi parse JSON: ");
    Serial.println(err.c_str());
    return;
  }

  if (strcmp(topic, TOPIC_CONTROL) == 0) {
    handleControlMessage(doc);
  } else if (strcmp(topic, TOPIC_CONFIG) == 0) {
    handleConfigMessage(doc);
  }
}

void connectWiFiNonBlocking(unsigned long now) {
  if (WiFi.status() == WL_CONNECTED) return;
  if (lastWifiAttemptMs != 0 && (now - lastWifiAttemptMs < WIFI_RECONNECT_INTERVAL)) return;

  lastWifiAttemptMs = now;
  Serial.print("[WiFi] Dang ket noi toi ");
  Serial.println(WIFI_SSID);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
}

void connectMqttNonBlocking(unsigned long now) {
  if (WiFi.status() != WL_CONNECTED || mqtt.connected()) return;
  if (lastMqttAttemptMs != 0 && (now - lastMqttAttemptMs < MQTT_RECONNECT_INTERVAL)) return;

  lastMqttAttemptMs = now;
  String clientId = String("swiftlet_") + DEVICE_ID + "_" + String(random(1000, 9999));
  Serial.print("[MQTT] Dang ket noi toi ");
  Serial.print(MQTT_HOST);
  Serial.print(":");
  Serial.println(MQTT_PORT);

  // Cai dat LWT (QoS 1, retain = true) phat {"online":false} khi mat mang dot ngot
  if (mqtt.connect(clientId.c_str(), nullptr, nullptr, TOPIC_STATUS, 1, true, "{\"online\":false}")) {
    Serial.println("[MQTT] Ket noi thanh cong!");

    StaticJsonDocument<96> statusDoc;
    statusDoc["online"] = true;
    statusDoc["ts"]     = getTsSeconds();
    char statusBuf[96];
    serializeJson(statusDoc, statusBuf);
    mqtt.publish(TOPIC_STATUS, statusBuf, true);

    mqtt.subscribe(TOPIC_CONTROL, 1);
    mqtt.subscribe(TOPIC_CONFIG, 1);
    publishState();
    updateIndicators();
  } else {
    Serial.print("[MQTT] That bai, rc=");
    Serial.println(mqtt.state());
  }
}

int readSoundDb() {
  unsigned long startMs = millis();
  int sMax = 0, sMin = 1023;
  // Lay mau 25ms (non-blocking dai) de giu loop nhay
  while (millis() - startMs < 25) {
    int v = analogRead(PIN_MAX9814);
    if (v > sMax) sMax = v;
    if (v < sMin) sMin = v;
  }
  int p2p = sMax - sMin;
  return map(constrain(p2p, 10, 600), 10, 600, 35, 95);
}

void runOfflineAutoControl(bool validEnv) {
  if (!validEnv) return;
  bool anyChanged = false;

  // 1. Mist (AUTO): bat khi hum < humMin, tat khi hum > humMin + 3.0
  if (channels[CH_MIST].isAuto) {
    bool prev = channels[CH_MIST].isOn;
    if (lastHum < cfg.humMin) channels[CH_MIST].isOn = true;
    else if (lastHum > cfg.humMin + 3.0f) channels[CH_MIST].isOn = false;
    if (prev != channels[CH_MIST].isOn) {
      applyRelayHardware(CH_MIST);
      anyChanged = true;
    }
  }

  // 2. Fan (AUTO): bat khi nong hoac CO2 cao, tat khi mat & thoang
  if (channels[CH_FAN].isAuto) {
    bool prev = channels[CH_FAN].isOn;
    if (lastTemp > cfg.tempMax || lastCo2 > cfg.co2Max) channels[CH_FAN].isOn = true;
    else if (lastTemp < (cfg.tempMax - 1.0f) && lastCo2 < (cfg.co2Max - 100)) channels[CH_FAN].isOn = false;
    if (prev != channels[CH_FAN].isOn) {
      applyRelayHardware(CH_FAN);
      anyChanged = true;
    }
  }

  // 3. Heater (AUTO): bat neu qua lanh (< 26.0C), tat khi >= 27.5C
  if (channels[CH_HEATER].isAuto) {
    bool prev = channels[CH_HEATER].isOn;
    if (lastTemp < 26.0f) channels[CH_HEATER].isOn = true;
    else if (lastTemp >= 27.5f) channels[CH_HEATER].isOn = false;
    if (prev != channels[CH_HEATER].isOn) {
      applyRelayHardware(CH_HEATER);
      anyChanged = true;
    }
  }

  if (anyChanged) {
    publishState();
  }
}

void readSensorsAndProcess() {
  float t = shtOk ? sht30.readTemperature() : NAN;
  float h = shtOk ? sht30.readHumidity() : NAN;
  float lux = bhOk ? lightMeter.readLightLevel() : -1.0f;

  int mqRaw = analogRead(PIN_MQ135);
  lastCo2   = map(constrain(mqRaw, 80, 900), 80, 900, 380, 2000);
  lastSound = readSoundDb();

  bool validEnv = !isnan(t) && !isnan(h) && t > -10.0f && t < 80.0f && h >= 0.0f && h <= 100.0f;
  if (validEnv) {
    lastTemp = t;
    lastHum  = h;
  } else {
    Serial.println("[SENSOR] Canh bao: Khong doc duoc SHT30 (NaN) -> Bo qua gui telemetry.");
  }

  if (lux >= 0.0f) {
    lastLight = lux;
  }

  // Luon chay dieu khien tu dong ke ca khi mat mang (Offline Resiliency)
  runOfflineAutoControl(validEnv);

  if (validEnv && mqtt.connected()) {
    StaticJsonDocument<256> doc;
    doc["temp"]    = round(lastTemp * 10.0f) / 10.0f;
    doc["hum"]     = round(lastHum * 10.0f) / 10.0f;
    doc["light"]   = round(lastLight * 10.0f) / 10.0f;
    doc["co2"]     = lastCo2;
    doc["soundDb"] = lastSound;
    doc["ts"]      = getTsSeconds();

    char buffer[256];
    serializeJson(doc, buffer);
    mqtt.publish(TOPIC_TELEMETRY, buffer);

    txHeartbeat = !txHeartbeat;
    Serial.print("[TELEMETRY] ");
    Serial.println(buffer);
  }

  updateIndicators();
}

void setup() {
  Serial.begin(115200);
  matrix.begin();

  pinMode(LED_BUILTIN, OUTPUT);
  pinMode(PIN_LED_RED, OUTPUT);
  pinMode(PIN_LED_YELLOW, OUTPUT);
  pinMode(PIN_LED_GREEN, OUTPUT);

  for (int i = 0; i < 4; i++) {
    pinMode(RELAY_PINS[i], OUTPUT);
    applyRelayHardware(i);
  }

  loadConfigFromEEPROM();

  Wire.begin();
  shtOk = sht30.begin(0x44);
  bhOk  = lightMeter.begin(BH1750::CONTINUOUS_HIGH_RES_MODE);
  Serial.println(shtOk ? "[INIT] SHT30 (0x44): OK" : "[INIT] SHT30 (0x44): LOI");
  Serial.println(bhOk  ? "[INIT] BH1750 (0x23): OK" : "[INIT] BH1750 (0x23): LOI");

  mqtt.setServer(MQTT_HOST, MQTT_PORT);
  mqtt.setBufferSize(512);
  mqtt.setCallback(onMqttMessage);

  // Ket noi Wi-Fi lan dau ngay khi khoi dong
  connectWiFiNonBlocking(millis());
  updateIndicators();
}

void loop() {
  unsigned long now = millis();

  connectWiFiNonBlocking(now);
  connectMqttNonBlocking(now);

  if (mqtt.connected()) {
    mqtt.loop();
  }

  if (now - lastSensorMs >= SENSOR_INTERVAL_MS) {
    lastSensorMs = now;
    readSensorsAndProcess();
  }

  if (!mqtt.connected() && (now - lastLedRefreshMs >= LED_REFRESH_INTERVAL_MS)) {
    lastLedRefreshMs = now;
    updateIndicators();
  }
}
