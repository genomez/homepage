import { beforeEach, describe, expect, it, vi } from "vitest";

import createMockRes from "test-utils/create-mock-res";

const { getServiceWidget, httpProxy } = vi.hoisted(() => ({ getServiceWidget: vi.fn(), httpProxy: vi.fn() }));

vi.mock("utils/config/service-helpers", () => ({ default: getServiceWidget }));
vi.mock("utils/proxy/http", () => ({ httpProxy }));

import dockwatchProxyHandler from "./proxy";

const query = { group: "Core", service: "DockWatch", index: "0" };
const overview = { status: { running: 47, stopped: 1, total: 48 }, health: { unhealthy: 2 }, updates: { outdated: 3 } };

function jsonResponse(response) {
  return [200, "application/json", Buffer.from(JSON.stringify({ response }))];
}

describe("widgets/dockwatch/proxy", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    getServiceWidget.mockResolvedValue({
      type: "dockwatch",
      url: "https://dockwatch.example:8443/api/stats/overview?ignored=1",
      headers: { "X-Test-Key": "test-key" },
    });
  });

  it("requests the fixed endpoints and returns only the four aggregates", async () => {
    httpProxy.mockResolvedValueOnce(jsonResponse(overview)).mockResolvedValueOnce(
      jsonResponse([
        { server: "local", status: "running", name: "test-container" },
        { server: "local", status: "Running" },
        { server: "local", status: "Created" },
        { server: "local", status: "exited" },
        { server: "local", status: "paused" },
        { server: "local", status: "restarting" },
        { server: "remote", status: "created" },
      ]),
    );
    const req = {
      method: "POST",
      body: "ignored",
      query: { ...query, url: "https://ignored.example", query: '{"path":"ignored"}' },
      headers: { "X-Test-Key": "ignored" },
    };
    const res = createMockRes();

    await dockwatchProxyHandler(req, res);

    expect(getServiceWidget).toHaveBeenCalledWith("Core", "DockWatch", "0");
    const requestOptions = {
      method: "GET",
      headers: { Accept: "application/json", "X-Test-Key": "test-key" },
      followRedirects: false,
    };
    expect(httpProxy).toHaveBeenCalledTimes(2);
    expect(httpProxy).toHaveBeenNthCalledWith(
      1,
      new URL("https://dockwatch.example:8443/api/stats/overview"),
      requestOptions,
    );
    expect(httpProxy).toHaveBeenNthCalledWith(
      2,
      new URL("https://dockwatch.example:8443/api/stats/containers"),
      requestOptions,
    );
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({
      response: { status: { running: 47, nonRunning: 4 }, health: { unhealthy: 2 }, updates: { outdated: 3 } },
    });
  });

  it("renders a valid zero for an empty container list and overview", async () => {
    httpProxy
      .mockResolvedValueOnce(
        jsonResponse({ status: { running: 0 }, health: { unhealthy: 0 }, updates: { outdated: 0 } }),
      )
      .mockResolvedValueOnce(jsonResponse([]));
    const res = createMockRes();

    await dockwatchProxyHandler({ query }, res);

    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({
      response: { status: { running: 0, nonRunning: 0 }, health: { unhealthy: 0 }, updates: { outdated: 0 } },
    });
  });

  it.each([
    ["an overview with missing counts", jsonResponse({ status: { running: 1 } }), jsonResponse([]), "overview"],
    ["a missing container list", jsonResponse(overview), jsonResponse(null), "container"],
    ["a container with unknown server", jsonResponse(overview), jsonResponse([{ status: "exited" }]), "container"],
    [
      "a local row with absent status",
      jsonResponse(overview),
      jsonResponse([{ server: "local", name: "private-container" }]),
      "container",
    ],
  ])("reports a safe error for %s", async (_scenario, overviewResponse, containerResponse, invalidStats) => {
    httpProxy.mockResolvedValueOnce(overviewResponse).mockResolvedValueOnce(containerResponse);
    const res = createMockRes();

    await dockwatchProxyHandler({ query }, res);

    expect(res.statusCode).toBe(502);
    expect(res.body).toEqual({ error: { message: `Invalid DockWatch ${invalidStats} statistics` } });
  });

  it.each([302, 401, 500])("hides upstream response data after HTTP %s", async (status) => {
    httpProxy
      .mockResolvedValueOnce(jsonResponse(overview))
      .mockResolvedValueOnce([status, "application/json", Buffer.from("private upstream data")]);
    const res = createMockRes();

    await dockwatchProxyHandler({ query }, res);

    expect(res.statusCode).toBe(502);
    expect(res.body).toEqual({ error: { message: "Unable to read DockWatch statistics" } });
  });

  it("hides the upstream body when it is not valid JSON", async () => {
    httpProxy
      .mockResolvedValueOnce([200, "text/html", Buffer.from("<title>Private error</title>")])
      .mockResolvedValueOnce(jsonResponse([]));
    const res = createMockRes();

    await dockwatchProxyHandler({ query }, res);

    expect(res.statusCode).toBe(502);
    expect(res.body).toEqual({ error: { message: "Unable to read DockWatch statistics" } });
  });

  it("rejects non-HTTP URLs before making an upstream request", async () => {
    getServiceWidget.mockResolvedValue({ type: "dockwatch", url: "file:///example" });
    const res = createMockRes();

    await dockwatchProxyHandler({ query }, res);

    expect(res.statusCode).toBe(400);
    expect(httpProxy).not.toHaveBeenCalled();
  });
});
