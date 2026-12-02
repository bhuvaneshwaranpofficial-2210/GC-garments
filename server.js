import { register } from 'tsx/esm/api';

register();
import('./server/index.ts').catch((err) => {
  console.error('Failed to start Giriraj Garments server:', err);
  process.exit(1);
});
