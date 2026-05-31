require('dotenv').config();
const app = require('./app');
const { getPool } = require('./config/db');

const port = Number(process.env.PORT || 3000);
const host = process.env.APP_HOST || 'localhost';

async function start() {
  try {
    await getPool();
    app.listen(port, () => {
      console.log(`Server started on port ${port}`);
      console.log(`API health: http://${host}:${port}/api/health`);
      console.log(`Public hotel info: http://${host}:${port}/api/public/hotel-info`);
    });
  } catch (error) {
    console.error('Failed to start server:', error.message);
    process.exit(1);
  }
}

start();
