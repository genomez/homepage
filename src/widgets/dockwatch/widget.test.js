import { describe, expect, it } from "vitest";

import { expectWidgetConfigShape } from "test-utils/widget-config";

import dockwatchProxyHandler from "./proxy";
import widget from "./widget";

describe("dockwatch widget config", () => {
  it("uses a dedicated proxy handler without exposed endpoints", () => {
    expectWidgetConfigShape(widget);
    expect(widget).toEqual({ proxyHandler: dockwatchProxyHandler });
  });
});
