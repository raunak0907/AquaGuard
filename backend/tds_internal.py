
from machine import Pin, I2C
import time

i2c = I2C(0, scl=Pin(9), sda=Pin(8), freq=100000)

ADDRESS = 0x48
CHANNEL = 1

def read_voltage(channel):
    config = (
        0x8000
        | (0x4000 + (channel << 12))
        | 0x0200
        | 0x0100
        | 0x0080
        | 0x0003
    )

    i2c.writeto_mem(
        ADDRESS,
        0x01,
        bytes([config >> 8, config & 0xFF])
    )

    time.sleep_ms(20)

    data = i2c.readfrom_mem(ADDRESS, 0x00, 2)
    raw = (data[0] << 8) | data[1]

    if raw & 0x8000:
        raw -= 65536

    voltage = raw * 4.096 / 32768

    return raw, voltage

print("AquaGuard - Live TDS Voltage Test")

if ADDRESS not in i2c.scan():
    raise RuntimeError("ADS1115 not detected")

while True:
    raw, voltage = read_voltage(CHANNEL)

    print(
        "Raw:", raw,
        "| TDS Voltage:", round(voltage, 4), "V"
    )

    time.sleep(1)
