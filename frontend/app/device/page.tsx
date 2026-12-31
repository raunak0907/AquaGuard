
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  CheckCircle2,
  Cpu,
  Database,
  Play,
  Radio,
  RefreshCw,
  Square,
  Usb,
  Wifi,
  WifiOff,
  Waves,
  Droplets,
  Thermometer,
  AlertTriangle,
} from "lucide-react";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

type ReadingResponse = {
  id: number;
  ph: number;
  tds: number;
  turbidity: number;
  temperature: number;
  anomaly_status: string;
  anomaly_score: number;
  bis_status: string;
  created_at: string;
};

type SensorValues = {
  pH: number;
  TDS: number;
  Turbidity: number;
  Temperature: number;
};

export default function DevicePage() {
  const [apiConnected, setApiConnected] = useState(false);
  const [demoRunning, setDemoRunning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [transport, setTransport] = useState("none");
  const [latest, setLatest] = useState<ReadingResponse | null>(null);
  const [message, setMessage] = useState("ESP32-S3 is not connected.");
  const [error, setError] = useState("");
  const [savedCount, setSavedCount] = useState(0);

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const savingRef = useRef(false);

  const checkApi = useCallback(async () => {
    try {
      const response = await fetch(`${API_URL}/health`, {
        cache: "no-store",
      });

      if (!response.ok) {
        throw new Error("API unavailable");
      }

      setApiConnected(true);
      setError("");
    } catch {
      setApiConnected(false);
      setError("FastAPI is unavailable. Start the backend server.");
    }
  }, []);

  useEffect(() => {
    checkApi();
    const timer = setInterval(checkApi, 10000);

    return () => clearInterval(timer);
  }, [checkApi]);

  const generateDemoReading = (): SensorValues => ({
    pH: Number((6.8 + Math.random() * 1.2).toFixed(2)),
    TDS: Number((100 + Math.random() * 300).toFixed(1)),
    Turbidity: Number((0.5 + Math.random() * 4).toFixed(2)),
    Temperature: Number((22 + Math.random() * 7).toFixed(2)),
  });

  const submitReading = useCallback(async () => {
    if (savingRef.current) return;

    savingRef.current = true;
    setSaving(true);

    try {
      const values = generateDemoReading();

      const response = await fetch(`${API_URL}/readings`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(values),
      });

      if (!response.ok) {
        const details = await response.text();
        throw new Error(`Reading submission failed: ${details}`);
      }

      const result: ReadingResponse = await response.json();

      setLatest(result);
      setSavedCount((count) => count + 1);
      setMessage("Demo reading successfully processed and saved.");
      setError("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save reading."
      );
      setDemoRunning(false);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }, []);

  const startDemo = async () => {
    if (!apiConnected) {
      setError("Connect to the FastAPI backend before starting simulation.");
      return;
    }

    setTransport("demo");
    setDemoRunning(true);
    setMessage("Demo simulation is starting.");
    setError("");

    await submitReading();
  };

  useEffect(() => {
    if (!demoRunning) {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      return;
    }

    intervalRef.current = setInterval(() => {
      submitReading();
    }, 5000);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [demoRunning, submitReading]);

  const stopDemo = () => {
    setDemoRunning(false);
    setTransport("none");
    setMessage("Demo simulation stopped.");
  };

  const connectUSB = async () => {
    if (!("serial" in navigator)) {
      setError(
        "Web Serial is not supported in this browser. Use a compatible Chrome or Edge browser."
      );
      return;
    }

    try {
      const serial = (navigator as Navigator & {
        serial: {
          requestPort: () => Promise<unknown>;
        };
      }).serial;

      await serial.requestPort();

      setMessage(
        "USB port selected. ESP32 firmware and incoming sensor messages have not yet been verified."
      );
      setTransport("usb-selected");
      setError("");
    } catch {
      setMessage("USB connection was cancelled or unavailable.");
    }
  };

  const [wifiUrl, setWifiUrl] = useState("");
  const [mqttBroker, setMqttBroker] = useState("");

  return (
    <main className="min-h-screen bg-[#f5f8fa] text-slate-900">
      <header className="border-b border-slate-200 bg-white px-6 py-5">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="rounded-lg border border-slate-200 p-2 hover:bg-slate-50"
            >
              <ArrowLeft size={19} />
            </Link>

            <div className="rounded-xl bg-teal-50 p-2.5 text-teal-700">
              <Droplets size={25} />
            </div>

            <div>
              <h1 className="text-xl font-bold">AquaGuard</h1>
              <p className="text-xs text-slate-500">
                Device Management
              </p>
            </div>
          </div>

          <Link
            href="/analytics"
            className="text-sm font-medium text-teal-700 hover:underline"
          >
            Historical Analytics
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-7xl space-y-6 p-6 lg:p-9">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="rounded-xl bg-teal-50 p-3 text-teal-700">
                <Cpu size={28} />
              </div>

              <div>
                <h2 className="text-xl font-semibold">
                  AquaGuard Node 01
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  ESP32-S3 · Four sensor channels
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-800">
              <WifiOff size={15} />
              ESP32 Not Connected
            </div>
          </div>

          <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-semibold">Backend Connection</h3>

              <span
                className={`rounded-full px-3 py-1 text-xs ${
                  apiConnected
                    ? "bg-emerald-100 text-emerald-700"
                    : "bg-red-100 text-red-700"
                }`}
              >
                {apiConnected ? "API Online" : "API Offline"}
              </span>
            </div>

            <p className="mt-2 text-sm text-slate-600">
              {apiConnected
                ? "FastAPI is reachable. The backend is ready to receive sensor readings."
                : "FastAPI is not responding. Start your backend server."}
            </p>

            <button
              onClick={checkApi}
              className="mt-4 flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm hover:bg-slate-100"
            >
              <RefreshCw size={15} />
              Check backend
            </button>
          </div>
        </section>

        <section>
          <div className="mb-4">
            <h2 className="text-lg font-semibold">
              Choose Device Connection Method
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Hardware is optional during the current development phase.
            </p>
          </div>

          <div className="grid gap-5 lg:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-3">
                <Usb className="text-teal-700" size={23} />
                <h3 className="font-semibold">USB Serial</h3>
              </div>

              <p className="mt-3 min-h-12 text-sm text-slate-500">
                Select the ESP32 serial port through your browser.
              </p>

              <button
                onClick={connectUSB}
                className="mt-4 w-full rounded-lg bg-teal-700 px-4 py-3 text-sm font-medium text-white hover:bg-teal-800"
              >
                Select USB Device
              </button>

              <p className="mt-3 text-xs text-slate-400">
                Requires compatible Chrome or Edge and device firmware.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-3">
                <Wifi className="text-teal-700" size={23} />
                <h3 className="font-semibold">Wi-Fi HTTP</h3>
              </div>

              <p className="mt-3 min-h-12 text-sm text-slate-500">
                Configure the ESP32 status endpoint on your local network.
              </p>

              <input
                value={wifiUrl}
                onChange={(event) => setWifiUrl(event.target.value)}
                placeholder="http://192.168.1.50/status"
                className="mt-4 w-full rounded-lg border border-slate-300 px-3 py-3 text-sm outline-none focus:border-teal-600"
              />

              <button
                onClick={() =>
                  setMessage(
                    "Wi-Fi endpoint saved for configuration. Device verification will be implemented with the ESP32 firmware."
                  )
                }
                className="mt-3 w-full rounded-lg border border-teal-700 px-4 py-3 text-sm font-medium text-teal-800 hover:bg-teal-50"
              >
                Save Wi-Fi Endpoint
              </button>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-3">
                <Radio className="text-teal-700" size={23} />
                <h3 className="font-semibold">MQTT Broker</h3>
              </div>

              <p className="mt-3 min-h-12 text-sm text-slate-500">
                Configure an MQTT broker for ESP32 sensor messages.
              </p>

              <input
                value={mqttBroker}
                onChange={(event) => setMqttBroker(event.target.value)}
                placeholder="mqtt://broker-address:1883"
                className="mt-4 w-full rounded-lg border border-slate-300 px-3 py-3 text-sm outline-none focus:border-teal-600"
              />

              <button
                onClick={() =>
                  setMessage(
                    "MQTT broker address saved for configuration. Broker authentication and subscription will be implemented next."
                  )
                }
                className="mt-3 w-full rounded-lg border border-teal-700 px-4 py-3 text-sm font-medium text-teal-800 hover:bg-teal-50"
              >
                Save MQTT Broker
              </button>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-teal-200 bg-teal-50 p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-teal-800">
                <Activity size={21} />
                <h2 className="text-lg font-semibold">
                  Hardware Simulation Mode
                </h2>
              </div>

              <p className="mt-2 max-w-2xl text-sm text-slate-600">
                Generate clearly labelled simulated readings and send them
                through your actual FastAPI, ML and PostgreSQL pipeline.
                This does not represent physical sensor measurements.
              </p>
            </div>

            <span className="rounded-full border border-teal-200 bg-white px-3 py-1 text-xs font-medium text-teal-800">
              DEMO MODE
            </span>
          </div>

          <div className="mt-5 flex flex-wrap gap-3">
            <button
              onClick={startDemo}
              disabled={!apiConnected || demoRunning || saving}
              className="flex items-center gap-2 rounded-lg bg-teal-700 px-5 py-3 text-sm font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Play size={16} />
              Start Simulation
            </button>

            <button
              onClick={stopDemo}
              disabled={!demoRunning}
              className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Square size={15} />
              Stop Simulation
            </button>
          </div>

          <p className="mt-4 text-sm text-slate-600">
            {demoRunning
              ? "Simulation running. A new reading is submitted every five seconds."
              : message}
          </p>

          {error && (
            <div className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              <AlertTriangle size={17} />
              {error}
            </div>
          )}
        </section>

        <section className="grid gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-2">
              <Database className="text-teal-700" size={20} />
              <h3 className="font-semibold">Simulation Statistics</h3>
            </div>

            <p className="mt-5 text-3xl font-bold">{savedCount}</p>
            <p className="mt-1 text-sm text-slate-500">
              Readings saved during this session
            </p>

            <p className="mt-4 text-xs text-slate-400">
              Each successful submission is processed by your backend.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="text-teal-700" size={20} />
              <h3 className="font-semibold">Latest Processed Reading</h3>
            </div>

            {latest ? (
              <div className="mt-4 grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-slate-500">pH</p>
                  <p className="text-xl font-semibold">{latest.ph}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">TDS</p>
                  <p className="text-xl font-semibold">{latest.tds}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Turbidity</p>
                  <p className="text-xl font-semibold">{latest.turbidity}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Temperature</p>
                  <p className="text-xl font-semibold">
                    {latest.temperature}°C
                  </p>
                </div>

                <div className="col-span-2 border-t border-slate-100 pt-3">
                  <p className="text-xs text-slate-500">ML Anomaly Status</p>
                  <p className="mt-1 font-semibold">
                    {latest.anomaly_status}
                  </p>
                  <p className="mt-2 text-xs text-slate-500">
                    BIS: {latest.bis_status}
                  </p>
                </div>
              </div>
            ) : (
              <p className="mt-5 text-sm text-slate-500">
                No reading processed yet. Start simulation to test the pipeline.
              </p>
            )}
          </div>
        </section>

        <footer className="border-t border-slate-200 py-5 text-center text-xs text-slate-500">
          AquaGuard · ESP32-S3 Device Management · Hardware-independent development
        </footer>
      </div>
    </main>
  );
}
