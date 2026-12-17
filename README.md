# Smart Door Alert

An ESP32-based smart door alert. When the door opens, it alerts you right away with a buzzer, an LED and a Telegram notification.

## Features
- Detects when the door opens or closes using a reed switch
- Arm and disarm with a push button
- Entry delay, so you have time to disarm before the alarm sounds
- Buzzer and LED still work if Wi-Fi is down
- Telegram notification on your phone

## Hardware
- ESP32 board
- Magnetic reed switch
- Buzzer
- LEDs and resistors
- Push button
- Breadboard and jumper wires

## Setup
1. Install the ESP32 board package in the Arduino IDE.
2. Create a Telegram bot with @BotFather.
3. Add your Wi-Fi name, password, bot token and chat ID to the code.
4. Wire the circuit and upload the code to the ESP32.

## Future Work
- Camera snapshot (ESP32-CAM)
- Web dashboard
- RFID or keypad to disarm

## Author
Gayatri Devi - [@gaytridevisaroop2023-hue](https://github.com/gaytridevisaroop2023-hue)

