
from machine import Pin, I2C
import time

i2c = I2C(0, scl=Pin(9), sda=Pin(8), freq=100000)

ADDRESS = 0x48
CHANNEL = 2

def read_voltage():
    config = (
        0x8000
        | (0x4000 + (CHANNEL << 12))
        | 0x0200
        | 0x0100
        | 0x0080
        | 0x0003
    )

    i2c.writeto_mem(
        ADDRESS, 0x01,
        bytes([config >> 8, config & 0xFF])
    )

    time.sleep_ms(20)

    data = i2c.readfrom_mem(ADDRESS, 0x00, 2)
    raw = (data[0] << 8) | data[1]

    if raw & 0x8000:
        raw -= 65536

    return raw * 4.096 / 32768


def classify(voltage):
    if voltage > 0.88:
        return "CLEAR"
    elif voltage >= 0.60:
        return "CLOUDY"
    else:
        return "DIRTY"


if ADDRESS not in i2c.scan():
    raise RuntimeError("ADS1115 not detected")

print("AquaGuard - Turbidity Diagnostic")

while True:
    voltage = read_voltage()
    status = classify(voltage)

    print(
        "Voltage:", round(voltage, 4),
        "V | Classification:", status
    )

    time.sleep_ms(500)
