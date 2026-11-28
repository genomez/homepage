---
title: DockWatch
description: DockWatch Widget Configuration
---

This widget displays four DockWatch counts. **Running**, **Unhealthy**, and **Outdated** come from the DockWatch overview. **Non-running** counts local containers in any state other than running, including created, exited, and paused containers.

```yaml
widget:
  type: dockwatch
  url: http://dockwatch:80/api/stats/overview
```

Homepage requests `/api/stats/overview` and `/api/stats/containers` from the configured URL's origin. Set `headers` if your DockWatch instance requires an authentication header.

When migrating from a DockWatch Custom API widget, change `type` to `dockwatch` and keep the current `url` and `headers`. Custom API-style mappings are optional. To keep your existing mappings, change the stopped mapping to `field: response.status.nonRunning` and `label: Non-running`.
