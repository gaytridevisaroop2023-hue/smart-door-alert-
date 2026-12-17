import { PinMapping, ProjectStepItem, VivaQuestion } from '../types';

export const PIN_MAPPINGS: PinMapping[] = [
  {
    id: 'reed',
    component: 'Magnetic Reed Switch',
    componentPin: 'Wire 1 / Wire 2',
    espPin: 'GPIO 27 + GND',
    gpioNum: 27,
    mode: 'INPUT_PULLUP',
    purpose: 'Detects door open/close events via hardware interrupt (CHANGE).',
    vivaReason:
      'GPIO 27 supports RTC and hardware interrupts, is available on both 30-pin and 38-pin DevKits, and avoids boot strapping pins.',
  },
  {
    id: 'button',
    component: 'Arm / Disarm Push Button',
    componentPin: 'Diagonal Pins (A / B)',
    espPin: 'GPIO 26 + GND',
    gpioNum: 26,
    mode: 'INPUT_PULLUP',
    purpose: 'Toggles DISARMED and ARMED states, or silences an active alarm.',
    vivaReason:
      'Using internal INPUT_PULLUP holds the pin at 3.3V (HIGH) until pressed to GND (LOW), eliminating external pull-up resistors.',
  },
  {
    id: 'buzzer',
    component: 'Active Buzzer',
    componentPin: '(+) Long Leg / (-) Short Leg',
    espPin: 'GPIO 25 + GND',
    gpioNum: 25,
    mode: 'OUTPUT',
    purpose: 'Sounds immediate local audible alert when ALARM triggers (works offline).',
    vivaReason:
      'Active buzzers contain an internal oscillator, so a simple digitalWrite(HIGH) produces sound without needing PWM tone generation.',
  },
  {
    id: 'red-led',
    component: 'Red Status LED',
    componentPin: '(+) via 220 Ω / (-) Cathode',
    espPin: 'GPIO 32 + GND',
    gpioNum: 32,
    mode: 'OUTPUT',
    purpose: 'Indicates ARMED, ENTRY_DELAY (blinking), or ALARM (solid/fast).',
    vivaReason:
      '220 Ω resistor limits current to ~5.9 mA ((3.3V - 2.0V) / 220 Ω), protecting both the LED and ESP32 GPIO driver.',
  },
  {
    id: 'green-led',
    component: 'Green Status LED',
    componentPin: '(+) via 220 Ω / (-) Cathode',
    espPin: 'GPIO 33 + GND',
    gpioNum: 33,
    mode: 'OUTPUT',
    purpose: 'Indicates DISARMED / system safe and ready.',
    vivaReason:
      'Paired with the Red LED so system state is visually unmistakable at a glance without checking Serial Monitor.',
  },
];

export const STEP2_ARDUINO_SKETCH = `/*
 * Smart Door Alert - Step 2: Basic Reed Switch -> Buzzer & LEDs
 * Board: ESP32 DevKit
 *
 * Behavior:
 *  - Door CLOSED -> Green LED ON, Red LED OFF, Buzzer OFF
 *  - Door OPEN   -> Green LED OFF, Red LED ON, Active Buzzer ON
 *  - Uses a hardware interrupt (CHANGE) + non-blocking 50 ms debounce.
 */

#include <Arduino.h>

// -------------------- Pin Definitions --------------------
const uint8_t REED_PIN      = 27;  // Magnetic reed switch (wired to GND)
const uint8_t BUZZER_PIN    = 25;  // Active buzzer (+)
const uint8_t RED_LED_PIN   = 32;  // Red LED (+) via 220 ohm resistor
const uint8_t GREEN_LED_PIN = 33;  // Green LED (+) via 220 ohm resistor

// -------------------- Sensor Logic -----------------------
// Normally Open (NO): magnet near -> LOW, door open -> HIGH
const int DOOR_OPEN_STATE = HIGH;

// -------------------- Debounce Config --------------------
const unsigned long DEBOUNCE_MS = 50;  // Wait 50 ms after last bounce

// -------------------- Shared ISR Variables ---------------
volatile bool reedInterruptFlag = false;
portMUX_TYPE reedMux = portMUX_INITIALIZER_UNLOCKED;

// -------------------- State Variables --------------------
bool isDoorOpen = false;
bool waitingForDebounce = false;
unsigned long lastEdgeTimeMs = 0;

// -------------------- Interrupt Service Routine (ISR) ----
void IRAM_ATTR handleReedInterrupt() {
  portENTER_CRITICAL_ISR(&reedMux);
  reedInterruptFlag = true;
  portEXIT_CRITICAL_ISR(&reedMux);
}

// -------------------- Output Helper ----------------------
void updateLocalOutputs(bool doorOpen) {
  if (doorOpen) {
    digitalWrite(GREEN_LED_PIN, LOW);
    digitalWrite(RED_LED_PIN, HIGH);
    digitalWrite(BUZZER_PIN, HIGH);
  } else {
    digitalWrite(GREEN_LED_PIN, HIGH);
    digitalWrite(RED_LED_PIN, LOW);
    digitalWrite(BUZZER_PIN, LOW);
  }
}

void setup() {
  Serial.begin(115200);
  delay(200);
  Serial.println("\\n=== Smart Door Alert: Step 2 ===");

  pinMode(REED_PIN, INPUT_PULLUP);
  pinMode(BUZZER_PIN, OUTPUT);
  pinMode(RED_LED_PIN, OUTPUT);
  pinMode(GREEN_LED_PIN, OUTPUT);

  isDoorOpen = (digitalRead(REED_PIN) == DOOR_OPEN_STATE);
  updateLocalOutputs(isDoorOpen);
  Serial.print("Initial door state: ");
  Serial.println(isDoorOpen ? "OPEN" : "CLOSED");

  attachInterrupt(digitalPinToInterrupt(REED_PIN), handleReedInterrupt, CHANGE);
}

void loop() {
  bool eventOccurred = false;
  portENTER_CRITICAL(&reedMux);
  if (reedInterruptFlag) {
    reedInterruptFlag = false;
    eventOccurred = true;
  }
  portEXIT_CRITICAL(&reedMux);

  if (eventOccurred) {
    waitingForDebounce = true;
    lastEdgeTimeMs = millis();
  }

  if (waitingForDebounce && (millis() - lastEdgeTimeMs >= DEBOUNCE_MS)) {
    waitingForDebounce = false;
    bool currentDoorOpen = (digitalRead(REED_PIN) == DOOR_OPEN_STATE);

    if (currentDoorOpen != isDoorOpen) {
      isDoorOpen = currentDoorOpen;
      updateLocalOutputs(isDoorOpen);

      Serial.print("[EVENT] Door ");
      Serial.println(isDoorOpen ? "OPENED -> Buzzer & Red LED ON" : "CLOSED -> Green LED ON");
    }
  }
}`;

