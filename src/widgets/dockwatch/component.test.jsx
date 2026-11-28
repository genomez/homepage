// @vitest-environment jsdom

import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "test-utils/render-with-providers";

const { useWidgetAPI } = vi.hoisted(() => ({ useWidgetAPI: vi.fn() }));
vi.mock("utils/proxy/use-widget-api", () => ({ default: useWidgetAPI }));

import Component from "./component";

const data = {
  response: { status: { running: 47, nonRunning: 4 }, health: { unhealthy: 2 }, updates: { outdated: 3 } },
};

describe("widgets/dockwatch/component", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("shows four placeholders while the counts load", () => {
    useWidgetAPI.mockReturnValue({});

    const { container } = renderWithProviders(<Component service={{ widget: { type: "dockwatch" } }} />);

    expect(container.querySelectorAll(".service-block")).toHaveLength(4);
    expect(screen.getByText("Non-running")).toBeInTheDocument();
    expect(screen.getAllByText("-")).toHaveLength(4);
  });

  it("renders the counts with existing Custom API mappings", () => {
    useWidgetAPI.mockReturnValue({ data });
    const widget = {
      type: "dockwatch",
      mappings: [
        { field: "response.status.running", label: "Running", format: "number" },
        { field: { response: { status: "nonRunning" } }, label: "Non-running", format: "number" },
        { field: "response.health.unhealthy", label: "Unhealthy", format: "number" },
        { field: "response.updates.outdated", label: "Outdated", format: "number" },
      ],
    };

    const { container } = renderWithProviders(<Component service={{ widget }} />);

    const blocks = Array.from(container.querySelectorAll(".service-block"));
    expect(blocks).toHaveLength(4);
    [
      ["Running", "47"],
      ["Non-running", "4"],
      ["Unhealthy", "2"],
      ["Outdated", "3"],
    ].forEach(([label, value], index) => {
      expect(within(blocks[index]).getByText(label)).toBeInTheDocument();
      expect(within(blocks[index]).getByText(value)).toBeInTheDocument();
    });
    expect(useWidgetAPI).toHaveBeenCalledWith(widget, null, { refreshInterval: 10000 });
  });

  it("shows a proxy error when the counts are unavailable", () => {
    useWidgetAPI.mockReturnValue({ error: { message: "Unable to read DockWatch statistics" } });

    renderWithProviders(<Component service={{ widget: { type: "dockwatch" } }} />);

    expect(screen.getByText("Unable to read DockWatch statistics")).toBeInTheDocument();
    expect(screen.queryByText("Non-running")).toBeNull();
  });
});
