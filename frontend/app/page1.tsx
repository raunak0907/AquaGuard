
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Database,
  Droplets,
  Gauge,
  RefreshCw,
  Thermometer,
  Waves,
  Wifi,
  WifiOff,
  Cpu,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ||
  (typeof window !== "undefined"
    ? `http://${window.location.hostname}:8000`
    : "http://127.0.0.1:8000");

type SensorAssessment = {
  value: number | null;
  unit: string;
  status: string;
  acceptable_range?: string | null;
  permissible_range?: string | null;
  note?: string;
};

type WaterQualityIndex = {
  value: number;
  classification: string;
  method: string;
  parameters_used: string[];
  parameters_excluded: string[];
  parameter_ratings: Record<string, number>;
  parameter_weights: Record<string, number>;
  limitations: string[];
};

type WQIPrediction = {
  predicted_wqi: number;
  predicted_classification: string;
  reference_wqi: number;
  reference_classification: string;
  model: string;
  parameters_used: string[];
};

type Reading = {
  id: number;
  ph: number | null;
  tds: number | null;
  turbidity: number | null;
  turbidity_voltage: number | null;
  turbidity_status: "CLEAR" | "CLOUDY" | "DIRTY" | null;
  temperature: number | null;
  anomaly_status: string | null;
  anomaly_score: number | null;
  bis_status: string | null;
  created_at: string;
  sensor_assessment?: Record<string, SensorAssessment>;
  water_quality_index?: WaterQualityIndex | null;
};

type DeviceStatus = {
  connected: boolean;
  status: string;
  port: string;
  last_seen: string | null;
  last_message: Record<string, unknown> | null;
  device_info: Record<string, unknown> | null;
  error: string | null;
};

