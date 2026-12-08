import { app, connectMongo } from '../server/src/index.js';

export default async function handler(req, res) {
  await connectMongo();
  return app(req, res);
}
