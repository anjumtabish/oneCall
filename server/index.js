import express from 'express';
import cors from 'cors';
import { initDb } from './db.js';
import { registerRoutes } from './routes.js';

const app = express();
app.use(cors());
app.use(express.json());

await initDb();
registerRoutes(app);

const PORT = process.env.PORT || 3002;

function tryListen(port) {
  const server = app.listen(port, () => console.log(`OneCall server http://localhost:${port}`));
  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`Port ${port} in use. Free it with: lsof -ti :${port} | xargs kill`);
      process.exit(1);
    }
    throw err;
  });
}

tryListen(PORT);
