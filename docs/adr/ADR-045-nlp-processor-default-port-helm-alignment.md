# ADR-045: NLP Processor Default Port Alignment with Helm Values

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `services/nlp-processor/main.py`

## Context

`services/nlp-processor` binds `PORT` from the environment when launched directly via `uvicorn.run(app, host="0.0.0.0", port=port)`.

## Decision

Default `PORT` to `'8086'` in `services/nlp-processor/main.py` to match the service port configured in Helm chart values.

## Consequences

Any change to the default listen port in `main.py` must be coordinated with the Helm deployment manifests and Kubernetes service definitions.
