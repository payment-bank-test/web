import { z } from 'zod';

// Sin `eval`: la política de seguridad del sitio lo bloquea.
z.config({ jitless: true });

export { z };
