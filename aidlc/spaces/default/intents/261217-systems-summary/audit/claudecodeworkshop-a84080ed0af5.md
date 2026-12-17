# AI-DLC Audit Log

## Error Logged
**Timestamp**: 2026-12-17T01:38:17Z
**Event**: ERROR_LOGGED
**Tool**: aidlc-utility
**Command**: aidlc-utility config-change --guard-policy off
**Error**: Setting Guard Policy off lowers fences and is the person's move: they type `/aidlc --guard-policy off` and the harness applies it as they say it. This command does not lower fences on its own.

---