export const CODE_CONCEPTS = [
  {
    id: 'iram',
    title: 'IRAM_ATTR on the ISR',
    codeRef: 'void IRAM_ATTR handleReedInterrupt()',
    explanation:
      'Places the interrupt handler in ESP32 internal RAM instead of Flash. When Wi-Fi or LittleFS temporarily locks Flash cache, RAM-resident ISRs still execute safely without crashing.',
  },
  {
    id: 'volatile',
    title: 'volatile & portMUX_TYPE Spinlock',
    codeRef: 'volatile bool reedInterruptFlag',
    explanation:
      'volatile stops the compiler from caching the flag in a CPU register. portMUX_TYPE prevents race conditions when both the ISR and loop() access the flag on a dual-core ESP32.',
  },
  {
    id: 'debounce',
    title: 'Non-Blocking 50 ms Settle Debounce',
    codeRef: 'millis() - lastEdgeTimeMs >= DEBOUNCE_MS',
    explanation:
      'Mechanical reed contacts chatter for 1–10 ms on open/close. Each bounce resets the timer; only after 50 ms of electrical stillness do we sample the stable pin state.',
  },
  {
    id: 'pullup',
    title: 'Internal INPUT_PULLUP Logic',
    codeRef: 'pinMode(REED_PIN, INPUT_PULLUP)',
    explanation:
      'Eliminates floating inputs by tying GPIO 27 weakly to 3.3V inside the chip. Closing the reed switch pulls it cleanly to GND (LOW); opening it lets the pin rise to HIGH.',
  },
];

export const VIVA_QUESTIONS: VivaQuestion[] = [
  {
    id: 'v1',
    topic: 'Interrupts',
    question: 'Why did you use a hardware interrupt instead of just polling digitalRead() in loop()?',
    answer:
      'Polling in loop() can miss brief door movements when the CPU is blocked on network calls (such as HTTPS Telegram requests). A CHANGE hardware interrupt latches the transition in microseconds so loop() processes it reliably afterward.',
  },
  {
    id: 'v2',
    topic: 'ESP32 Memory',
    question: 'What happens if you omit IRAM_ATTR on an ESP32 interrupt function?',
    answer:
      'The function stays in external SPI Flash. If an interrupt fires while Flash cache is disabled (for example during Wi-Fi calibration or LittleFS writes), the ESP32 triggers a Guru Meditation Error (Cache disabled but cached memory region accessed).',
  },
  {
    id: 'v3',
    topic: 'Debouncing',
    question: 'Why shouldn’t you call delay(50) inside an interrupt service routine?',
    answer:
      'delay() relies on timer ticks and blocks interrupts for far too long inside an ISR, starving Wi-Fi tasks and triggering the ESP32 Watchdog Timer (WDT) reset. Instead, the ISR only sets a flag and loop() measures 50 ms non-blockingly using millis().',
  },
  {
    id: 'v4',
    topic: 'GPIO Safety',
    question: 'Why did you avoid GPIO 0, GPIO 2, GPIO 12, and GPIO 15 for your sensor and LEDs?',
    answer:
      'Those are ESP32 boot strapping pins that control bootloader mode, flash voltage (3.3V vs 1.8V on GPIO 12), and startup logging. Connecting external switches or loads to them can prevent flashing or cause boot failures.',
  },
  {
    id: 'v5',
    topic: 'Reliability',
    question: 'How does the system fulfill the requirement to still alert if Wi-Fi goes down?',
    answer:
      'State transitions, local buzzer activation, and Red/Green LED updates execute locally on the ESP32 before any network call is attempted. Network failure only logs/skips the Telegram HTTPS request without blocking the local alarm.',
  },
];

