import getServiceWidget from "utils/config/service-helpers";
import { httpProxy } from "utils/proxy/http";

async function readStats(url, headers) {
  const [status, , data] = await httpProxy(url, { method: "GET", headers: { ...headers }, followRedirects: false });
  if (status !== 200) {
    throw new Error("DockWatch request failed");
  }
  return JSON.parse(data.toString())?.response;
}

export default async function dockwatchProxyHandler(req, res) {
  const { group, service, index } = req.query;
  const widget = await getServiceWidget(group, service, index);
  if (widget?.type !== "dockwatch") {
    return res.status(403).json({ error: { message: "Invalid DockWatch widget" } });
  }

  let url;
  try {
    url = new URL(widget.url);
  } catch {
    return res.status(400).json({ error: { message: "Invalid DockWatch URL" } });
  }
  if (!["http:", "https:"].includes(url.protocol)) {
    return res.status(400).json({ error: { message: "Invalid DockWatch URL" } });
  }

  const headers = { Accept: "application/json", ...widget.headers };
  if (widget.username && widget.password) {
    headers.Authorization = `Basic ${Buffer.from(`${widget.username}:${widget.password}`).toString("base64")}`;
  }

  let overview;
  let containers;
  try {
    [overview, containers] = await Promise.all([
      readStats(new URL("/api/stats/overview", url.origin), headers),
      readStats(new URL("/api/stats/containers", url.origin), headers),
    ]);
  } catch {
    return res.status(502).json({ error: { message: "Unable to read DockWatch statistics" } });
  }

  const running = overview?.status?.running;
  const unhealthy = overview?.health?.unhealthy;
  const outdated = overview?.updates?.outdated;
  if (![running, unhealthy, outdated].every((count) => Number.isSafeInteger(count) && count >= 0)) {
    return res.status(502).json({ error: { message: "Invalid DockWatch overview statistics" } });
  }

  if (!Array.isArray(containers)) {
    return res.status(502).json({ error: { message: "Invalid DockWatch container statistics" } });
  }

  let nonRunning = 0;
  for (const container of containers) {
    if (typeof container?.server !== "string" || !container.server.trim()) {
      return res.status(502).json({ error: { message: "Invalid DockWatch container statistics" } });
    }
    if (container.server === "local") {
      if (typeof container.status !== "string" || !container.status.trim()) {
        return res.status(502).json({ error: { message: "Invalid DockWatch container statistics" } });
      }
      if (container.status.trim().toLowerCase() !== "running") {
        nonRunning += 1;
      }
    }
  }

  return res.status(200).json({
    response: { status: { running, nonRunning }, health: { unhealthy }, updates: { outdated } },
  });
}
