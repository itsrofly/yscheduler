import "dotenv"
import { createServer } from 'node:http'
import { once } from 'node:events'
import Scheduler from '@yscheduler/sdk'

describe('Message delivery', () => {
  const scheduler = new Scheduler()
  const hostname = process.env.HOSTNAME || 'localhost'

  test('delivers a GET message to the target URL', async () => {
    const randomPath = Math.random().toString(36).substring(2, 12);
    let resolveDelivery: () => void = () => {};
    let rejectDelivery: (reason?: unknown) => void = () => {};

    const server = createServer((req, res) => {
      try {
        const { method, url } = req;
        const parsedUrl = new URL(url!, `http://${req.headers.host}`);

        expect(method).toBe('GET');
        expect(parsedUrl.pathname).toBe('/' + randomPath);

        res.statusCode = 200;
        res.setHeader('Content-Type', 'text/plain');
        res.setHeader('Connection', 'close');
        res.once('finish', resolveDelivery);
        res.end('Hello World');
      } catch (error) {
        res.statusCode = 500;
        res.end();
        rejectDelivery(error);
      }
    });

    server.listen(0, '0.0.0.0');
    await once(server, 'listening');

    const address = server.address();
    if (!address || typeof address === 'string') {
      server.close();
      throw new Error('Unable to determine the delivery test server port');
    }

    const delivery = new Promise<void>((resolve, reject) => {
      resolveDelivery = resolve;
      rejectDelivery = reject;
      server.once('error', reject);
    });

    try {
      await scheduler.createMessage({
        url: `http://${hostname}:${address.port}/${randomPath}`,
        method: 'GET',
      });
      await delivery;
    } finally {
      if (server.listening) {
        server.close();
      }
    }
  });
});