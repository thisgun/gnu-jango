"""Options for ``sentry_sdk.init`` (sentry-sdk 3.x).

sentry-sdk 3 removed ``send_default_pii``, ``include_local_variables`` and ``profiles_sample_rate``.
Their replacement, ``data_collection``, collects *more* by default than ``send_default_pii=False`` did
(user identity, request bodies, file paths), so the restricted shape below is what keeps the old
privacy defaults. The environment variables keep their old names and meaning.
"""

from copy import deepcopy

_DENY_FORWARDING_TERMS = {"mode": "denylist", "terms": ["forwarded", "-ip", "remote-", "via", "-user"]}

# sentry-sdk 3 migration guide: the configuration that roughly matches send_default_pii=False.
_WITHOUT_PERSONAL_DATA = {
    "user_info": False,
    "http_bodies": [],
    "graphql": {"document": False, "variables": False},
    "gen_ai": {"inputs": False, "outputs": False},
    "mcp": {"inputs": False, "outputs": False},
    "database_query_data": False,
    "queues": False,
    "http_headers": {"request": _DENY_FORWARDING_TERMS},
    "cookies": _DENY_FORWARDING_TERMS,
    "url_query_params": _DENY_FORWARDING_TERMS,
}

# sentry-sdk 3 no longer scrubs frame locals by default; a denylist hides names such as password and token.
_SCRUBBED_FRAME_LOCALS = {"mode": "denylist"}


def sentry_init_options(
    *,
    environment: str,
    traces_sample_rate: float,
    profiles_sample_rate: float,
    send_default_pii: bool,
    include_local_variables: bool,
) -> dict:
    data_collection = {} if send_default_pii else deepcopy(_WITHOUT_PERSONAL_DATA)
    data_collection["stack_frame_variables"] = dict(_SCRUBBED_FRAME_LOCALS) if include_local_variables else False

    options = {
        "environment": environment,
        "traces_sample_rate": traces_sample_rate,
        "data_collection": data_collection,
    }
    if profiles_sample_rate > 0:
        # Transaction profiling is gone; "trace" profiles a sampled session while spans are active.
        options["profile_session_sample_rate"] = profiles_sample_rate
        options["profile_lifecycle"] = "trace"
    return options
