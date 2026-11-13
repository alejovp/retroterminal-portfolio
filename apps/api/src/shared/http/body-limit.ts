import { bodyLimit } from 'hono/body-limit';
import { InvalidInputError } from './api-errors';

export const MAX_BODY_BYTES = 64 * 1024;

export const limitBodySize = bodyLimit({
  maxSize: MAX_BODY_BYTES,
  onError: () => {
    throw new InvalidInputError(413);
  },
});