export default function Home() {
  const [readings, setReadings] = useState<Reading[]>([]);
  const [apiConnected, setApiConnected] = useState(false);
  const [deviceStatus, setDeviceStatus] = useState<DeviceStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [wqiPrediction, setWqiPrediction] = useState<WQIPrediction | null>(null);
  const [wqiPredictionError, setWqiPredictionError] = useState("");
  const fetchReadings = useCallback(async () => {
    try {
      const response = await fetch(`${API_URL}/readings?limit=100`, {
        cache: "no-store",
      });

      if (!response.ok) {
        throw new Error(`API returned ${response.status}`);
      }

      const data: Reading[] = await response.json();

      setReadings(data);
      setApiConnected(true);
      setError("");
    } catch {
      setApiConnected(false);
      setError("Unable to connect to AquaGuard API.");
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchDeviceStatus = useCallback(async () => {
    try {
      const response = await fetch(`${API_URL}/device/status`, {
        cache: "no-store",
      });
      if (!response.ok) throw new Error(`Device status returned ${response.status}`);

      const payload: { success: boolean; device: DeviceStatus } = await response.json();
      setDeviceStatus(payload.device);
    } catch {
      setDeviceStatus(null);
    }
  }, []);

  const checkBackend = useCallback(async () => {
    try {
      const response = await fetch(`${API_URL}/health`, {
        cache: "no-store",
      });

      if (!response.ok) throw new Error("Backend unavailable");

      setApiConnected(true);
      setError("");
      await Promise.all([fetchReadings(), fetchDeviceStatus()]);
    } catch {
      setApiConnected(false);
      setDeviceStatus(null);
      setError("FastAPI backend is offline.");
    }
  }, [fetchReadings, fetchDeviceStatus]);

  useEffect(() => {
    checkBackend();
    const timer = setInterval(checkBackend, 5000);
    const deviceTimer = setInterval(fetchDeviceStatus, 5000);
    return () => {
      clearInterval(timer);
      clearInterval(deviceTimer);
    };
  }, [checkBackend, fetchDeviceStatus]);

  const latest = readings[0];

  useEffect(() => {
    if (!latest || latest.ph == null || latest.tds == null) {
      setWqiPrediction(null);
      return;
    }

    const controller = new AbortController();

    const fetchWqiPrediction = async () => {
      try {
        setWqiPredictionError("");

        const response = await fetch(`${API_URL}/wqi/predict`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            pH: latest.ph,
            TDS: latest.tds,
          }),
          cache: "no-store",
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(`WQI prediction returned ${response.status}`);
        }

        const payload: { success: boolean; result: WQIPrediction } =
          await response.json();

        setWqiPrediction(payload.result);
      } catch (predictionError) {
        if (
          predictionError instanceof Error &&
          predictionError.name === "AbortError"
        ) {
          return;
        }

        setWqiPrediction(null);
        setWqiPredictionError("Unable to retrieve ML WQI prediction.");
      }
    };

    fetchWqiPrediction();

    return () => controller.abort();
  }, [latest?.id, latest?.ph, latest?.tds]);

  const chartData = useMemo(
    () =>
      [...readings].reverse().map((reading) => ({
        time: new Date(reading.created_at).toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
        pH: reading.ph,
        TDS: reading.tds,
        Turbidity: reading.turbidity_voltage,
        Temperature: reading.temperature,
        WQI: reading.water_quality_index?.value ?? null,
      })),
    [readings]
  );

  const anomalyCount = readings.filter(
    (reading) => reading.anomaly_status?.toLowerCase() === "anomaly"
  ).length;

  const violationCount = readings.filter((reading) =>
    reading.bis_status?.toLowerCase().includes("exceeds")
  ).length;

  const formatValue = (value: number | null | undefined, digits = 2) =>
    value == null ? "--" : value.toFixed(digits);

  const wqi = latest?.water_quality_index;
  const wqiDisplayLabel = wqi
    ? wqi.value > 100
      ? "High screening concern"
      : wqi.value > 75
        ? "Elevated screening concern"
        : wqi.classification
    : "Awaiting reading";
  const wqiTone = !wqi
    ? "text-slate-400"
    : wqi.value > 100
      ? "text-red-300"
      : wqi.value > 75
        ? "text-amber-300"
        : wqi.value > 50
          ? "text-yellow-300"
          : "text-emerald-300";

  const latestReadingAge = latest
    ? Date.now() - new Date(latest.created_at).getTime()
    : Number.POSITIVE_INFINITY;
  const wifiConnected = Number.isFinite(latestReadingAge) && latestReadingAge >= 0 && latestReadingAge <= 30000;
  const usbConnected = Boolean(deviceStatus?.connected);
  const hardwareConnected = wifiConnected || usbConnected;
  const connectionLabel = usbConnected && wifiConnected
    ? "ESP32 Connected · USB + Wi-Fi"
    : usbConnected
      ? "ESP32 Connected · USB"
      : wifiConnected
        ? "ESP32 Connected · Wi-Fi"
        : "ESP32 Disconnected";
  const connectionDetail = usbConnected
    ? `USB serial${deviceStatus?.port ? ` · ${deviceStatus.port}` : ""}`
    : wifiConnected
      ? `Wi-Fi HTTP · Last sensor packet ${Math.max(0, Math.floor(latestReadingAge / 1000))} seconds ago`
      : "No recent sensor data received over Wi-Fi or USB.";

  return (
    <main className="min-h-screen bg-[#080d18] text-white">
      <aside className="fixed left-0 top-0 z-10 hidden h-screen w-64 border-r border-white/10 bg-[#0c1423] p-6 lg:block">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-cyan-400/15 p-2.5 text-cyan-400">
            <Droplets size={25} />
          </div>
          <div>
            <h1 className="text-xl font-bold">AquaGuard</h1>
            <p className="text-xs text-slate-500">Water Intelligence</p>
          </div>
        </div>

        <nav className="mt-12 space-y-3">
          <a href="/" className="sidebar-active">
            <Gauge size={18} /> Dashboard
          </a>
          <a href="#device" className="sidebar-item">
            <Cpu size={18} /> Device Management
          </a>
          <a href="#analytics" className="sidebar-item">
            <Activity size={18} /> Sensor Analytics
          </a>
          <a href="#ml" className="sidebar-item">
            <ShieldCheck size={18} /> ML Monitoring
          </a>
          <a href="#history" className="sidebar-item">
            <Database size={18} /> Reading History
          </a>
        </nav>

        <div className="absolute bottom-7 left-6 right-6 rounded-xl border border-white/10 bg-white/[0.03] p-4">
          <p className="text-xs text-slate-400">BACKEND STATUS</p>
          <div className="mt-3 flex items-center gap-2">
            <span className={`h-2 w-2 rounded-full ${apiConnected ? "bg-emerald-400" : "bg-red-400"}`} />
            <span className="text-sm">{apiConnected ? "API Connected" : "API Offline"}</span>
          </div>
          <p className="mt-2 text-xs text-slate-500">AquaGuard v1.0.0</p>
        </div>
      </aside>

      <section className="lg:ml-64">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 px-6 py-5 lg:px-9">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-cyan-400">
              IoT Water Quality Intelligence
            </p>
            <h2 className="mt-1 text-2xl font-semibold">
              Monitoring Dashboard
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Device connectivity, sensor intelligence and water assessment
            </p>
          </div>

          <div className="flex items-center gap-3">
            <span className={`flex items-center gap-2 rounded-full border px-4 py-2 text-sm ${apiConnected ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300" : "border-red-500/30 bg-red-500/10 text-red-300"}`}>
              {apiConnected ? <Wifi size={16} /> : <WifiOff size={16} />}
              {apiConnected ? "Backend Online" : "Backend Offline"}
            </span>

            <button onClick={checkBackend} className="rounded-xl border border-white/10 bg-white/[0.05] p-2.5 text-slate-300 hover:bg-white/10" aria-label="Refresh">
              <RefreshCw size={18} />
            </button>
          </div>
        </header>

        <div className="space-y-8 p-6 lg:p-9">
          {error && (
            <div className="flex items-center gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
              <AlertTriangle size={18} />
              {error}
            </div>
          )}

          <section id="device" className="dashboard-panel space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-cyan-400">
                  <Cpu size={20} />
                  <span className="text-xs font-semibold uppercase tracking-widest">
                    Device Connection
                  </span>
                </div>
                <h3 className="mt-2 text-xl font-semibold">ESP32-S3 Controller</h3>
                <p className="mt-1 text-sm text-slate-400">
                  Live hardware connection status based on recent sensor packets or USB serial heartbeat.
                </p>
              </div>

              <span className={`flex items-center gap-2 rounded-full border px-4 py-2 text-sm ${hardwareConnected ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300" : "border-red-500/30 bg-red-500/10 text-red-300"}`}>
                {hardwareConnected ? <Wifi size={15} /> : <WifiOff size={15} />}
                {connectionLabel}
              </span>
            </div>

            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-white">Active Connection</p>
                  <p className="mt-1 text-xs text-slate-400">{connectionDetail}</p>
                  {latest && (
                    <p className="mt-2 text-xs text-slate-500">
                      Latest database reading: #{latest.id} · {new Date(latest.created_at).toLocaleTimeString()}
                    </p>
                  )}
                </div>
                <span className={`rounded-full px-3 py-1 text-xs ${hardwareConnected ? "bg-emerald-500/10 text-emerald-300" : "bg-slate-500/10 text-slate-400"}`}>
                  {hardwareConnected ? "LIVE" : "OFFLINE"}
                </span>
              </div>
            </div>
          </section>

          <section className="space-y-4">
            <div>
              <h3 className="text-lg font-semibold">Sensor Overview</h3>
              <p className="mt-1 text-sm text-slate-500">
                Latest readings from the connected data pipeline
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <SensorCard title="pH Level" value={formatValue(latest?.ph)} unit="pH" icon={Droplets} description="Direct pH sensor reading" />
              <SensorCard title="TDS" value={formatValue(latest?.tds, 1)} unit="mg/L" icon={Waves} description="Direct TDS sensor reading" />
              <div className="sensor-card">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-400">Turbidity Classification</span>
                  <div className="icon-box"><Activity size={19} /></div>
                </div>
                <div className="mt-5 flex items-baseline gap-2">
                  <span className={`text-2xl font-semibold ${
                    latest?.turbidity_status === "CLEAR" ? "text-emerald-300" :
                    latest?.turbidity_status === "CLOUDY" ? "text-amber-300" :
                    latest?.turbidity_status === "DIRTY" ? "text-red-300" : "text-slate-400"
                  }`}>
                    {latest?.turbidity_status ?? "--"}
                  </span>
                </div>
                <p className="mt-3 text-xs text-slate-500">Voltage-based prototype classification</p>
                <p className="mt-2 text-xs text-slate-500">Raw voltage: {latest?.turbidity_voltage == null ? "--" : `${latest.turbidity_voltage.toFixed(3)} V`}</p>
              </div>
              <SensorCard title="Temperature" value={formatValue(latest?.temperature)} unit="°C" icon={Thermometer} description="Direct DS18B20 reading" />
            </div>
            <p className="text-xs text-amber-300/80">
              Bench-test readings: sensors are currently being checked outside water. Turbidity labels are prototype voltage classifications, not confirmed water clarity or NTU measurements.
            </p>

          </section>

          <section id="wqi" className="grid gap-4 xl:grid-cols-[0.9fr_1.1fr]">
            <div className="status-card">
              <div className="flex items-center justify-between">
                <p className="text-sm text-slate-400">Live ML Water Quality Index</p>
                <Droplets className="text-cyan-400" size={20} />
              </div>
              <div className="mt-4 flex items-end gap-3">
                <p className="text-4xl font-semibold tabular-nums">
                  {wqiPrediction ? wqiPrediction.predicted_wqi.toFixed(2) : "--"}
                </p>
                <span className="pb-1 text-xs text-slate-500">Predicted WQI</span>
              </div>
              <p className="mt-3 text-lg font-semibold text-emerald-300">
                {wqiPrediction?.predicted_classification ?? "Awaiting prediction"}
              </p>
              <p className="mt-2 text-xs text-slate-500">
                Random Forest prediction using pH and TDS
              </p>
              {wqiPredictionError && (
                <p className="mt-2 text-xs text-amber-300">{wqiPredictionError}</p>
              )}
            </div>

            <div className="status-card">
              <div className="flex items-center justify-between">
                <p className="text-sm text-slate-400">Mathematical Reference WQI</p>
                <Activity className="text-cyan-400" size={20} />
              </div>
              <div className="mt-4 flex items-end gap-3">
                <p className="text-4xl font-semibold tabular-nums">
                  {wqiPrediction
                    ? wqiPrediction.reference_wqi.toFixed(2)
                    : wqi
                      ? wqi.value.toFixed(2)
                      : "--"}
                </p>
                <span className="pb-1 text-xs text-slate-500">Formula WQI</span>
              </div>
              <p className="mt-3 text-lg font-semibold text-cyan-300">
                {wqiPrediction?.reference_classification ?? wqi?.classification ?? "Awaiting reading"}
              </p>
              <p className="mt-2 text-xs text-slate-500">
                Two-parameter formula · pH 50% · TDS 50%
              </p>
              {wqiPrediction && (
                <p className="mt-2 text-xs text-slate-400">
                  Prediction difference:{" "}
                  {Math.abs(
                    wqiPrediction.predicted_wqi - wqiPrediction.reference_wqi
                  ).toFixed(2)}
                </p>
              )}
            </div>

            <div className="xl:col-span-2 rounded-xl border border-amber-500/20 bg-amber-500/[0.06] p-4 text-xs leading-5 text-amber-200/80">
              This is a custom indicative index calculated from pH and TDS only.
              It does not test microbiological contamination or unmeasured chemicals
              and cannot independently certify drinking-water safety.
            </div>
          </section>

          <section id="ml" className="grid gap-4 md:grid-cols-3">
            <div className="status-card">
              <div className="flex items-center justify-between">
                <p className="text-sm text-slate-400">WQI Model</p>
                <ShieldCheck className="text-cyan-400" size={20} />
              </div>
              <p className="mt-4 text-xl font-semibold text-emerald-300">
                {wqiPrediction ? "Prediction Active" : "Waiting for data"}
              </p>
              <p className="mt-2 text-xs text-slate-500">
                Random Forest · pH and TDS
              </p>
            </div>

            <div className="status-card">
              <div className="flex items-center justify-between">
                <p className="text-sm text-slate-400">Model vs Formula</p>
                <Activity className="text-cyan-400" size={20} />
              </div>
              <p className="mt-4 text-2xl font-semibold">
                {wqiPrediction
                  ? Math.abs(
                      wqiPrediction.predicted_wqi - wqiPrediction.reference_wqi
                    ).toFixed(2)
                  : "--"}
              </p>
              <p className="mt-2 text-xs text-slate-500">
                Absolute difference in WQI points
              </p>
            </div>

            <div className="status-card">
              <div className="flex items-center justify-between">
                <p className="text-sm text-slate-400">Stored Readings</p>
                <Database className="text-cyan-400" size={20} />
              </div>
              <p className="mt-4 text-3xl font-semibold">{readings.length}</p>
              <p className="mt-2 text-xs text-slate-500">
                Latest {readings.length} PostgreSQL records
              </p>
            </div>
          </section>

          <section id="analytics" className="space-y-4">
            <div>
              <h3 className="text-lg font-semibold">Recorded Sensor Analytics</h3>
              <p className="mt-1 text-sm text-slate-500">
                Recent parameter trends retrieved from PostgreSQL (up to 100 readings)
              </p>
            </div>

            <div className="grid gap-4 xl:grid-cols-2">
              <TrendChart title="pH Trend" data={chartData} dataKey="pH" color="#22d3ee" />
              <TrendChart title="TDS Trend" data={chartData} dataKey="TDS" color="#a78bfa" />
              <TrendChart title="Turbidity Voltage Trend" data={chartData} dataKey="Turbidity" color="#f59e0b" />
              <TrendChart title="Temperature Trend" data={chartData} dataKey="Temperature" color="#34d399" />
              <TrendChart title="Recorded WQI Trend" data={chartData} dataKey="WQI" color="#fb7185" />
            </div>
          </section>

          <section id="history" className="dashboard-panel">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h3 className="font-semibold">Recent Water Readings</h3>
                <p className="mt-1 text-xs text-slate-500">PostgreSQL records</p>
              </div>
              <TrendingUp size={20} className="text-cyan-400" />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="border-b border-white/10 text-xs text-slate-500">
                  <tr>
                    <th className="px-3 py-3">ID</th>
                    <th className="px-3 py-3">pH</th>
                    <th className="px-3 py-3">TDS</th>
                    <th className="px-3 py-3">Turbidity Status / Voltage</th>
                    <th className="px-3 py-3">Temperature</th>
                    <th className="px-3 py-3">Anomaly</th>
                    <th className="px-3 py-3">BIS Status</th>
                  </tr>
                </thead>
                <tbody>
                  {readings.map((reading) => (
                    <tr key={reading.id} className="border-b border-white/5 text-slate-300">
                      <td className="px-3 py-4">#{reading.id}</td>
                      <td className="px-3 py-4">{reading.ph}</td>
                      <td className="px-3 py-4">{reading.tds}</td>
                      <td className="px-3 py-4">{reading.turbidity_status ?? "--"}{reading.turbidity_voltage == null ? "" : ` · ${reading.turbidity_voltage.toFixed(3)} V`}</td>
                      <td className="px-3 py-4">{reading.temperature}°C</td>
                      <td className="px-3 py-4">{reading.anomaly_status ?? "Not evaluated"}</td>
                      <td className="px-3 py-4 text-xs">{reading.bis_status ?? "Not evaluated"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {!loading && readings.length === 0 && (
                <p className="py-8 text-center text-sm text-slate-500">
                  No readings available.
                </p>
              )}
            </div>
          </section>

          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5 text-xs text-slate-500">
            <span>AquaGuard · IoT Water Quality Intelligence</span>
            <span className="flex items-center gap-2">
              <CheckCircle2 size={14} className={apiConnected ? "text-emerald-400" : "text-red-400"} />
              {apiConnected ? "FastAPI connected" : "Waiting for backend"}
            </span>
            <span>Last received: {latest?.created_at ? new Date(latest.created_at).toLocaleTimeString() : "--"}</span>
          </footer>
        </div>
      </section>
    </main>
  );
}

function SensorCard({
  title,
  value,
  unit,
  icon: Icon,
  description,
  assessment,
}: {
  title: string;
  value: string;
  unit: string;
  icon: typeof Activity;
  description: string;
  assessment?: SensorAssessment;
}) {
  return (
    <div className="sensor-card">
      <div className="flex items-center justify-between">
        <span className="text-sm text-slate-400">{title}</span>
        <div className="icon-box"><Icon size={19} /></div>
      </div>
      <div className="mt-5 flex items-baseline gap-2">
        <span className="text-3xl font-semibold text-white">{value}</span>
        <span className="text-sm text-slate-400">{unit}</span>
      </div>
      <p className="mt-3 text-xs text-slate-500">{description}</p>
      {assessment && (
        <div className="mt-3 border-t border-white/10 pt-3">
          <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-medium ${
            assessment.status === "Acceptable"
              ? "bg-emerald-500/10 text-emerald-300"
              : assessment.status === "Permissible"
                ? "bg-amber-500/10 text-amber-300"
                : assessment.status === "Monitoring only"
                  ? "bg-cyan-500/10 text-cyan-300"
                  : "bg-red-500/10 text-red-300"
          }`}>
            {assessment.status}
          </span>
          <p className="mt-2 text-[11px] text-slate-500">
            {assessment.acceptable_range ? `Acceptable: ${assessment.acceptable_range}` : assessment.note || "Assessment threshold not configured"}
          </p>
        </div>
      )}
    </div>
  );
}

function TrendChart({
  title,
  data,
  dataKey,
  color,
}: {
  title: string;
  data: { time: string; pH: number | null; TDS: number | null; Turbidity: number | null; Temperature: number | null; WQI: number | null }[];
  dataKey: "pH" | "TDS" | "Turbidity" | "Temperature" | "WQI";
  color: string;
}) {
  return (
    <div className="dashboard-panel">
      <h3 className="mb-5 font-semibold">{title}</h3>
      <div className="h-64">
        {data.length > 0 ? (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data}>
              <defs>
                <linearGradient id={`gradient-${dataKey}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={color} stopOpacity={0.3} />
                  <stop offset="95%" stopColor={color} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#263244" strokeDasharray="3 3" />
              <XAxis dataKey="time" stroke="#64748b" fontSize={11} />
              <YAxis stroke="#64748b" fontSize={11} domain={["auto", "auto"]} />
              <Tooltip contentStyle={{ background: "#111c2e", border: "1px solid #334155", borderRadius: 12, color: "#fff" }} />
              <Area type="monotone" dataKey={dataKey} stroke={color} strokeWidth={2.5} fill={`url(#gradient-${dataKey})`} />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-slate-500">
            {loadingText()}
          </div>
        )}
      </div>
    </div>
  );
}

function loadingText() {
  return "No historical readings available";
}