export const STEP3_ARDUINO_SKETCH = `/*
 * Smart Door Alert - Step 3: Finite State Machine + Arm/Disarm + Entry Delay
 * Board: ESP32 DevKit
 *
 * States:
 *  - DISARMED    : Green LED ON, Red LED OFF, Buzzer OFF
 *  - ARMED       : Red LED ON (solid), Green LED OFF, watching reed switch
 *  - ENTRY_DELAY : Red LED blinks, short warning chirp every 1s (10s window)
 *  - ALARM       : Red LED & Buzzer pulse rapidly until disarmed
 */

#include <Arduino.h>

// -------------------- Pin Definitions --------------------
const uint8_t REED_PIN      = 27;  // Magnetic reed switch -> GND
const uint8_t BUTTON_PIN    = 26;  // Arm/Disarm push button -> GND
const uint8_t BUZZER_PIN    = 25;  // Active buzzer (+)
const uint8_t RED_LED_PIN   = 32;  // Red LED (+) via 220 ohm resistor
const uint8_t GREEN_LED_PIN = 33;  // Green LED (+) via 220 ohm resistor

// -------------------- Sensor & Timing Config -------------
const int DOOR_OPEN_STATE          = HIGH;     // Change to LOW if NC reed switch
const unsigned long DEBOUNCE_MS    = 50;       // Reed & button debounce time
const unsigned long ENTRY_DELAY_MS = 10000UL;  // 10-second entry delay

// -------------------- State Machine ----------------------
enum SystemState : uint8_t {
  STATE_DISARMED = 0,
  STATE_ARMED,
  STATE_ENTRY_DELAY,
  STATE_ALARM
};

uint8_t currentState = STATE_DISARMED;
unsigned long entryDelayStartMs = 0;
unsigned long chirpEndMs = 0;

// -------------------- Reed ISR Variables -----------------
volatile bool reedInterruptFlag = false;
portMUX_TYPE reedMux = portMUX_INITIALIZER_UNLOCKED;

bool isDoorOpen = false;
bool reedDebouncePending = false;
unsigned long lastReedEdgeMs = 0;

// -------------------- Button Debounce Variables ----------
int lastButtonReading = HIGH;
int stableButtonState = HIGH;
unsigned long lastButtonChangeMs = 0;

// -------------------- Interrupt Service Routine ----------
void IRAM_ATTR handleReedInterrupt() {
  portENTER_CRITICAL_ISR(&reedMux);
  reedInterruptFlag = true;
  portEXIT_CRITICAL_ISR(&reedMux);
}

// -------------------- State Helper -----------------------
const char* getStateName(uint8_t s) {
  switch (s) {
    case STATE_DISARMED:    return "DISARMED";
    case STATE_ARMED:       return "ARMED";
    case STATE_ENTRY_DELAY: return "ENTRY_DELAY";
    case STATE_ALARM:       return "ALARM";
    default:                return "UNKNOWN";
  }
}

void transitionTo(uint8_t nextState) {
  currentState = nextState;
  if (nextState == STATE_ENTRY_DELAY) {
    entryDelayStartMs = millis();
  }
  Serial.print("[STATE] -> ");
  Serial.println(getStateName(currentState));
}

// -------------------- Reed Switch Handler ----------------
void processReedSwitch() {
  bool eventOccurred = false;
  portENTER_CRITICAL(&reedMux);
  if (reedInterruptFlag) {
    reedInterruptFlag = false;
    eventOccurred = true;
  }
  portEXIT_CRITICAL(&reedMux);

  if (eventOccurred) {
    reedDebouncePending = true;
    lastReedEdgeMs = millis();
  }

  if (reedDebouncePending && (millis() - lastReedEdgeMs >= DEBOUNCE_MS)) {
    reedDebouncePending = false;
    bool nowOpen = (digitalRead(REED_PIN) == DOOR_OPEN_STATE);

    if (nowOpen != isDoorOpen) {
      isDoorOpen = nowOpen;
      Serial.print("[DOOR] ");
      Serial.println(isDoorOpen ? "OPENED" : "CLOSED");

      if (isDoorOpen && currentState == STATE_ARMED) {
        transitionTo(STATE_ENTRY_DELAY);
      }
    }
  }
}

// -------------------- Arm/Disarm Button Handler ----------
void processArmButton() {
  int reading = digitalRead(BUTTON_PIN);
  if (reading != lastButtonReading) {
    lastButtonChangeMs = millis();
    lastButtonReading = reading;
  }

  if ((millis() - lastButtonChangeMs) >= DEBOUNCE_MS) {
    if (reading != stableButtonState) {
      stableButtonState = reading;

      // Trigger action once on button press (HIGH -> LOW)
      if (stableButtonState == LOW) {
        if (currentState == STATE_DISARMED) {
          if (isDoorOpen) {
            Serial.println("[WARN] Close door before arming!");
            chirpEndMs = millis() + 200;
          } else {
            chirpEndMs = millis() + 100;
            transitionTo(STATE_ARMED);
          }
        } else {
          // Disarms from ARMED, silences ENTRY_DELAY, or cancels ALARM
          transitionTo(STATE_DISARMED);
        }
      }
    }
  }
}

// -------------------- Non-Blocking State & Outputs -------
void updateStateMachineAndOutputs() {
  unsigned long now = millis();

  if (currentState == STATE_ENTRY_DELAY) {
    if (now - entryDelayStartMs >= ENTRY_DELAY_MS) {
      transitionTo(STATE_ALARM);
    }
  }

  switch (currentState) {
    case STATE_DISARMED:
      digitalWrite(GREEN_LED_PIN, HIGH);
      digitalWrite(RED_LED_PIN, LOW);
      digitalWrite(BUZZER_PIN, (now < chirpEndMs) ? HIGH : LOW);
      break;

    case STATE_ARMED:
      digitalWrite(GREEN_LED_PIN, LOW);
      digitalWrite(RED_LED_PIN, HIGH);
      digitalWrite(BUZZER_PIN, (now < chirpEndMs) ? HIGH : LOW);
      break;

    case STATE_ENTRY_DELAY: {
      digitalWrite(GREEN_LED_PIN, LOW);
      unsigned long elapsed = now - entryDelayStartMs;
      // Blink Red LED every 250 ms, short buzzer chirp every 1000 ms
      digitalWrite(RED_LED_PIN, ((elapsed % 500) < 250) ? HIGH : LOW);
      digitalWrite(BUZZER_PIN, ((elapsed % 1000) < 80) ? HIGH : LOW);
      break;
    }

    case STATE_ALARM: {
      digitalWrite(GREEN_LED_PIN, LOW);
      // Fast siren pulse: 300 ms ON, 150 ms OFF
      bool pulseOn = ((now % 450) < 300);
      digitalWrite(RED_LED_PIN, pulseOn ? HIGH : LOW);
      digitalWrite(BUZZER_PIN, pulseOn ? HIGH : LOW);
      break;
    }
  }
}

void setup() {
  Serial.begin(115200);
  delay(200);
  Serial.println("\\n=== Smart Door Alert: Step 3 (State Machine) ===");

  pinMode(REED_PIN, INPUT_PULLUP);
  pinMode(BUTTON_PIN, INPUT_PULLUP);
  pinMode(BUZZER_PIN, OUTPUT);
  pinMode(RED_LED_PIN, OUTPUT);
  pinMode(GREEN_LED_PIN, OUTPUT);

  isDoorOpen = (digitalRead(REED_PIN) == DOOR_OPEN_STATE);
  Serial.print("Initial door state: ");
  Serial.println(isDoorOpen ? "OPEN" : "CLOSED");
  transitionTo(STATE_DISARMED);

  attachInterrupt(digitalPinToInterrupt(REED_PIN), handleReedInterrupt, CHANGE);
}

void loop() {
  processReedSwitch();
  processArmButton();
  updateStateMachineAndOutputs();
}`;

