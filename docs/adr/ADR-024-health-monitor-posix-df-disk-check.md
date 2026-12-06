# ADR-024: Health monitor disk usage check assumes POSIX `df -h`

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `services/health-monitor/health-check.js` (lines 393–415)

## Context

`HealthCheckService.getDiskUsage` measures root filesystem utilization by executing `df -h ${path}` via `child_process.exec` and splitting whitespace-delimited columns from line 2 of stdout, avoiding native C++ addon dependencies in the Node.js container image.

## Decision

Keep the `df -h` subprocess implementation explicitly documented as targeting POSIX/Linux container runtimes rather than Windows hosts.

## Consequences

- Zero extra native packages are needed in production Docker/Kubernetes pods, while Windows local runs of the `disk` check fail as expected when `df` is unavailable.
