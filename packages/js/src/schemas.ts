import { z } from 'zod';

const MessageSchema = z.object({
    url: z.url(),
    method: z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS', 'HEAD']),
    body: z.string().optional(),
    headers: z.record(z.string(), z.array(z.string())).optional(),
    flow: z
        .object({
            key: z.string(),
            rate: z.number().positive(),
            period: z.number().positive(),
            concurrency: z.number().nonnegative().optional()
        })
        .strict()
        .optional(),
    retry: z.object({
        attempts: z.number(),
        delay: z.number(),
        strategy: z.enum(['fixed', 'exponential']).optional()
    })
        .strict()
        .optional(),
    delay: z.number().nonnegative().optional(),
});

export { MessageSchema }
