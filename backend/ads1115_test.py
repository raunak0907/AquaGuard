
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
        ADDRESS, 0x01,
        bytes([config >> 8, config & 0xFF])
    )

    time.sleep_ms(20)

    data = i2c.readfrom_mem(ADDRESS, 0x00, 2)
    raw = (data[0] << 8) | data[1]

    if raw & 0x8000:
        raw -= 65536

    voltage = raw * 4.096 / 32768
    return raw, voltage


def voltage_to_relative_index(voltage):
    if voltage <= 0.3308:
        return 0.0

    elif voltage <= 1.3455:
        return 49.24 * (voltage - 0.3308)

    elif voltage <= 1.9768:
        return 50 + 79.21 * (voltage - 1.3455)

    else:
        return 100.0


print("AquaGuard TDS Conversion System")

if ADDRESS not in i2c.scan():
    raise RuntimeError("ADS1115 not detected")

while True:
    readings = []

    for _ in range(10):
        raw, voltage = read_voltage(CHANNEL)
        readings.append(voltage)
        time.sleep_ms(300)

    average_voltage = sum(readings) / len(readings)
    index = voltage_to_relative_index(average_voltage)

    print("Voltage:", round(average_voltage, 4), "V")
    print("Relative TDS Index:", round(index, 2), "/100")
    print("--------------------------------")

    time.sleep(2)