export const STEP4_ARDUINO_SKETCH = `/*
 * Smart Door Alert - Step 4: Wi-Fi + NTP Timestamp + Telegram Notification
 * Board: ESP32 DevKit
 *
 * Uses only built-in ESP32 libraries (no extra library install needed):
 *  - WiFi.h, WiFiClientSecure.h, HTTPClient.h, time.h
 *
 * Offline Guarantee:
 *  - Local buzzer & Red LED ALWAYS trigger immediately on ALARM,
 *    even if Wi-Fi is disconnected at boot or drops later.
 */

#include <Arduino.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <time.h>

// -------------------- Wi-Fi & Telegram Config ------------
// Replace with your own credentials (do not commit real secrets to GitHub)
const char* WIFI_SSID     = "YOUR_WIFI_NAME";
const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";
const char* BOT_TOKEN     = "YOUR_TELEGRAM_BOT_TOKEN";
const char* CHAT_ID       = "YOUR_TELEGRAM_CHAT_ID";

// -------------------- Timezone (NTP) Config --------------
// Example: UTC+5 (PKT) = 5 * 3600 = 18000 | UTC+5:30 (IST) = 19800 | UTC = 0
const long GMT_OFFSET_SEC      = 18000;
const int  DAYLIGHT_OFFSET_SEC = 0;

// -------------------- Pin Definitions --------------------
const uint8_t REED_PIN      = 27;
const uint8_t BUTTON_PIN    = 26;
const uint8_t BUZZER_PIN    = 25;
const uint8_t RED_LED_PIN   = 32;
const uint8_t GREEN_LED_PIN = 33;

// -------------------- Sensor & Timing Config -------------
const int DOOR_OPEN_STATE               = HIGH;
const unsigned long DEBOUNCE_MS         = 50;
const unsigned long ENTRY_DELAY_MS      = 10000UL;
const unsigned long WIFI_RETRY_MS       = 15000UL;

// -------------------- State Machine ----------------------
enum SystemState : uint8_t {
  STATE_DISARMED = 0,
  STATE_ARMED,
  STATE_ENTRY_DELAY,
  STATE_ALARM
};

uint8_t currentState = STATE_DISARMED;
unsigned long entryDelayStartMs = 0;
unsigned long chirpEndMs = 0;
unsigned long lastWifiCheckMs = 0;
bool telegramPending = false;
bool ntpConfigured = false;

// -------------------- Reed ISR Variables -----------------
volatile bool reedInterruptFlag = false;
portMUX_TYPE reedMux = portMUX_INITIALIZER_UNLOCKED;

bool isDoorOpen = false;
bool reedDebouncePending = false;
unsigned long lastReedEdgeMs = 0;

// -------------------- Button Debounce Variables ----------
int lastButtonReading = HIGH;
int stableButtonState = HIGH;
unsigned long lastButtonChangeMs = 0;

void IRAM_ATTR handleReedInterrupt() {
  portENTER_CRITICAL_ISR(&reedMux);
  reedInterruptFlag = true;
  portEXIT_CRITICAL_ISR(&reedMux);
}

// -------------------- Timestamp Helper -------------------
String getTimestampString() {
  struct tm timeinfo;
  // 10 ms timeout avoids blocking if NTP has not synced yet
  if (getLocalTime(&timeinfo, 10)) {
    char buf[24];
    strftime(buf, sizeof(buf), "%Y-%m-%d %H:%M:%S", &timeinfo);
    return String(buf);
  }
  return "uptime+" + String(millis() / 1000) + "s";
}

// -------------------- Telegram Sender --------------------
bool sendTelegramAlert(const String& message) {
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("[TELEGRAM] Wi-Fi offline -> skipped (local alarm active)");
    return false;
  }

  WiFiClientSecure client;
  client.setInsecure();  // Note: pin Root CA in production
  client.setTimeout(3000);

  HTTPClient http;
  http.setTimeout(3000);

  String url = "https://api.telegram.org/bot" + String(BOT_TOKEN) + "/sendMessage";
  if (!http.begin(client, url)) {
    Serial.println("[TELEGRAM] HTTP begin failed");
    return false;
  }

  http.addHeader("Content-Type", "application/json");

  // Escape quotes/newlines safely for JSON body
  String escaped = message;
  escaped.replace("\\\\", "\\\\\\\\");
  escaped.replace("\\"", "\\\\\\"");
  escaped.replace("\\n", "\\\\n");

  String payload = "{\\"chat_id\\":\\"" + String(CHAT_ID) + "\\",\\"text\\":\\"" + escaped + "\\"}";
  int httpCode = http.POST(payload);
  http.end();

  if (httpCode == 200) {
    Serial.println("[TELEGRAM] Notification sent (HTTP 200)");
    return true;
  }

  Serial.print("[TELEGRAM] Failed, HTTP code: ");
  Serial.println(httpCode);
  return false;
}

const char* getStateName(uint8_t s) {
  switch (s) {
    case STATE_DISARMED:    return "DISARMED";
    case STATE_ARMED:       return "ARMED";
    case STATE_ENTRY_DELAY: return "ENTRY_DELAY";
    case STATE_ALARM:       return "ALARM";
    default:                return "UNKNOWN";
  }
}

void transitionTo(uint8_t nextState) {
  currentState = nextState;
  if (nextState == STATE_ENTRY_DELAY) {
    entryDelayStartMs = millis();
  }
  if (nextState == STATE_ALARM) {
    telegramPending = true;
  }
  if (nextState == STATE_DISARMED) {
    telegramPending = false;
  }

  Serial.print("[STATE] -> ");
  Serial.print(getStateName(currentState));
  Serial.print(" @ ");
  Serial.println(getTimestampString());
}

void processReedSwitch() {
  bool eventOccurred = false;
  portENTER_CRITICAL(&reedMux);
  if (reedInterruptFlag) {
    reedInterruptFlag = false;
    eventOccurred = true;
  }
  portEXIT_CRITICAL(&reedMux);

  if (eventOccurred) {
    reedDebouncePending = true;
    lastReedEdgeMs = millis();
  }

  if (reedDebouncePending && (millis() - lastReedEdgeMs >= DEBOUNCE_MS)) {
    reedDebouncePending = false;
    bool nowOpen = (digitalRead(REED_PIN) == DOOR_OPEN_STATE);

    if (nowOpen != isDoorOpen) {
      isDoorOpen = nowOpen;
      Serial.print("[DOOR] ");
      Serial.print(isDoorOpen ? "OPENED @ " : "CLOSED @ ");
      Serial.println(getTimestampString());

      if (isDoorOpen && currentState == STATE_ARMED) {
        transitionTo(STATE_ENTRY_DELAY);
      }
    }
  }
}

void processArmButton() {
  int reading = digitalRead(BUTTON_PIN);
  if (reading != lastButtonReading) {
    lastButtonChangeMs = millis();
    lastButtonReading = reading;
  }

  if ((millis() - lastButtonChangeMs) >= DEBOUNCE_MS) {
    if (reading != stableButtonState) {
      stableButtonState = reading;

      if (stableButtonState == LOW) {
        if (currentState == STATE_DISARMED) {
          if (isDoorOpen) {
            Serial.println("[WARN] Close door before arming!");
            chirpEndMs = millis() + 200;
          } else {
            chirpEndMs = millis() + 100;
            transitionTo(STATE_ARMED);
          }
        } else {
          transitionTo(STATE_DISARMED);
        }
      }
    }
  }
}

void maintainWifiAndNtp() {
  if (WiFi.status() == WL_CONNECTED) {
    if (!ntpConfigured) {
      configTime(GMT_OFFSET_SEC, DAYLIGHT_OFFSET_SEC, "pool.ntp.org", "time.nist.gov");
      ntpConfigured = true;
      Serial.print("[WIFI] Connected, IP: ");
      Serial.println(WiFi.localIP());
    }
    return;
  }

  ntpConfigured = false;
  if (millis() - lastWifiCheckMs >= WIFI_RETRY_MS) {
    lastWifiCheckMs = millis();
    Serial.println("[WIFI] Offline - attempting non-blocking reconnect...");
    WiFi.disconnect();
    WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  }
}

void updateStateMachineAndOutputs() {
  unsigned long now = millis();

  if (currentState == STATE_ENTRY_DELAY) {
    if (now - entryDelayStartMs >= ENTRY_DELAY_MS) {
      transitionTo(STATE_ALARM);
    }
  }

  switch (currentState) {
    case STATE_DISARMED:
      digitalWrite(GREEN_LED_PIN, HIGH);
      digitalWrite(RED_LED_PIN, LOW);
      digitalWrite(BUZZER_PIN, (now < chirpEndMs) ? HIGH : LOW);
      break;

    case STATE_ARMED:
      digitalWrite(GREEN_LED_PIN, LOW);
      digitalWrite(RED_LED_PIN, HIGH);
      digitalWrite(BUZZER_PIN, (now < chirpEndMs) ? HIGH : LOW);
      break;

    case STATE_ENTRY_DELAY: {
      digitalWrite(GREEN_LED_PIN, LOW);
      unsigned long elapsed = now - entryDelayStartMs;
      digitalWrite(RED_LED_PIN, ((elapsed % 500) < 250) ? HIGH : LOW);
      digitalWrite(BUZZER_PIN, ((elapsed % 1000) < 80) ? HIGH : LOW);
      break;
    }

    case STATE_ALARM: {
      digitalWrite(GREEN_LED_PIN, LOW);
      bool pulseOn = ((now % 450) < 300);
      digitalWrite(RED_LED_PIN, pulseOn ? HIGH : LOW);
      digitalWrite(BUZZER_PIN, pulseOn ? HIGH : LOW);

      // Keep local buzzer/LED ON while attempting Telegram send once
      if (telegramPending) {
        telegramPending = false;
        digitalWrite(RED_LED_PIN, HIGH);
        digitalWrite(BUZZER_PIN, HIGH);
        String msg = "ALERT: Door alarm triggered!\\nTime: " + getTimestampString();
        sendTelegramAlert(msg);
      }
      break;
    }
  }
}

void setup() {
  Serial.begin(115200);
  delay(200);
  Serial.println("\\n=== Smart Door Alert: Step 4 (Wi-Fi + Telegram) ===");

  pinMode(REED_PIN, INPUT_PULLUP);
  pinMode(BUTTON_PIN, INPUT_PULLUP);
  pinMode(BUZZER_PIN, OUTPUT);
  pinMode(RED_LED_PIN, OUTPUT);
  pinMode(GREEN_LED_PIN, OUTPUT);

  isDoorOpen = (digitalRead(REED_PIN) == DOOR_OPEN_STATE);
  transitionTo(STATE_DISARMED);
  attachInterrupt(digitalPinToInterrupt(REED_PIN), handleReedInterrupt, CHANGE);

  // Start Wi-Fi without blocking local security if router is down
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  unsigned long wifiStart = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - wifiStart < 4000) {
    delay(100);
  }
  maintainWifiAndNtp();
}

void loop() {
  processReedSwitch();
  processArmButton();
  updateStateMachineAndOutputs();
  maintainWifiAndNtp();
}`;

