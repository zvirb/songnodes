# ADR-041: DLQ Manager parent sys.path bootstrap and non-destructive RabbitMQ peek

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `services/dlq-manager/main.py` (lines 34–38, 189–234)
  - `services/dlq-manager/rabbitmq_setup.py` (lines 22–26)

## Context

`services/dlq-manager` imports shared configuration helpers (`from common.secrets_manager import get_rabbitmq_config`) located in sibling directory `services/common/`. Running `main.py` or `rabbitmq_setup.py` directly inside `services/dlq-manager` requires adding the parent `services/` directory to `sys.path`.

Additionally, inspecting dead-lettered messages in `DLQManager.get_messages()` relies on calling `channel.basic_get(auto_ack=False)` followed by `channel.basic_nack(..., requeue=True)` (both for skipped `offset` messages and parsed messages) so RabbitMQ does not drop or permanently consume inspected DLQ entries.

## Decision

Keep the `sys.path.insert(0, str(Path(__file__).parent.parent))` bootstrap in both entrypoints and preserve the non-destructive `basic_get(auto_ack=False)` + `basic_nack(requeue=True)` peek pattern in `DLQManager.get_messages()`.

## Consequences

- `services/dlq-manager` entrypoints can resolve `common.*` imports directly when launched standalone, and DLQ inspection endpoints remain strictly read-only.
