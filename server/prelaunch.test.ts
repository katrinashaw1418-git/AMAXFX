import assert from "node:assert/strict";
import { test } from "node:test";
import express from "express";
import { once } from "node:events";
import { prelaunchGuard, refusesPrelaunchRequest } from "./prelaunch";
import { CUSTOMER_SERVICES_OPEN } from "../shared/service-status";

test("this release cannot be opened by the previous registration environment flag", () => {
  process.env.PUBLIC_REGISTRATION_OPEN = "true";
  assert.equal(CUSTOMER_SERVICES_OPEN, false);
  assert.equal(refusesPrelaunchRequest("POST", "/api/auth/register"), true);
  assert.equal(refusesPrelaunchRequest("POST", "/api/auth/phone/request"), true);
});

test("financial, identity and provider paths are closed for existing accounts too", () => {
  for (const path of [
    "/api/fx-exchange", "/api/deposit", "/api/wallets/deposit", "/api/withdraw",
    "/api/wallets/withdraw", "/api/wallets/transfer", "/api/transfer/internal",
    "/api/crypto/deposit-charge", "/api/crypto/withdraw", "/api/paypal/create-order",
    "/api/paypal/capture-order", "/api/checkout/create-payment-link",
    "/api/checkout/webhook", "/api/webhooks/coinbase-commerce",
    "/api/kyc/profile", "/api/kyc/agreement/sign", "/api/kyc/identity/start",
    "/api/kyc/address/upload", "/api/kyc/identity/webhook", "/api/investments",
    "/api/admin/transactions/123/complete-deposit", "/api/admin/transactions/123/complete-exchange",
    "/api/admin/identity/approve/123", "/api/admin/kyc/approve-address/123",
    "/api/new-financial-action",
  ]) {
    for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
      assert.equal(refusesPrelaunchRequest(method, path), true, `${method} ${path}`);
    }
  }
});

test("legacy GET handlers that backfill records or contact providers are closed", () => {
  for (const path of ["/api/portfolio/history", "/api/portfolio", "/api/investments/history-ytd", "/api/crypto/deposit-charge/demo", "/api/kyc/address/status", "/api/deposit/instructions"]) {
    assert.equal(refusesPrelaunchRequest("GET", path), true, path);
    assert.equal(refusesPrelaunchRequest("HEAD", path), true, path);
  }
});

test("path case and trailing slash do not bypass the gate", () => {
  assert.equal(refusesPrelaunchRequest("POST", "/API/Wallets/Transfer/"), true);
  assert.equal(refusesPrelaunchRequest("GET", "/API/KYC/Profile/"), true);
});

test("existing staff authentication, recovery and case review retain their own authorization", () => {
  for (const path of ["/api/auth/login", "/api/auth/logout", "/api/auth/google", "/api/auth/forgot-password", "/api/auth/reset-password"]) {
    assert.equal(refusesPrelaunchRequest("POST", path), false, path);
  }
  assert.equal(refusesPrelaunchRequest("GET", "/api/admin/compliance/alerts"), false);
  assert.equal(refusesPrelaunchRequest("POST", "/api/admin/compliance/alert-review"), false);
  assert.equal(refusesPrelaunchRequest("POST", "/api/admin/freeze/123"), false);
  assert.equal(refusesPrelaunchRequest("GET", "/api/transactions"), false);
  assert.equal(refusesPrelaunchRequest("GET", "/aml-policy"), false);
});

test("HTTP requests are refused before parsing uploads or reaching any operation", async () => {
  let bodyParses = 0;
  let serviceOperations = 0;
  const app = express();
  app.use(prelaunchGuard);
  app.use((_req, _res, next) => { bodyParses++; next(); });
  app.use(express.json());
  app.post("/api/kyc/address/upload", (_req, res) => { serviceOperations++; res.json({ uploaded: true }); });
  app.post("/api/wallets/transfer", (_req, res) => { serviceOperations++; res.json({ moved: true }); });
  app.post("/api/auth/register", (_req, res) => { serviceOperations++; res.json({ created: true }); });
  app.post("/api/auth/login", (_req, res) => res.status(401).json({ error: "existing authentication still required" }));
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const base = `http://127.0.0.1:${address.port}`;
  try {
    for (const path of ["/api/kyc/address/upload", "/api/wallets/transfer", "/api/auth/register"]) {
      const response = await fetch(base + path, {
        method: "POST", headers: { "content-type": "application/json", authorization: "Bearer synthetic-existing-user" },
        body: "{invalid body must not be parsed",
      });
      assert.equal(response.status, 403);
      assert.equal((await response.json()).code, "services_unavailable");
    }
    assert.equal(bodyParses, 0);
    assert.equal(serviceOperations, 0);
    const login = await fetch(base + "/api/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
    assert.equal(login.status, 401);
    assert.equal(serviceOperations, 0);
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});