export const STEP5_ARDUINO_SKETCH = `/*
 * Smart Door Alert - Step 5: Persistent Event Logging (LittleFS)
 * Board: ESP32 DevKit
 *
 * Adds persistent CSV logging (/events.csv) in ESP32 Flash memory:
 *  - Format: timestamp,event_type,detail
 *  - Survives power loss / reboots
 *  - Automatic log rotation at 32 KB to protect Flash space
 *
 * Serial Monitor Commands (115200 baud):
 *  - LOG   -> prints all saved events
 *  - CLEAR -> deletes saved events and starts a fresh log
 */

#include <Arduino.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <LittleFS.h>
#include <time.h>

// -------------------- Wi-Fi & Telegram Config ------------
const char* WIFI_SSID     = "YOUR_WIFI_NAME";
const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";
const char* BOT_TOKEN     = "YOUR_TELEGRAM_BOT_TOKEN";
const char* CHAT_ID       = "YOUR_TELEGRAM_CHAT_ID";

// -------------------- Timezone (NTP) Config --------------
const long GMT_OFFSET_SEC      = 18000;
const int  DAYLIGHT_OFFSET_SEC = 0;

// -------------------- Pin Definitions --------------------
const uint8_t REED_PIN      = 27;
const uint8_t BUTTON_PIN    = 26;
const uint8_t BUZZER_PIN    = 25;
const uint8_t RED_LED_PIN   = 32;
const uint8_t GREEN_LED_PIN = 33;

// -------------------- Sensor & Timing Config -------------
const int DOOR_OPEN_STATE          = HIGH;
const unsigned long DEBOUNCE_MS    = 50;
const unsigned long ENTRY_DELAY_MS = 10000UL;
const unsigned long WIFI_RETRY_MS  = 15000UL;

// -------------------- Event Log Config -------------------
const char* LOG_FILE_PATH      = "/events.csv";
const char* LOG_BACKUP_PATH    = "/events_prev.csv";
const size_t MAX_LOG_SIZE      = 32768;  // Rotate at 32 KB
bool fsReady = false;

// -------------------- State Machine ----------------------
enum SystemState : uint8_t {
  STATE_DISARMED = 0,
  STATE_ARMED,
  STATE_ENTRY_DELAY,
  STATE_ALARM
};

uint8_t currentState = STATE_DISARMED;
unsigned long entryDelayStartMs = 0;
unsigned long chirpEndMs = 0;
unsigned long lastWifiCheckMs = 0;
bool telegramPending = false;
bool ntpConfigured = false;

// -------------------- Reed ISR Variables -----------------
volatile bool reedInterruptFlag = false;
portMUX_TYPE reedMux = portMUX_INITIALIZER_UNLOCKED;

bool isDoorOpen = false;
bool reedDebouncePending = false;
unsigned long lastReedEdgeMs = 0;

// -------------------- Button Debounce Variables ----------
int lastButtonReading = HIGH;
int stableButtonState = HIGH;
unsigned long lastButtonChangeMs = 0;

void IRAM_ATTR handleReedInterrupt() {
  portENTER_CRITICAL_ISR(&reedMux);
  reedInterruptFlag = true;
  portEXIT_CRITICAL_ISR(&reedMux);
}

// -------------------- Timestamp Helper -------------------
String getTimestampString() {
  struct tm timeinfo;
  if (getLocalTime(&timeinfo, 10)) {
    char buf[24];
    strftime(buf, sizeof(buf), "%Y-%m-%d %H:%M:%S", &timeinfo);
    return String(buf);
  }
  return "uptime+" + String(millis() / 1000) + "s";
}

// -------------------- Persistent Event Logger ------------
void initEventLog() {
  // true = format LittleFS automatically on first boot
  if (!LittleFS.begin(true)) {
    Serial.println("[LOG] LittleFS mount failed");
    fsReady = false;
    return;
  }
  fsReady = true;

  if (!LittleFS.exists(LOG_FILE_PATH)) {
    File f = LittleFS.open(LOG_FILE_PATH, FILE_WRITE);
    if (f) {
      f.println("timestamp,event_type,detail");
      f.close();
    }
  }
  Serial.println("[LOG] LittleFS ready. Type LOG or CLEAR in Serial Monitor.");
}

void logEvent(const char* eventType, const String& detail) {
  String ts = getTimestampString();
  String safeDetail = detail;
  safeDetail.replace(",", ";");  // Keep CSV columns intact

  String line = ts + "," + String(eventType) + "," + safeDetail;
  Serial.print("[LOG] ");
  Serial.println(line);

  if (!fsReady) return;

  // Rotate file if it exceeds MAX_LOG_SIZE
  if (LittleFS.exists(LOG_FILE_PATH)) {
    File check = LittleFS.open(LOG_FILE_PATH, FILE_READ);
    if (check && check.size() >= MAX_LOG_SIZE) {
      check.close();
      LittleFS.remove(LOG_BACKUP_PATH);
      LittleFS.rename(LOG_FILE_PATH, LOG_BACKUP_PATH);
      File fresh = LittleFS.open(LOG_FILE_PATH, FILE_WRITE);
      if (fresh) {
        fresh.println("timestamp,event_type,detail");
        fresh.close();
      }
    } else if (check) {
      check.close();
    }
  }

  File f = LittleFS.open(LOG_FILE_PATH, FILE_APPEND);
  if (f) {
    f.println(line);
    f.close();
  }
}

void printEventLog() {
  if (!fsReady || !LittleFS.exists(LOG_FILE_PATH)) {
    Serial.println("[LOG] No log file found.");
    return;
  }
  Serial.println("\\n--- SAVED EVENT LOG (/events.csv) ---");
  File f = LittleFS.open(LOG_FILE_PATH, FILE_READ);
  while (f && f.available()) {
    Serial.write(f.read());
  }
  if (f) f.close();
  Serial.println("-------------------------------------\\n");
}

void clearEventLog() {
  if (!fsReady) return;
  LittleFS.remove(LOG_FILE_PATH);
  File f = LittleFS.open(LOG_FILE_PATH, FILE_WRITE);
  if (f) {
    f.println("timestamp,event_type,detail");
    f.close();
  }
  Serial.println("[LOG] Event log cleared.");
}

void processSerialCommands() {
  if (!Serial.available()) return;
  String cmd = Serial.readStringUntil('\\n');
  cmd.trim();
  cmd.toUpperCase();

  if (cmd == "LOG") {
    printEventLog();
  } else if (cmd == "CLEAR") {
    clearEventLog();
  }
}

// -------------------- Telegram Sender --------------------
bool sendTelegramAlert(const String& message) {
  if (WiFi.status() != WL_CONNECTED) {
    logEvent("TELEGRAM_OFFLINE", "Skipped send; local alarm active");
    return false;
  }

  WiFiClientSecure client;
  client.setInsecure();
  client.setTimeout(3000);

  HTTPClient http;
  http.setTimeout(3000);

  String url = "https://api.telegram.org/bot" + String(BOT_TOKEN) + "/sendMessage";
  if (!http.begin(client, url)) {
    logEvent("TELEGRAM_FAIL", "HTTP begin failed");
    return false;
  }

  http.addHeader("Content-Type", "application/json");
  String escaped = message;
  escaped.replace("\\\\", "\\\\\\\\");
  escaped.replace("\\"", "\\\\\\"");
  escaped.replace("\\n", "\\\\n");

  String payload = "{\\"chat_id\\":\\"" + String(CHAT_ID) + "\\",\\"text\\":\\"" + escaped + "\\"}";
  int httpCode = http.POST(payload);
  http.end();

  if (httpCode == 200) {
    logEvent("TELEGRAM_OK", "HTTP 200 delivered");
    return true;
  }

  logEvent("TELEGRAM_FAIL", "HTTP " + String(httpCode));
  return false;
}

const char* getStateName(uint8_t s) {
  switch (s) {
    case STATE_DISARMED:    return "DISARMED";
    case STATE_ARMED:       return "ARMED";
    case STATE_ENTRY_DELAY: return "ENTRY_DELAY";
    case STATE_ALARM:       return "ALARM";
    default:                return "UNKNOWN";
  }
}

void transitionTo(uint8_t nextState) {
  currentState = nextState;
  if (nextState == STATE_ENTRY_DELAY) {
    entryDelayStartMs = millis();
  }
  if (nextState == STATE_ALARM) {
    telegramPending = true;
  }
  if (nextState == STATE_DISARMED) {
    telegramPending = false;
  }

  logEvent(getStateName(currentState), "State transition");
}

void processReedSwitch() {
  bool eventOccurred = false;
  portENTER_CRITICAL(&reedMux);
  if (reedInterruptFlag) {
    reedInterruptFlag = false;
    eventOccurred = true;
  }
  portEXIT_CRITICAL(&reedMux);

  if (eventOccurred) {
    reedDebouncePending = true;
    lastReedEdgeMs = millis();
  }

  if (reedDebouncePending && (millis() - lastReedEdgeMs >= DEBOUNCE_MS)) {
    reedDebouncePending = false;
    bool nowOpen = (digitalRead(REED_PIN) == DOOR_OPEN_STATE);

    if (nowOpen != isDoorOpen) {
      isDoorOpen = nowOpen;
      logEvent(isDoorOpen ? "DOOR_OPEN" : "DOOR_CLOSE",
               String("During ") + getStateName(currentState));

      if (isDoorOpen && currentState == STATE_ARMED) {
        transitionTo(STATE_ENTRY_DELAY);
      }
    }
  }
}

void processArmButton() {
  int reading = digitalRead(BUTTON_PIN);
  if (reading != lastButtonReading) {
    lastButtonChangeMs = millis();
    lastButtonReading = reading;
  }

  if ((millis() - lastButtonChangeMs) >= DEBOUNCE_MS) {
    if (reading != stableButtonState) {
      stableButtonState = reading;

      if (stableButtonState == LOW) {
        if (currentState == STATE_DISARMED) {
          if (isDoorOpen) {
            logEvent("ARM_BLOCKED", "Door open when arm button pressed");
            chirpEndMs = millis() + 200;
          } else {
            chirpEndMs = millis() + 100;
            transitionTo(STATE_ARMED);
          }
        } else {
          transitionTo(STATE_DISARMED);
        }
      }
    }
  }
}

void maintainWifiAndNtp() {
  if (WiFi.status() == WL_CONNECTED) {
    if (!ntpConfigured) {
      configTime(GMT_OFFSET_SEC, DAYLIGHT_OFFSET_SEC, "pool.ntp.org", "time.nist.gov");
      ntpConfigured = true;
      Serial.print("[WIFI] Connected, IP: ");
      Serial.println(WiFi.localIP());
    }
    return;
  }

  ntpConfigured = false;
  if (millis() - lastWifiCheckMs >= WIFI_RETRY_MS) {
    lastWifiCheckMs = millis();
    WiFi.disconnect();
    WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  }
}

void updateStateMachineAndOutputs() {
  unsigned long now = millis();

  if (currentState == STATE_ENTRY_DELAY) {
    if (now - entryDelayStartMs >= ENTRY_DELAY_MS) {
      transitionTo(STATE_ALARM);
    }
  }

  switch (currentState) {
    case STATE_DISARMED:
      digitalWrite(GREEN_LED_PIN, HIGH);
      digitalWrite(RED_LED_PIN, LOW);
      digitalWrite(BUZZER_PIN, (now < chirpEndMs) ? HIGH : LOW);
      break;

    case STATE_ARMED:
      digitalWrite(GREEN_LED_PIN, LOW);
      digitalWrite(RED_LED_PIN, HIGH);
      digitalWrite(BUZZER_PIN, (now < chirpEndMs) ? HIGH : LOW);
      break;

    case STATE_ENTRY_DELAY: {
      digitalWrite(GREEN_LED_PIN, LOW);
      unsigned long elapsed = now - entryDelayStartMs;
      digitalWrite(RED_LED_PIN, ((elapsed % 500) < 250) ? HIGH : LOW);
      digitalWrite(BUZZER_PIN, ((elapsed % 1000) < 80) ? HIGH : LOW);
      break;
    }

    case STATE_ALARM: {
      digitalWrite(GREEN_LED_PIN, LOW);
      bool pulseOn = ((now % 450) < 300);
      digitalWrite(RED_LED_PIN, pulseOn ? HIGH : LOW);
      digitalWrite(BUZZER_PIN, pulseOn ? HIGH : LOW);

      if (telegramPending) {
        telegramPending = false;
        digitalWrite(RED_LED_PIN, HIGH);
        digitalWrite(BUZZER_PIN, HIGH);
        String msg = "ALERT: Door alarm triggered!\\nTime: " + getTimestampString();
        sendTelegramAlert(msg);
      }
      break;
    }
  }
}

void setup() {
  Serial.begin(115200);
  delay(200);
  Serial.println("\\n=== Smart Door Alert: Step 5 (Persistent Event Log) ===");

  pinMode(REED_PIN, INPUT_PULLUP);
  pinMode(BUTTON_PIN, INPUT_PULLUP);
  pinMode(BUZZER_PIN, OUTPUT);
  pinMode(RED_LED_PIN, OUTPUT);
  pinMode(GREEN_LED_PIN, OUTPUT);

  initEventLog();
  isDoorOpen = (digitalRead(REED_PIN) == DOOR_OPEN_STATE);

  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  unsigned long wifiStart = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - wifiStart < 4000) {
    delay(100);
  }
  maintainWifiAndNtp();

  logEvent("BOOT", isDoorOpen ? "Initial door OPEN" : "Initial door CLOSED");
  transitionTo(STATE_DISARMED);
  attachInterrupt(digitalPinToInterrupt(REED_PIN), handleReedInterrupt, CHANGE);
}

void loop() {
  processReedSwitch();
  processArmButton();
  updateStateMachineAndOutputs();
  maintainWifiAndNtp();
  processSerialCommands();
}`;

