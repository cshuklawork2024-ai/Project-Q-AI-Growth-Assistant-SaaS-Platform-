import React, { useEffect, useState, useRef } from "react";
import api, { setAuthToken } from "./api";
import {
  LineChart,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

function ChatBubble({ who = "bot", text }) {
  const isBot = who === "bot";
  return (
    <div className={`flex ${isBot ? "justify-start" : "justify-end"} mb-3`}>
      <div
        className={`max-w-[70%] px-3 py-2 rounded-lg ${
          isBot ? "bg-gray-100 text-black" : "bg-black text-white"
        } ${isBot ? "rounded-tl-none" : "rounded-tr-none"}`}
      >
        <div className="whitespace-pre-wrap text-sm">{text}</div>
      </div>
    </div>
  );
}

function AuthScreen({ onAuth }) {
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setErr("");

    try {
      if (mode === "signup") {
        await api.post("/auth/signup", { email, password });
      }
      const form = new URLSearchParams();
      form.append("username", email);
      form.append("password", password);
      const res = await api.post("/auth/login", form, {
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
      });
      const token = res.data.access_token;
      setAuthToken(token);
      onAuth(token);
    } catch (e) {
      console.error(e);
      setErr("Auth failed. Check email/password.");
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-white text-black">
      <div className="border rounded-lg p-6 shadow-sm w-full max-w-sm">
        <div className="flex items-center gap-2 mb-4">
          <div className="w-8 h-8 rounded-full bg-red-600 text-white flex items-center justify-center font-bold">
            Q
          </div>
          <div className="font-semibold">Project Q — SaaS</div>
        </div>
        <div className="flex gap-3 mb-4 text-sm">
          <button
            className={`flex-1 py-1 rounded ${
              mode === "login" ? "bg-black text-white" : "bg-gray-100"
            }`}
            onClick={() => setMode("login")}
          >
            Log in
          </button>
          <button
            className={`flex-1 py-1 rounded ${
              mode === "signup" ? "bg-black text-white" : "bg-gray-100"
            }`}
            onClick={() => setMode("signup")}
          >
            Sign up
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3 text-sm">
          <div>
            <label className="block mb-1">Email</label>
            <input
              className="w-full border rounded px-2 py-1"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              type="email"
            />
          </div>
          <div>
            <label className="block mb-1">Password</label>
            <input
              className="w-full border rounded px-2 py-1"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              type="password"
            />
          </div>
          {err && <div className="text-xs text-red-600">{err}</div>}
          <button className="w-full mt-2 bg-red-600 text-white py-2 rounded">
            {mode === "login" ? "Log in" : "Create account"}
          </button>
        </form>
      </div>
    </div>
  );
}

function Dashboard() {
  const [workspaces, setWorkspaces] = useState([]);
  const [currentWs, setCurrentWs] = useState(null);
  const [forecast] = useState([
    { date: "2025-01-01", predicted_revenue: 1200 },
    { date: "2025-01-08", predicted_revenue: 1300 },
    { date: "2025-01-15", predicted_revenue: 1450 },
  ]);
  const [opps, setOpps] = useState([]);
  const [messages, setMessages] = useState([
    {
      id: 1,
      who: "bot",
      text: "Hi, I'm Q. Select a workspace, upload a CSV of your sales/marketing/ops data, and ask about growth, forecast, or where to invest.",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [datasetSummary, setDatasetSummary] = useState(null);
  const [uploading, setUploading] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    fetchWorkspaces();
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function fetchWorkspaces() {
    try {
      const res = await api.get("/workspaces/");
      setWorkspaces(res.data || []);
      if (res.data?.length) setCurrentWs(res.data[0]);
    } catch (e) {
      console.error(e);
    }
  }

  async function handleFileChange(e) {
    const file = e.target.files[0];
    if (!file || !currentWs) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("workspace_id", currentWs.id);
      formData.append("file", file);
      const res = await api.post("/datasets/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setDatasetSummary(res.data.summary);
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 3,
          who: "bot",
          text: `I ingested dataset "${res.data.name}" with ${res.data.summary.rows} rows and ${res.data.summary.columns} columns. Now ask me about growth, forecast, or which levers to pull.`,
        },
      ]);
    } catch (err) {
      console.error(err);
      alert("Upload failed — check file format (CSV recommended).");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function sendMessage(e) {
    e.preventDefault();
    if (!input.trim() || !currentWs) return;
    const text = input.trim();
    setInput("");
    setMessages((prev) => [...prev, { id: Date.now(), who: "user", text }]);
    setLoading(true);
    try {
      const res = await api.post("/chat/", {
        workspace_id: currentWs.id,
        message: text,
        top_k: 3,
      });
      setMessages((prev) => [
        ...prev,
        { id: Date.now() + 1, who: "bot", text: res.data.summary },
      ]);
      setOpps(res.data.actions || []);
    } catch (e) {
      console.error(e);
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 2,
          who: "bot",
          text: "Sorry — I couldn't reach the analysis engine.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  async function handleNewWorkspace() {
    const name = window.prompt("Name for new workspace/brand?");
    if (!name) return;
    try {
      const res = await api.post("/workspaces/", { name });
      setWorkspaces((prev) => [...prev, res.data]);
      setCurrentWs(res.data);
      setDatasetSummary(null);
      setMessages([
        {
          id: Date.now(),
          who: "bot",
          text: `Created workspace "${res.data.name}". Upload a dataset for this brand and ask me where to invest.`,
        },
      ]);
      setOpps([]);
    } catch (e) {
      console.error(e);
      alert("Failed to create workspace");
    }
  }

  return (
    <div className="min-h-screen bg-white text-black p-6">
      <div className="max-w-6xl mx-auto grid grid-cols-12 gap-6">
        {/* Left: Chat */}
        <div className="col-span-7 border rounded-lg p-4 shadow-sm flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-red-600 text-white flex items-center justify-center font-bold">
                Q
              </div>
              <div>
                <div className="font-semibold text-lg">
                  Q — Growth Assistant
                </div>
                <div className="text-xs text-gray-500">
                  AI-powered insights for your workspaces
                </div>
              </div>
            </div>
            <div className="text-xs flex items-center gap-2">
              <span>Workspace:</span>
              <select
                className="border rounded px-2 py-1"
                value={currentWs?.id || ""}
                onChange={(e) =>
                  setCurrentWs(
                    workspaces.find((w) => w.id === Number(e.target.value))
                  )
                }
              >
                {workspaces.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleNewWorkspace}
                className="border rounded px-2 py-1"
              >
                + New
              </button>
            </div>
          </div>

          <div className="flex-1 border rounded-lg bg-white p-3 overflow-y-auto h-[60vh]">
            {messages.map((m) => (
              <ChatBubble key={m.id} who={m.who} text={m.text} />
            ))}
            <div ref={messagesEndRef} />
          </div>

          <form
            onSubmit={sendMessage}
            className="mt-4 flex gap-3 items-center"
          >
            <input
              className="flex-1 border rounded px-3 py-2 text-sm"
              placeholder="Ask Q: e.g. 'Where should I invest next quarter for this brand?' or 'What does my forecast look like?'"
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 bg-red-600 text-white rounded text-sm"
            >
              {loading ? "Thinking..." : "Send"}
            </button>
          </form>
        </div>

        {/* Right: Insights */}
        <div className="col-span-5 border rounded-lg p-4 shadow-sm flex flex-col gap-4">
          {/* Workspace Data / Upload */}
          <div className="border rounded p-3 bg-white">
            <div className="flex items-center justify-between mb-2">
              <div className="text-xs font-semibold">Workspace Data</div>
              <label className="text-xs px-2 py-1 border rounded cursor-pointer">
                {uploading ? "Uploading..." : "Upload CSV"}
                <input
                  type="file"
                  accept=".csv"
                  className="hidden"
                  onChange={handleFileChange}
                  disabled={uploading || !currentWs}
                />
              </label>
            </div>
            {datasetSummary ? (
              <div className="text-[11px] text-gray-700 space-y-1">
                <div>
                  Rows:{" "}
                  <span className="font-semibold">{datasetSummary.rows}</span>{" "}
                  • Columns:{" "}
                  <span className="font-semibold">
                    {datasetSummary.columns}
                  </span>
                </div>
                <div>
                  Detected focus:{" "}
                  <span className="font-semibold capitalize">
                    {datasetSummary.department || "general"}
                  </span>
                </div>
              </div>
            ) : (
              <div className="text-[11px] text-gray-500">
                Upload a CSV with your sales, marketing, operations or product
                data. Q will inspect it and tailor growth suggestions.
              </div>
            )}
          </div>

          {/* Forecast */}
          <div>
            <div className="text-xs text-gray-600 mb-2">
              Revenue Forecast (demo)
            </div>
            <div className="h-48 border rounded p-2 bg-white">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={forecast}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                  <YAxis />
                  <Tooltip />
                  <Line
                    type="monotone"
                    dataKey="predicted_revenue"
                    stroke="#ef4444"
                    strokeWidth={2}
                    dot={{ r: 2 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Opportunities */}
          <div>
            <div className="text-xs text-gray-600 mb-2">
              Top Opportunities
            </div>
            <div className="space-y-2">
              {opps.length ? (
                opps.map((o) => (
                  <div
                    key={o.id}
                    className="border rounded p-2 flex justify-between items-start bg-white"
                  >
                    <div>
                      <div className="text-sm font-medium">{o.title}</div>
                      <div className="text-[11px] text-gray-600 mt-1">
                        Uplift:{" "}
                        <span className="font-semibold">
                          ₹
                          {Math.round(
                            o.expected_revenue_uplift
                          ).toLocaleString()}
                        </span>{" "}
                        • Cost: ₹{Math.round(o.cost || 0).toLocaleString()}
                      </div>
                    </div>
                    <div className="text-[11px] text-gray-700">
                      {Math.round((o.confidence || 0) * 100)}%
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-xs text-gray-500">
                  Ask Q about growth for this workspace to see recommended
                  actions.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function RootApp() {
  const [token, setToken] = useState(localStorage.getItem("q_token") || null);

  if (!token) {
    return <AuthScreen onAuth={(t) => setToken(t)} />;
  }

  return <Dashboard />;
}
