import { defineRailway, github, project, service, volume } from "railway/iac";
// This repository manages only its own resources in the environment (not the Postgres service).
// See https://docs.railway.com/infrastructure-as-code#multi-repo-projects
export const partial = "jailed-before-christmas";
export default defineRailway(() => {
  // Uploads, rendered films and share kits live here (STORAGE_DRIVER=local). Never detach it.
  const data = volume("jailed-before-christmas-volume", { sizeMB: 500, region: "iad" });
  const jailedBeforeChristmas = service("jailed-before-christmas", {
    source: github("shieryl-ryle/jailed-before-christmas", { branch: "main", checkSuites: false }),
    build: { buildEnvironment: "V3", builder: "DOCKERFILE", dockerfilePath: "Dockerfile" },
    healthcheck: "/api/health",
    healthcheckTimeout: 120,
    replicas: { "iad": 1 },
    volumeMounts: { "/app/.data": data },
  });

  return project("glorious-ambition", {
    // Secrets and settings stay in the Railway dashboard; this file never touches them.
    variables: { managed: false },
    resources: [jailedBeforeChristmas, data],
  });
});
