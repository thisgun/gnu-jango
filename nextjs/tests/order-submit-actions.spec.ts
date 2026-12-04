import { expect, test } from "@playwright/test";
import type { AddressForm } from "../src/app/shop/order/orderAddressHelpers";
import type {
  PaymentConfig,
  PayMethodDef,
} from "../src/app/shop/order/orderPaymentHelpers";
import {
  createBankOrder,
  persistAddressBookEntryIfNeeded,
  requestPreparedOrderPayment,
  type OrderSubmitActionsDeps,
} from "../src/app/shop/order/orderSubmitActions";
import type {
  CreatedOrderResponse,
  OrderBody,
  PreparedPaymentResponse,
} from "../src/app/shop/order/orderSubmitTypes";
import type { PaymentRequest } from "../src/lib/payment";

type PostCall = {
  path: string;
  body?: unknown;
};

function address(overrides: Partial<AddressForm> = {}): AddressForm {
  return {
    name: "Receiver",
    tel: "02-1234-5678",
    hp: "010-1234-5678",
    zip: "12345",
    addr1: "Seoul",
    addr2: "101",
    addr3: "",
    addr_jibeon: "N",
    ...overrides,
  };
}

function paymentConfig(): PaymentConfig {
  return {
    pg_service: "toss",
    client: {
      client_key: "client-key",
      mid: "merchant-id",
      script_url: "https://pay.example.com/sdk.js",
    },
    payment_methods: {
      card: true,
      vbank: true,
      bank: true,
      iche: true,
      hp: true,
      easy_pay: true,
      kakaopay: true,
    },
    is_test_mode: true,
  };
}

function paymentMethod(overrides: Partial<PayMethodDef> = {}): PayMethodDef {
  return {
    value: "card",
    label: "Card",
    settle_case: "Card",
    pg_method: "card",
    ...overrides,
  };
}

function buildDeps(response?: unknown): Partial<OrderSubmitActionsDeps> & {
  postCalls: PostCall[];
  paymentRequests: PaymentRequest[];
} {
  const postCalls: PostCall[] = [];
  const paymentRequests: PaymentRequest[] = [];

  return {
    postCalls,
    paymentRequests,
    post: async <T>(path: string, body?: unknown) => {
      postCalls.push({ path, body });

      return {
        success: true,
        data: response as T,
      };
    },
    requestPayment: async (request) => {
      paymentRequests.push(request);
    },
  };
}

