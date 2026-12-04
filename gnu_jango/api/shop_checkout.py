"""Serialize checkout by cart and replay the result of a retried submission."""

import hashlib
import json
import re
from datetime import timedelta
from functools import wraps

from django.conf import settings
from django.contrib.sessions.models import Session
from django.db import transaction
from django.utils import timezone
from django.utils.crypto import constant_time_compare, salted_hmac
from rest_framework.response import Response
from rest_framework.utils.encoders import JSONEncoder

from gnu_jango.config.models import Config
from gnu_jango.shop.models import ShopCheckoutRequest
from gnu_jango.shop.sealed_values import seal, unseal

from .response import api_error
from .shop_common import ORDERED_STATUSES, SHOP_CART_SESSION_KEY, auth_cart_config_name, current_user, request_data


CHECKOUT_REPLAY_AGE = timedelta(days=1)
_KEY_FORMAT = re.compile(r"[A-Za-z0-9._:-]{16,128}\Z")
_SALT = "shop-checkout-response"
_GUEST_ORDERS_KEY = "g5_guest_order_ids"


def _lock_cart(request, user):
    if user:
        name = auth_cart_config_name(user)
        Config.objects.select_for_update().filter(name=name).first()
        return f"member:{user.pk}"

    session_key = request.session.session_key
    if not session_key:
        return None
    if settings.SESSION_ENGINE in {"django.contrib.sessions.backends.db", "django.contrib.sessions.backends.cached_db"}:
        row = Session.objects.select_for_update().filter(session_key=session_key, expire_date__gt=timezone.now()).first()
        latest = row.get_decoded() if row else {}
        # Authentication may already have loaded a request-local copy before we acquired the lock.
        for field in (SHOP_CART_SESSION_KEY, _GUEST_ORDERS_KEY):
            if field in latest:
                if request.session.get(field) != latest[field]:
                    request.session[field] = latest[field]
            else:
                request.session.pop(field, None)
    return f"session:{session_key}"


def _request_digest(serialized, secret=None):
    return salted_hmac("shop-checkout-request", serialized, secret=secret, algorithm="sha256").hexdigest()


def _replay(record, serialized, data, *, payment):
    secrets = (settings.SECRET_KEY, *settings.SECRET_KEY_FALLBACKS)
    if not any(constant_time_compare(record.request_digest, _request_digest(serialized, secret)) for secret in secrets):
        return api_error("이미 다른 주문 요청에 사용된 키입니다.", status=409, code="checkout_key_conflict")
    if payment and (record.order.od_status not in ORDERED_STATUSES or record.order.od_tno):
        return api_error("이 주문은 결제 준비 상태가 아닙니다.", status=409, code="checkout_payment_closed")
    payload = unseal(record.sealed_response, salt=_SALT, context=record.pk)
    if not payload or record.created_at < timezone.now() - CHECKOUT_REPLAY_AGE:
        return api_error("이 요청의 주문이 이미 생성되었습니다. 주문 내역을 확인해 주세요.", status=409, code="checkout_replay_expired")
    body = json.loads(payload)
    if body["data"].get("cash_receipt_registration_number") is True:
        body["data"]["cash_receipt_registration_number"] = re.sub(
            r"\D+", "", str(data.get("cash_receipt_registration_number") or "")
        )
    return Response(body, status=200 if payment else 201)


def checkout_submission(*, payment=False):
    def decorate(view):
        @wraps(view)
        def submit(request, *args, **kwargs):
            if request.method != "POST":
                return view(request, *args, **kwargs)

            key = request.headers.get("Idempotency-Key")
            if key is not None and not _KEY_FORMAT.fullmatch(key):
                return api_error("올바른 주문 요청 키가 필요합니다.", status=400, code="invalid_checkout_key")

            with transaction.atomic():
                user = current_user(request)
                scope = _lock_cart(request, user)
                identity = None
                if key and scope:
                    identity = hashlib.sha256(f"{scope}\0{payment}\0{key}".encode()).hexdigest()
                    data = request_data(request)
                    serialized = json.dumps(data, sort_keys=True, separators=(",", ":"))
                    record = ShopCheckoutRequest.objects.select_related("order").filter(pk=identity).first()
                    if record:
                        return _replay(record, serialized, data, payment=payment)

                response = view(request, *args, **kwargs)
                if not 200 <= response.status_code < 300:
                    return response

                if identity:
                    body = {**response.data, "data": dict(response.data["data"])}
                    # The receipt identifier comes from a verified retry and is never stored here.
                    if body["data"].get("cash_receipt_registration_number"):
                        body["data"]["cash_receipt_registration_number"] = True
                    ShopCheckoutRequest.objects.create(
                        pk=identity,
                        order_id=body["data"]["order_id"],
                        request_digest=_request_digest(serialized),
                        sealed_response=seal(json.dumps(body, cls=JSONEncoder), salt=_SALT, context=identity),
                    )
                if not user and scope:
                    # Commit the consumed cart before another checkout can read the session row.
                    request.session.save()
                return response

        return submit

    return decorate
