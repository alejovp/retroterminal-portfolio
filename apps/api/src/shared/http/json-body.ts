import { validator } from 'hono/validator';
import type { z } from 'zod';
import { InvalidInputError } from './api-errors';

export function jsonBody<T extends z.ZodType>(schema: T) {
  return validator('json', (value) => {
    const parsed = schema.safeParse(value);

    if (!parsed.success) {
      throw new InvalidInputError();
    }

    return parsed.data as z.output<T>;
  });
}
