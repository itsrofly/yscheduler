import "dotenv";
import { createServer } from "node:http";
import { once } from "node:events";
import Scheduler from "@yscheduler/sdk";

describe("Message delivery", () => {
  const scheduler = new Scheduler();
  const hostname = process.env.HOSTNAME || "localhost";

  test.concurrent("delivers a GET message to the target URL", async () => {
    const randomPath = Math.random().toString(36).substring(2, 12);
    let resolveDelivery: () => void = () => { };
    let rejectDelivery: (reason?: unknown) => void = () => { };

    const server = createServer((req, res) => {
      try {
        const { method, url } = req;
        const parsedUrl = new URL(url!, `http://${req.headers.host}`);

        expect(method).toBe("GET");
        expect(parsedUrl.pathname).toBe("/" + randomPath);

        res.statusCode = 200;
        res.setHeader("Content-Type", "text/plain");
        res.setHeader("Connection", "close");
        res.once("finish", resolveDelivery);
        res.end("It Works!");
      } catch (error) {
        res.statusCode = 500;
        res.end();
        rejectDelivery(error);
      }
    });

    server.listen(0, "0.0.0.0");
    await once(server, "listening");

    const address = server.address();
    if (!address || typeof address === "string") {
      server.close();
      throw new Error("Unable to determine the delivery test server port");
    }

    const delivery = new Promise<void>((resolve, reject) => {
      resolveDelivery = resolve;
      rejectDelivery = reject;
      server.once("error", reject);
    });

    try {
      await scheduler.createMessage({
        url: `http://${hostname}:${address.port}/${randomPath}`,
        method: "GET",
      });
      await delivery;
    } finally {
      if (server.listening) {
        server.close();
      }
    }
  });

  test.concurrent(
    "delivers a POST message with allowed HEADERS and the same BODY",
    async () => {
      const randomPath = Math.random().toString(36).substring(2, 12);
      const authToken = Math.random().toString(36).substring(2, 12);
      const customHeader = Math.random().toString(36).substring(2, 12);
      const body = { message: "Hello World" };
      let resolveDelivery: () => void = () => { };
      let rejectDelivery: (reason?: unknown) => void = () => { };

      const server = createServer(async (req, res) => {
        try {
          const bodyChunks: Buffer[] = [];
          for await (const chunk of req) {
            bodyChunks.push(Buffer.from(chunk));
          }

          const { method, url, headers } = req;
          const parsedUrl = new URL(url!, `http://${req.headers.host}`);

          expect(method).toBe("POST");
          expect(parsedUrl.pathname).toBe("/" + randomPath);
          expect(headers["content-type"]).toBe("application/json");
          expect(headers.authorization).toBe("Bearer " + authToken);
          expect(headers["my-custom-header"]).toBe(customHeader);

          expect(
            JSON.parse(Buffer.concat(bodyChunks).toString("utf8")),
          ).toEqual(body);

          res.statusCode = 200;
          res.setHeader("Content-Type", "text/plain");
          res.setHeader("Connection", "close");
          res.once("finish", resolveDelivery);
          res.end("It Works!");
        } catch (error) {
          res.statusCode = 500;
          res.end();
          rejectDelivery(error);
        }
      });

      server.listen(0, "0.0.0.0");
      await once(server, "listening");

      const address = server.address();
      if (!address || typeof address === "string") {
        server.close();
        throw new Error("Unable to determine the delivery test server port");
      }

      const delivery = new Promise<void>((resolve, reject) => {
        resolveDelivery = resolve;
        rejectDelivery = reject;
        server.once("error", reject);
      });

      try {
        await scheduler.createMessage({
          url: `http://${hostname}:${address.port}/${randomPath}`,
          method: "POST",
          body: JSON.stringify(body),
          headers: {
            "Content-Type": ["application/json"],
            Authorization: ["Bearer " + authToken],
            "My-Custom-Header": [customHeader],
          },
        });
        await delivery;
      } finally {
        if (server.listening) {
          server.close();
        }
      }
    },
  );

  test.concurrent(
    "does not forward USER-SUPPLIED SCHEDULER HEADERS",
    async () => {
      const randomPath = Math.random().toString(36).substring(2, 12);
      let resolveDelivery: () => void = () => { };
      let rejectDelivery: (reason?: unknown) => void = () => { };

      const server = createServer((req, res) => {
        try {
          const { method, url, headers } = req;
          const parsedUrl = new URL(url!, `http://${req.headers.host}`);

          expect(method).toBe("GET");
          expect(parsedUrl.pathname).toBe("/" + randomPath);
          expect(headers["scheduler-something"]).toBeUndefined();
          expect(headers["scheduler-don't"]).toBeUndefined();
          expect(headers["scheduler-message-id"]).not.toBe("must-not-be-this");
          expect(headers["scheduler-message-id"]).toBeTruthy();

          res.statusCode = 200;
          res.setHeader("Content-Type", "text/plain");
          res.setHeader("Connection", "close");
          res.once("finish", resolveDelivery);
          res.end("It Works!");
        } catch (error) {
          res.statusCode = 500;
          res.end();
          rejectDelivery(error);
        }
      });

      server.listen(0, "0.0.0.0");
      await once(server, "listening");

      const address = server.address();
      if (!address || typeof address === "string") {
        server.close();
        throw new Error("Unable to determine the delivery test server port");
      }

      const delivery = new Promise<void>((resolve, reject) => {
        resolveDelivery = resolve;
        rejectDelivery = reject;
        server.once("error", reject);
      });

      try {
        await scheduler.createMessage({
          url: `http://${hostname}:${address.port}/${randomPath}`,
          method: "GET",
          headers: {
            "scheduler-something": ["must-not-be-forwarded"],
            "SCHEDULER-DON'T": ["must-not-be-forwarded"],
            "Scheduler-Message-Id": ["must-not-be-this"],
          },
        });
        await delivery;
      } finally {
        if (server.listening) {
          server.close();
        }
      }
    },
  );

  test.concurrent(
    "includes a VERIFIABLE SCHEDULER-AUTHORIZATION TOKEN",
    async () => {
      const randomPath = Math.random().toString(36).substring(2, 12);
      const invalidToken = Math.random().toString(36).substring(2, 12);
      let targetUrl = "";
      let resolveDelivery: () => void = () => { };
      let rejectDelivery: (reason?: unknown) => void = () => { };

      const server = createServer(async (req, res) => {
        try {
          const { method, url, headers } = req;
          const parsedUrl = new URL(url!, `http://${req.headers.host}`);
          const authorizationHeader = headers["scheduler-authorization"];
          const authorization = Array.isArray(authorizationHeader)
            ? authorizationHeader[0]
            : authorizationHeader;

          expect(method).toBe("GET");
          expect(parsedUrl.pathname).toBe("/" + randomPath);
          expect(authorization).toMatch(/^Bearer .+/);
          if (!authorization?.startsWith("Bearer ")) {
            throw new Error("Missing scheduler authorization bearer token");
          }

          const token = authorization.slice("Bearer ".length);

          await expect(
            scheduler.verifyMessage(invalidToken, undefined, targetUrl),
          ).rejects.toThrow();

          await expect(
            scheduler.verifyMessage(
              token,
              undefined,
              targetUrl + "invalid-url",
            ),
          ).rejects.toThrow();

          await expect(
            scheduler.verifyMessage(token, "invalid-body", targetUrl),
          ).rejects.toThrow();

          await scheduler.verifyMessage(token, undefined, targetUrl);

          res.statusCode = 200;
          res.setHeader("Content-Type", "text/plain");
          res.setHeader("Connection", "close");
          res.once("finish", resolveDelivery);
          res.end("It Works!");
        } catch (error) {
          res.statusCode = 500;
          res.end();
          rejectDelivery(error);
        }
      });

      server.listen(0, "0.0.0.0");
      await once(server, "listening");

      const address = server.address();
      if (!address || typeof address === "string") {
        server.close();
        throw new Error("Unable to determine the delivery test server port");
      }
      targetUrl = `http://${hostname}:${address.port}/${randomPath}`;

      const delivery = new Promise<void>((resolve, reject) => {
        resolveDelivery = resolve;
        rejectDelivery = reject;
        server.once("error", reject);
      });

      try {
        await scheduler.createMessage({
          url: targetUrl,
          method: "GET",
        });
        await delivery;
      } finally {
        if (server.listening) {
          server.close();
        }
      }
    },
  );

  test.concurrent("delivers a message with SPECIFIED DELAY", async () => {
    const randomPath = Math.random().toString(36).substring(2, 12);
    const delay = 4000;

    let resolveDelivery: () => void = () => { };
    let rejectDelivery: (reason?: unknown) => void = () => { };
    let startTime: number;

    const server = createServer((req, res) => {
      try {
        const endTime = performance.now();

        const { method, url, headers } = req;
        const parsedUrl = new URL(url!, `http://${req.headers.host}`);

        const delayHeader = Number(headers["scheduler-delay"]);
        const deliverTime = endTime - startTime;

        expect(method).toBe("GET");
        expect(parsedUrl.pathname).toBe("/" + randomPath);
        expect(delayHeader).toBe(delay);
        expect(deliverTime).toBeGreaterThanOrEqual(delay);

        res.statusCode = 200;
        res.setHeader("Content-Type", "text/plain");
        res.setHeader("Connection", "close");
        res.once("finish", resolveDelivery);
        res.end("It Works!");
      } catch (error) {
        res.statusCode = 500;
        res.end();
        rejectDelivery(error);
      }
    });

    server.listen(0, "0.0.0.0");
    await once(server, "listening");

    const address = server.address();
    if (!address || typeof address === "string") {
      server.close();
      throw new Error("Unable to determine the delivery test server port");
    }

    const delivery = new Promise<void>((resolve, reject) => {
      resolveDelivery = resolve;
      rejectDelivery = reject;
      server.once("error", reject);
    });

    try {
      await scheduler
        .createMessage({
          url: `http://${hostname}:${address.port}/${randomPath}`,
          method: "GET",
          delay,
        })
        .then(() => {
          startTime = performance.now();
        });
      await delivery;
    } finally {
      if (server.listening) {
        server.close();
      }
    }
  });

  test.concurrent("delivers a message with SPECIFIED FLOW", async () => {
    const randomPath = Math.random().toString(36).substring(2, 12);
    const period = 2000;
    const messages = 3;

    let sent = 0;
    let startTime: number;
    let resolveDelivery: () => void = () => { };
    let rejectDelivery: (reason?: unknown) => void = () => { };

    const server = createServer((req, res) => {
      try {
        const endTime = performance.now();

        const { method, url, headers } = req;
        const parsedUrl = new URL(url!, `http://${req.headers.host}`);

        const ratePeriodHeader = Number(headers["scheduler-rate-period"]);

        const deliverTime = endTime - startTime;
        const minDeliverTime = period * sent++;

        expect(method).toBe("GET");
        expect(parsedUrl.pathname).toBe("/" + randomPath);
        expect(ratePeriodHeader).toBe(period);
        expect(deliverTime).toBeGreaterThanOrEqual(minDeliverTime);

        res.statusCode = 200;
        res.setHeader("Content-Type", "text/plain");
        res.setHeader("Connection", "close");

        if (sent === messages) {
          res.once("finish", resolveDelivery);
        }
        res.end("It Works!");
      } catch (error) {
        res.statusCode = 500;
        res.end();
        rejectDelivery(error);
      }
    });

    server.listen(0, "0.0.0.0");
    await once(server, "listening");

    const address = server.address();
    if (!address || typeof address === "string") {
      server.close();
      throw new Error("Unable to determine the delivery test server port");
    }

    const delivery = new Promise<void>((resolve, reject) => {
      resolveDelivery = resolve;
      rejectDelivery = reject;
      server.once("error", reject);
    });

    try {
      Promise.all(
        Array.from({ length: messages }, () => {
          scheduler.createMessage({
            url: `http://${hostname}:${address.port}/${randomPath}`,
            method: "GET",
            flow: {
              key: "one-by-one",
              rate: 1,
              concurrency: 1,
              period,
            },
          });
        }),
      ).then(() => {
        startTime = performance.now();
      });

      await delivery;
    } finally {
      if (server.listening) {
        server.close();
      }
    }
  });

  test.concurrent("delivers a message with EXPONENTIAL RETRY", async () => {
    const randomPath = Math.random().toString(36).substring(2, 12);
    const attempts = 4;
    const delay = 500;
    let attemptsMade = 0;
    let minDeliverTime = 0;
    let startTime: number;
    let resolveDelivery: () => void = () => { };
    let rejectDelivery: (reason?: unknown) => void = () => { };

    const server = createServer((req, res) => {
      try {
        const endTime = performance.now();
        const { method, url, headers } = req;
        const parsedUrl = new URL(url!, `http://${req.headers.host}`);

        const attemptsMadeHeader = Number(headers["scheduler-attempts-made"]);
        const retryDelayHeader = Number(headers["scheduler-retry-delay"]);
        const exponentialDelay =
          attemptsMade - 1 < 0 ? 0 : Math.pow(2, attemptsMade - 1) * delay;

        const deliverTime = endTime - startTime;
        minDeliverTime += exponentialDelay;

        expect(method).toBe("GET");
        expect(parsedUrl.pathname).toBe("/" + randomPath);
        expect(attemptsMadeHeader).toBe(attemptsMade);
        expect(retryDelayHeader).toBe(exponentialDelay);
        expect(deliverTime).toBeGreaterThanOrEqual(minDeliverTime);

        if (++attemptsMade === attempts) {
          res.statusCode = 200;
          res.setHeader("Content-Type", "text/plain");
          res.setHeader("Connection", "close");
          res.once("finish", resolveDelivery);
          res.end("It Works!");
        } else {
          res.statusCode = 500;
          res.setHeader("Content-Type", "text/plain");
          res.setHeader("Connection", "close");
          res.end("Intentional failure!");
        }
      } catch (error) {
        res.statusCode = 500;
        res.end();
        rejectDelivery(error);
      }
    });

    server.listen(0, "0.0.0.0");
    await once(server, "listening");

    const address = server.address();
    if (!address || typeof address === "string") {
      server.close();
      throw new Error("Unable to determine the delivery test server port");
    }

    const delivery = new Promise<void>((resolve, reject) => {
      resolveDelivery = resolve;
      rejectDelivery = reject;
      server.once("error", reject);
    });

    try {
      await scheduler
        .createMessage({
          url: `http://${hostname}:${address.port}/${randomPath}`,
          method: "GET",
          retry: {
            attempts,
            delay,
            strategy: "exponential",
          },
        })
        .then(() => {
          startTime = performance.now();
        });
      await delivery;
    } finally {
      if (server.listening) {
        server.close();
      }
    }
  });

  test.concurrent("delivers a message with FIXED RETRY", async () => {
    const randomPath = Math.random().toString(36).substring(2, 12);
    const attempts = 4;
    const delay = 1000;

    let attemptsMade = 0;
    let startTime: number;
    let resolveDelivery: () => void = () => { };
    let rejectDelivery: (reason?: unknown) => void = () => { };

    const server = createServer((req, res) => {
      try {
        const endTime = performance.now();
        const { method, url, headers } = req;
        const parsedUrl = new URL(url!, `http://${req.headers.host}`);

        const attemptsMadeHeader = Number(headers["scheduler-attempts-made"]);
        const retryDelayHeader = Number(headers["scheduler-retry-delay"]);

        const deliverTime = endTime - startTime;
        const minDeliverTime = attemptsMade * delay;

        expect(method).toBe("GET");
        expect(parsedUrl.pathname).toBe("/" + randomPath);
        expect(attemptsMadeHeader).toBe(attemptsMade);
        expect(retryDelayHeader).toBe(attemptsMade ? delay : 0);
        expect(deliverTime).toBeGreaterThanOrEqual(minDeliverTime);

        if (++attemptsMade === attempts) {
          res.statusCode = 200;
          res.setHeader("Content-Type", "text/plain");
          res.setHeader("Connection", "close");
          res.once("finish", resolveDelivery);
          res.end("It Works!");
        } else {
          res.statusCode = 500;
          res.setHeader("Content-Type", "text/plain");
          res.setHeader("Connection", "close");
          res.end("Intentional failure!");
        }
      } catch (error) {
        res.statusCode = 500;
        res.end();
        rejectDelivery(error);
      }
    });

    server.listen(0, "0.0.0.0");
    await once(server, "listening");

    const address = server.address();
    if (!address || typeof address === "string") {
      server.close();
      throw new Error("Unable to determine the delivery test server port");
    }

    const delivery = new Promise<void>((resolve, reject) => {
      resolveDelivery = resolve;
      rejectDelivery = reject;
      server.once("error", reject);
    });

    try {
      await scheduler
        .createMessage({
          url: `http://${hostname}:${address.port}/${randomPath}`,
          method: "GET",
          retry: {
            attempts,
            delay,
            strategy: "fixed"
          },
        })
        .then(() => {
          startTime = performance.now();
        });
      await delivery;
    } finally {
      if (server.listening) {
        server.close();
      }
    }
  });
});
