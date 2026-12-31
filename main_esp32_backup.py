
import time
import json
import sys
from machine import Pin
from neopixel import NeoPixel

DEVICE_ID = "AquaGuard-ESP32"
FIRMWARE_VERSION = "1.0.0"
SEND_INTERVAL = 2

led = NeoPixel(Pin(48, Pin.OUT), 1)
led[0] = (0, 20, 0)
led.write()

def send_message(message):
    print(json.dumps(message))

def heartbeat():
    send_message({
        "device": DEVICE_ID,
        "type": "heartbeat",
        "status": "online",
        "firmware": FIRMWARE_VERSION,
        "timestamp": time.ticks_ms()
    })

def main():
    send_message({
        "device": DEVICE_ID,
        "type": "device_info",
        "status": "ready",
        "firmware": FIRMWARE_VERSION,
        "platform": sys.platform
    })

    while True:
        heartbeat()
        time.sleep(SEND_INTERVAL)

try:
    main()
except KeyboardInterrupt:
    led[0] = (0, 0, 0)
    led.write()
    print('{"device":"AquaGuard-ESP32","type":"status","status":"stopped"}')
