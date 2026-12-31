
import json
import os
import threading
import time
from datetime import datetime, timezone

import serial


class ESP32SerialManager:
    def __init__(self):
        self.port = os.getenv(
            "ESP32_SERIAL_PORT",
            "/dev/cu.usbmodem1234561"
        )
        self.baudrate = int(os.getenv("ESP32_BAUDRATE", "115200"))
        self.connected = False
        self.device_status = "disconnected"
        self.last_seen = None
        self.last_message = None
        self.device_info = None
        self.error = None
        self._serial = None
        self._thread = None
        self._stop_event = threading.Event()
        self._lock = threading.Lock()

    def start(self):
        if self._thread and self._thread.is_alive():
            return

        self._stop_event.clear()
        self._thread = threading.Thread(
            target=self._listen,
            daemon=True
        )
        self._thread.start()

    def stop(self):
        self._stop_event.set()

        if self._serial:
            try:
                self._serial.close()
            except serial.SerialException:
                pass

        if self._thread and self._thread.is_alive():
            self._thread.join(timeout=3)

        with self._lock:
            self.connected = False
            self.device_status = "disconnected"

    def _listen(self):
        while not self._stop_event.is_set():
            try:
                if not self._serial or not self._serial.is_open:
                    self._serial = serial.Serial(
                        self.port,
                        self.baudrate,
                        timeout=1
                    )

                    time.sleep(1)

                    with self._lock:
                        self.error = None

                line = self._serial.readline()

                if not line:
                    self._check_timeout()
                    continue

                message = json.loads(line.decode("utf-8").strip())

                if message.get("device") != "AquaGuard-ESP32":
                    continue

                now = datetime.now(timezone.utc).isoformat()

                with self._lock:
                    self.last_seen = now
                    self.last_message = message
                    self.connected = True
                    self.device_status = message.get(
                        "status", "online"
                    )
                    self.error = None

                    if message.get("type") == "device_info":
                        self.device_info = message

            except (serial.SerialException, OSError) as exc:
                self._disconnect(str(exc))

            except (json.JSONDecodeError, UnicodeDecodeError):
                continue

            except Exception as exc:
                self._disconnect(str(exc))

            if not self._stop_event.is_set():
                if not self.connected:
                    time.sleep(2)

    def _check_timeout(self):
        with self._lock:
            if self.last_seen:
                last = datetime.fromisoformat(self.last_seen)
                elapsed = (
                    datetime.now(timezone.utc) - last
                ).total_seconds()

                if elapsed > 8:
                    self.connected = False
                    self.device_status = "offline"

    def _disconnect(self, error):
        if self._serial:
            try:
                self._serial.close()
            except serial.SerialException:
                pass

        self._serial = None

        with self._lock:
            self.connected = False
            self.device_status = "disconnected"
            self.error = error

    def get_status(self):
        with self._lock:
            return {
                "connected": self.connected,
                "status": self.device_status,
                "port": self.port,
                "last_seen": self.last_seen,
                "last_message": self.last_message,
                "device_info": self.device_info,
                "error": self.error
            }


esp32_manager = ESP32SerialManager()
