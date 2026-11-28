import CustomApi from "../customapi/component";

const DEFAULT_MAPPINGS = [
  { field: "response.status.running", label: "Running", format: "number" },
  { field: "response.status.nonRunning", label: "Non-running", format: "number" },
  { field: "response.health.unhealthy", label: "Unhealthy", format: "number" },
  { field: "response.updates.outdated", label: "Outdated", format: "number" },
];

export default function Component({ service }) {
  return <CustomApi service={{ ...service, widget: { mappings: DEFAULT_MAPPINGS, ...service.widget } }} />;
}
