import sentry_sdk
from django.test import SimpleTestCase

from example.sentry_options import sentry_init_options

REMOVED_IN_SENTRY_3 = ("send_default_pii", "include_local_variables", "profiles_sample_rate", "profiles_sampler")


def build(**overrides):
    values = {
        "environment": "Production",
        "traces_sample_rate": 0.0,
        "profiles_sample_rate": 0.0,
        "send_default_pii": False,
        "include_local_variables": False,
    }
    values.update(overrides)
    return sentry_init_options(**values)


class SentryInitOptionsTests(SimpleTestCase):
    def test_no_option_removed_in_sentry_3_is_passed(self):
        options = build(profiles_sample_rate=0.5, send_default_pii=True, include_local_variables=True)
        self.assertFalse(set(REMOVED_IN_SENTRY_3) & set(options))

    def init_and_close(self, **options):
        try:
            sentry_sdk.init(dsn=None, **options)
        finally:
            sentry_sdk.get_client().close()

    def test_sentry_accepts_the_options(self):
        # An unknown keyword makes sentry_sdk.init raise, which would stop settings from loading in production.
        for overrides in ({}, {"profiles_sample_rate": 0.25, "send_default_pii": True, "include_local_variables": True}):
            with self.subTest(**overrides):
                self.init_and_close(**build(**overrides))

    def test_the_installed_sdk_rejects_removed_options(self):
        # Proves the test above can fail: this is what the old settings passed.
        with self.assertRaises(TypeError):
            self.init_and_close(profiles_sample_rate=0.1)

    def test_personal_data_stays_off_by_default(self):
        collection = build()["data_collection"]
        self.assertIs(collection["user_info"], False)
        self.assertEqual(collection["http_headers"]["request"]["mode"], "denylist")

    def test_sending_personal_data_adds_the_user_and_forwarding_headers(self):
        collection = build(send_default_pii=True)["data_collection"]
        self.assertIs(collection["user_info"], True)
        self.assertNotIn("http_headers", collection)

    def test_credentials_are_never_collected(self):
        # The SDK masks cookies by name and misses g5_refresh; it does not mask passwords in request bodies.
        for send_default_pii in (False, True):
            with self.subTest(send_default_pii=send_default_pii):
                collection = build(send_default_pii=send_default_pii)["data_collection"]
                self.assertEqual(collection["cookies"], {"mode": "off"})
                self.assertEqual(collection["http_bodies"], [])
                self.assertIs(collection["database_query_data"], False)

    def test_frame_locals_are_off_unless_enabled_and_then_scrubbed(self):
        self.assertIs(build()["data_collection"]["stack_frame_variables"], False)
        self.assertEqual(
            build(include_local_variables=True)["data_collection"]["stack_frame_variables"], {"mode": "denylist"}
        )

    def test_profiling_maps_to_trace_lifecycle_sessions(self):
        self.assertNotIn("profile_session_sample_rate", build())
        options = build(profiles_sample_rate=0.25)
        self.assertEqual(options["profile_session_sample_rate"], 0.25)
        self.assertEqual(options["profile_lifecycle"], "trace")

    def test_calls_do_not_share_mutable_state(self):
        build()["data_collection"]["url_query_params"]["terms"].append("leak")
        self.assertNotIn("leak", build()["data_collection"]["url_query_params"]["terms"])
