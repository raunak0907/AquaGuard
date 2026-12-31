
import network
import time

WIFI_SSID = "Airtel_Roushan9191"
WIFI_PASSWORD = "Barcelona@2026"

wlan = network.WLAN(network.STA_IF)
wlan.active(True)

if not wlan.isconnected():
    print("Connecting to Wi-Fi...")
    wlan.connect(WIFI_SSID, WIFI_PASSWORD)

    timeout = 20

    while not wlan.isconnected() and timeout > 0:
        print("Waiting...")
        time.sleep(1)
        timeout -= 1

if wlan.isconnected():
    print("Wi-Fi connected successfully")
    print("Network configuration:", wlan.ifconfig())
else:
    print("Wi-Fi connection failed")
