import type { Server } from 'http';
import { createApp } from './app';
import { config, validateConfig } from './config';
import { connectDatabase, disconnectDatabase } from './config/database';
import { getRedisClient, disconnectRedis } from './config/redis';
import { startScheduler } from './jobs';

let server: Server | null = null;
let isShuttingDown = false;

async function gracefulShutdown(signal: string): Promise<void> {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log(`${signal} received, shutting down gracefully...`);

  try {
    if (server) {
      await new Promise<void>((resolve, reject) => {
        server!.close((err) => (err ? reject(err) : resolve()));
      });
      server = null;
      console.log('HTTP server closed');
    }
    await disconnectRedis();
    await disconnectDatabase();
    console.log('Shutdown complete');
    process.exit(0);
  } catch (err) {
    console.error('Error during shutdown:', err);
    process.exit(1);
  }
}

async function bootstrap(): Promise<void> {
  console.log('Starting Suitenote API server...');
  console.log('Node version:', process.version);
  console.log('Environment:', process.env.NODE_ENV);

  try {
    validateConfig();
    console.log('Config validated');

    const app = createApp();
    console.log('Express app created');

    console.log(`Attempting to listen on port ${config.port}...`);
    server = app.listen(config.port, '0.0.0.0', () => {
      console.log(`
========================================
  Suitenote API Server
========================================
  Environment: ${config.env}
  Port: ${config.port}
  API URL: ${config.apiUrl}
  Listening on: 0.0.0.0:${config.port}
========================================
      `);
    });

    server.on('error', (err) => {
      console.error('Server error:', err);
    });

    try {
      await connectDatabase();
    } catch (dbError) {
      console.error('Database connection failed:', dbError);
    }

    const redis = getRedisClient();
    if (!redis) {
      console.log('Running without Redis - some features may be limited');
    }

    startScheduler();

    // Graceful shutdown so Railway (SIGTERM) and local Ctrl+C (SIGINT) exit with code 0
    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
  process.exit(1);
});

bootstrap();
// Force rebuild Wed Feb 18 13:31:30 EST 2026
