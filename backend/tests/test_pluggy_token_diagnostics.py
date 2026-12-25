"""Connect token failures provide useful diagnostics without exposing secrets."""

from unittest import TestCase
from unittest.mock import patch
from uuid import uuid4

import psycopg
from fastapi import HTTPException

from app import pluggy, pluggy_preview


class ConnectTokenDiagnosticsTests(TestCase):
    def test_failures_report_stage_and_safe_reason(self):
        secret = b"private-secret"
        owner = uuid4()
        cases = [
            ("rate_limit", psycopg.OperationalError("private database details"), "database_error", "None"),
            ("authentication", pluggy.PluggyError("Pluggy application credentials are missing."), "missing_credentials", "None"),
            ("authentication", pluggy.PluggyError("Could not reach Pluggy at /auth."), "provider_unreachable", "None"),
            ("authentication", pluggy.PluggyAPIError("/auth", 401, {"data": "private provider details"}), "provider_http_error", "401"),
            ("connect_token", pluggy.PluggyAPIError("/connect_token", 403, {"data": "private provider details"}), "provider_http_error", "403"),
            ("token_validation", None, "invalid_provider_response", "None"),
        ]
        for stage, error, reason, status in cases:
            with self.subTest(stage=stage, reason=reason):
                with (patch.object(pluggy_preview.auth, "enforce_rate_limits") as limit,
                      patch.object(pluggy_preview, "api_key", return_value="private-api-key") as key,
                      patch.object(pluggy, "request", return_value={}) as request):
                    if stage == "rate_limit":
                        limit.side_effect = error
                    elif stage == "authentication":
                        key.side_effect = error
                    elif stage == "connect_token":
                        request.side_effect = error
                    with self.assertLogs(pluggy_preview.logger, level="WARNING") as logs:
                        with self.assertRaises(HTTPException) as caught:
                            pluggy_preview.create_token(secret, owner)
                    self.assertEqual(caught.exception.status_code, 503)
                    self.assertIn(f"stage={stage} reason={reason} provider_status={status}", logs.output[0])
                    for sensitive in (secret.decode(), str(owner), "private-api-key", "private provider details", "private database details"):
                        self.assertNotIn(sensitive, logs.output[0])
