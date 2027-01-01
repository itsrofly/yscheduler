import { z } from 'zod';

const MessageSchema = z
    .object({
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
    })
    .refine(
        (val) => {
            const method = val.method;

            if (['POST', 'PUT', 'PATCH'].includes(method)) {
                // These must have a body
                return !!val.body && Object.keys(val.body).length > 0;
            } else {
                // Other methods must NOT have a body
                return !val.body;
            }
        },
        {
            message:
                'Body is required for POST, PUT, PATCH and forbidden for other HTTP methods',
        },
    );

export { MessageSchema }