export const PROJECT_STEPS: ProjectStepItem[] = [
  {
    stepNumber: 1,
    title: 'Wiring Diagram & Pin Table',
    status: 'completed',
    summary: 'Breadboard layout with GPIOs 25, 26, 27, 32, 33 and 220 Ω current-limiting resistors.',
  },
  {
    stepNumber: 2,
    title: 'Basic Sketch: Reed -> Buzzer & LED',
    status: 'completed',
    summary: 'Interrupt-driven open/close detection with 50 ms non-blocking debounce.',
  },
  {
    stepNumber: 3,
    title: 'State Machine & Entry Delay',
    status: 'completed',
    summary: 'DISARMED -> ARMED -> ENTRY_DELAY -> ALARM controlled by GPIO 26 push button.',
  },
  {
    stepNumber: 4,
    title: 'Wi-Fi + Telegram Notification',
    status: 'completed',
    summary: 'Send timestamped HTTPS bot alert on ALARM while keeping local alarm offline-safe.',
  },
  {
    stepNumber: 5,
    title: 'Event Logging',
    status: 'completed',
    summary: 'Record timestamped open, arm, disarm, and alarm events in LittleFS flash.',
  },
  {
    stepNumber: 6,
    title: 'Testing Checklist',
    status: 'current',
    summary: 'Verify false alarm immunity, <2s response latency, and Wi-Fi dropout recovery.',
  },
  {
    stepNumber: 7,
    title: 'Report Outline & Viva Slides',
    status: 'upcoming',
    summary: 'Structured BSCS final report sections, architecture diagram notes, and defense slides.',
  },
];
