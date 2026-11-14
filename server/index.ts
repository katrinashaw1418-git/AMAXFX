import express, { type Request, Response, NextFunction } from "express";
import rateLimit from "express-rate-limit";
import { registerRoutes } from "./routes";
// Production-safe helpers are split out so this bundle does not statically
// import the `vite` package. setupVite (which requires vite) is lazy-loaded
// further down via a runtime dynamic import — only in development.
import { log, serveStatic } from "./static";
import { prelaunchGuard } from "./prelaunch";
import { CUSTOMER_SERVICES_OPEN } from "../shared/service-status";

const app = express();
app.set("trust proxy", 1); // Trust first proxy hop (Replit's reverse proxy sets X-Forwarded-For)
// Refuse service requests before parsing uploads, contacting providers or writing
// customer records. Existing authentication and staff review keep their guards.
app.use(prelaunchGuard);

// Webhook endpoints require the raw request body for HMAC signature verification.
// This MUST be registered before express.json() so the raw buffer is preserved.
app.use("/api/checkout/webhook", express.raw({ type: "application/json" }));
app.use("/api/kyc/identity/webhook", express.raw({ type: "application/json" }));

app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// General rate limit — covers all /api/* routes against burst abuse.
// 200 req/min per IP is generous enough for a dashboard with auto-refresh queries.
app.use(
  "/api",
  rateLimit({
    windowMs: 60 * 1000,
    max: 200,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many requests. Please try again shortly." },
  })
);

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      // Log method, path, status, and duration only.
      // Response bodies are intentionally excluded — logging financial data
      // (balances, transactions, portfolio values) to stdout is a data-leak risk
      // and would fill logs with sensitive operational detail.
      log(`${req.method} ${path} ${res.statusCode} in ${duration}ms`);
    }
  });

  next();
});

(async () => {
  // Run safe additive migrations before anything else.
  // These use IF NOT EXISTS so they are idempotent and safe to run on every boot.
  if (CUSTOMER_SERVICES_OPEN) try {
    const { db: migrationDb } = await import("./db");
    const { sql: sqlTag } = await import("drizzle-orm");
    await migrationDb.execute(sqlTag`ALTER TABLE users ADD COLUMN IF NOT EXISTS email_otp text`);
    await migrationDb.execute(sqlTag`ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified boolean NOT NULL DEFAULT false`);
    await migrationDb.execute(sqlTag`ALTER TABLE users ADD COLUMN IF NOT EXISTS google_id text`);
    await migrationDb.execute(sqlTag`ALTER TABLE users ALTER COLUMN password DROP NOT NULL`);
    await migrationDb.execute(sqlTag`DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_google_id_unique') THEN ALTER TABLE users ADD CONSTRAINT users_google_id_unique UNIQUE (google_id); END IF; END $$`);
  } catch (e: any) {
    console.error("[startup-migration] failed:", e?.message);
  }

  const server = await registerRoutes(app);

  // Preserve pre-launch records: do not start financial/background writers.
  if (CUSTOMER_SERVICES_OPEN) {
  // Cron-based ledger reconciliation — runs every 24 hours for all users.
  const { db: cronDb } = await import("./db");
  const { users: usersTable } = await import("@shared/schema");
  const { reconcileWalletBalances } = await import("./routes");

  const runReconciliation = async () => {
    try {
      const allUsers = await cronDb.select({ id: usersTable.id }).from(usersTable);
      for (const user of allUsers) {
        await reconcileWalletBalances(user.id, new Date()).catch((e: any) =>
          console.error(`[reconciliation] failed for userId=${user.id}`, e)
        );
      }
      log(`[reconciliation] completed for ${allUsers.length} user(s)`);
    } catch (e) {
      console.error("[reconciliation] cron error", e);
    }
  };

  // Schedule 24-hour reconciliation
  setInterval(runReconciliation, 24 * 60 * 60 * 1000);
  }

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    // Expose the original message for 4xx client errors; hide internals for 5xx.
    const message = status < 500 ? (err.message || "Request failed") : "Internal Server Error";

    // Log 5xx errors internally before responding (never after — that causes
    // "Cannot set headers after they are sent" crashes).
    if (status >= 500) console.error("[server error]", err);

    res.status(status).json({ message });
    // Do NOT re-throw here: the response is already sent. Re-throwing causes
    // Express to crash the request cycle and can trigger the unhandled-rejection
    // handler, producing duplicate error logs and broken client responses.
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (app.get("env") === "development") {
    // Vite is a devDependency and is not present on production runtimes
    // (DigitalOcean App Platform, etc.). Load `./vite` via a Function-
    // constructor dynamic import so esbuild's static analysis cannot inline
    // it into dist/index.js. This branch is never taken in production.
    const dynamicImport = new Function("p", "return import(p)") as (
      p: string,
    ) => Promise<typeof import("./vite")>;
    const { setupVite } = await dynamicImport("./vite.js");
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  // Respect the platform-injected PORT (Railway, DigitalOcean App Platform,
  // Heroku-style buildpacks all inject this). Fall back to 5000 for local
  // development. Bind to 0.0.0.0 — binding to localhost/127.0.0.1 would cause
  // platform routers to fail health checks with "Application failed to respond".
  const port = Number(process.env.PORT) || 5000;
  server.listen(port, "0.0.0.0", () => {
    console.log(`[express] serving on 0.0.0.0:${port}`);
  });
})();