test.describe("order submit actions", () => {
  test("persists new address book entries with split zip payload", async () => {
    const deps = buildDeps();

    await persistAddressBookEntryIfNeeded({
      addressSelection: "new",
      saveAsNewAddress: true,
      recipient: address({
        name: "Receiver",
        zip: "54321",
        addr1: "Busan",
        addr2: "202",
        addr3: "Extra",
        addr_jibeon: "Y",
      }),
      newAddressSubject: "",
      newAddressDefault: true,
      deps,
    });

    expect(deps.postCalls).toEqual([
      {
        path: "/shop/addresses",
        body: {
          ad_subject: "Receiver",
          ad_default: 1,
          ad_name: "Receiver",
          ad_tel: "02-1234-5678",
          ad_hp: "010-1234-5678",
          ad_zip1: "543",
          ad_zip2: "21",
          ad_addr1: "Busan",
          ad_addr2: "202",
          ad_addr3: "Extra",
          ad_jibeon: "Y",
        },
      },
    ]);
  });

  test("skips or ignores address persistence without blocking checkout", async () => {
    const skippedDeps = buildDeps();

    await persistAddressBookEntryIfNeeded({
      addressSelection: "same",
      saveAsNewAddress: true,
      recipient: address(),
      newAddressSubject: "Home",
      newAddressDefault: false,
      deps: skippedDeps,
    });

    expect(skippedDeps.postCalls).toEqual([]);

    await expect(
      persistAddressBookEntryIfNeeded({
        addressSelection: "new",
        saveAsNewAddress: true,
        recipient: address(),
        newAddressSubject: "Home",
        newAddressDefault: false,
        deps: {
          post: async () => {
            throw new Error("address save failed");
          },
        },
      })
    ).resolves.toBeUndefined();
  });

  test("creates bank orders with bank account and deposit name", async () => {
    const createdOrder: CreatedOrderResponse = {
      order: {
        od_id: "202606100001",
        uid: "guest",
      },
    };
    const deps = buildDeps(createdOrder);
    const orderBody: OrderBody = {
      od_name: "Buyer",
      od_settle_case: "Bank",
    };

    const result = await createBankOrder({
      orderBody,
      bankAccount: "Bank 123",
      depositName: "Buyer",
      deps,
    });

    expect(result).toBe(createdOrder);
    expect(deps.postCalls).toEqual([
      {
        path: "/shop/orders",
        body: {
          od_name: "Buyer",
          od_settle_case: "Bank",
          od_bank_account: "Bank 123",
          od_deposit_name: "Buyer",
        },
      },
    ]);
  });

  test("reuses the same checkout key after a lost response and rotates it on success", async () => {
    const fetchedKeys: string[] = [];
    const originalFetch = globalThis.fetch;
    const input = {
      orderBody: { od_name: "Retry Buyer", od_settle_case: "bank" },
      bankAccount: "Bank 123",
      depositName: "Retry Buyer",
    };
    try {
      globalThis.fetch = async (_resource, options) => {
        fetchedKeys.push(new Headers(options?.headers).get("Idempotency-Key") || "");
        if (fetchedKeys.length === 1) throw new TypeError("connection interrupted");
        return Response.json({ success: true, data: { od_id: "order-1" } });
      };

      await expect(createBankOrder(input)).rejects.toThrow("connection interrupted");
      await expect(createBankOrder(input)).resolves.toEqual({ od_id: "order-1" });
      await createBankOrder(input);

      expect(fetchedKeys[0]).toMatch(/^[0-9a-f]{32}$/);
      expect(fetchedKeys[1]).toBe(fetchedKeys[0]);
      expect(fetchedKeys[2]).not.toBe(fetchedKeys[0]);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  test("prepares payment and dispatches a normalized payment request", async () => {
    const prepared: PreparedPaymentResponse = {
      order_id: "order-1",
      order_name: "Test order",
      amount: 12000,
      buyer_name: "Buyer",
      buyer_email: "",
      buyer_tel: "010-1234-5678",
      pg_service: "toss",
      pg_extra: {
        kcp: {
          site_cd: "site-cd",
          pay_method: "100000000000",
          approval_key: "approval-key",
          pay_url: "https://kcp.example.com",
        },
      },
    };
    const deps = buildDeps(prepared);
    const notices: string[] = [];
    const orderBody: OrderBody = {
      od_name: "Buyer",
    };

    await requestPreparedOrderPayment({
      orderBody,
      paymentConfig: paymentConfig(),
      methodDef: paymentMethod(),
      origin: "https://shop.example.com",
      onPaymentProgress: (notice) => notices.push(notice.title),
      deps,
    });

    expect(deps.postCalls).toEqual([
      {
        path: "/shop/payment/prepare",
        body: orderBody,
      },
    ]);
    expect(notices).toHaveLength(1);
    expect(deps.paymentRequests).toHaveLength(1);
    expect(deps.paymentRequests[0]).toMatchObject({
      pg_service: "toss",
      client_key: "client-key",
      client_mid: "merchant-id",
      script_url: "https://pay.example.com/sdk.js",
      method: "card",
      success_url: "https://shop.example.com/shop/payment/success",
      fail_url: "https://shop.example.com/shop/payment/fail",
      order: {
        order_id: "order-1",
        order_name: "Test order",
        amount: 12000,
        buyer_name: "Buyer",
        buyer_email: "noemail@example.com",
        buyer_tel: "010-1234-5678",
        pg_extra: prepared.pg_extra,
      },
    });
  });

  test("uses configured pg service when prepared response omits pg service", async () => {
    const prepared: PreparedPaymentResponse = {
      order_id: "order-2",
      order_name: "Fallback PG order",
      amount: 5000,
      buyer_name: "Buyer",
      buyer_email: "buyer@example.com",
      buyer_tel: "010-0000-0000",
    };
    const deps = buildDeps(prepared);

    await requestPreparedOrderPayment({
      orderBody: { od_name: "Buyer" },
      paymentConfig: paymentConfig(),
      methodDef: paymentMethod({ pg_method: "vbank" }),
      origin: "https://shop.example.com",
      onPaymentProgress: () => undefined,
      deps,
    });

    expect(deps.paymentRequests[0]).toMatchObject({
      pg_service: "toss",
      method: "vbank",
      order: {
        buyer_email: "buyer@example.com",
      },
    });
  });

  test("passes the server's tax split and escrow products to the payment request", async () => {
    const escrowProducts = [
      { id: "7", name: "Shirt", code: "P-1", unitPrice: 9000, quantity: 1 },
    ];
    const deps = buildDeps({
      order_id: "order-tax",
      order_name: "Mixed tax order",
      amount: 12000,
      buyer_name: "Buyer",
      buyer_email: "buyer@example.com",
      buyer_tel: "010-0000-0000",
      tax_flag: 1,
      comm_tax_mny: 8182,
      comm_vat_mny: 818,
      comm_free_mny: 3000,
      use_escrow: true,
      escrow_products: escrowProducts,
    });

    await requestPreparedOrderPayment({
      orderBody: { od_name: "Buyer" },
      paymentConfig: paymentConfig(),
      methodDef: paymentMethod({ pg_method: "iche" }),
      origin: "https://shop.example.com",
      onPaymentProgress: () => undefined,
      deps,
    });

    expect(deps.paymentRequests[0]).toMatchObject({
      method: "iche",
      order: {
        tax_flag: 1,
        comm_free_mny: 3000,
        use_escrow: true,
        escrow_products: escrowProducts,
      },
    });
  });

  test("refuses a prepared payment for a PG this checkout cannot start", async () => {
    const deps = buildDeps({
      order_id: "order-3",
      order_name: "KCP order",
      amount: 5000,
      buyer_name: "Buyer",
      buyer_email: "buyer@example.com",
      buyer_tel: "010-0000-0000",
      pg_service: "kcp",
    });

    await expect(
      requestPreparedOrderPayment({
        orderBody: { od_name: "Buyer" },
        paymentConfig: paymentConfig(),
        methodDef: paymentMethod(),
        origin: "https://shop.example.com",
        onPaymentProgress: () => undefined,
        deps,
      })
    ).rejects.toThrow("현재 결제 화면에서 시작할 수 없는 PG입니다.");
    expect(deps.paymentRequests).toEqual([]);
  });

  test("rejects invalid prepared payment inputs before requesting payment", async () => {
    const missingMethodDeps = buildDeps();

    await expect(
      requestPreparedOrderPayment({
        orderBody: { od_name: "Buyer" },
        paymentConfig: paymentConfig(),
        methodDef: paymentMethod({ pg_method: undefined }),
        origin: "https://shop.example.com",
        onPaymentProgress: () => undefined,
        deps: missingMethodDeps,
      })
    ).rejects.toThrow();
    expect(missingMethodDeps.postCalls).toEqual([]);
    expect(missingMethodDeps.paymentRequests).toEqual([]);

    const missingPreparedDeps = buildDeps(undefined);

    await expect(
      requestPreparedOrderPayment({
        orderBody: { od_name: "Buyer" },
        paymentConfig: paymentConfig(),
        methodDef: paymentMethod(),
        origin: "https://shop.example.com",
        onPaymentProgress: () => undefined,
        deps: missingPreparedDeps,
      })
    ).rejects.toThrow();
    expect(missingPreparedDeps.paymentRequests).toEqual([]);
  });
});
