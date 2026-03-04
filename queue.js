const Queue = require('bull');
const Redis = require('ioredis');
const fs = require('fs');
const path = require('path');

// Initialize Redis connection
const redisClient = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

// Create Bull queue
const voiceQueue = new Queue('voice-processing', {
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: process.env.REDIS_PORT || 6379
  }
});

// Import providers
const { processWithElevenLabs } = require('./providers/elevenlabs');
const { processWithGoogle } = require('./providers/google');
const { processWithAzure } = require('./providers/azure');

// Queue job processor
voiceQueue.process(async (job) => {
  const { filePath, targetLanguage, gender, tone, accent, provider } = job.data;

  try {
    // Update progress
    await job.progress(10);

    // Validate file exists
    if (!fs.existsSync(filePath)) {
      throw new Error('Audio file not found');
    }

    let outputPath;

    // Route to appropriate provider
    switch (provider) {
      case 'elevenlabs':
        await job.progress(30);
        outputPath = await processWithElevenLabs({
          filePath,
          targetLanguage,
          gender,
          tone
        });
        break;

      case 'google':
        await job.progress(30);
        outputPath = await processWithGoogle({
          filePath,
          targetLanguage,
          gender,
          tone,
          accent
        });
        break;

      case 'azure':
        await job.progress(30);
        outputPath = await processWithAzure({
          filePath,
          targetLanguage,
          gender,
          tone
        });
        break;

      default:
        throw new Error(`Unknown provider: ${provider}`);
    }

    // Mock processing - echo back in 3 seconds
    await new Promise(resolve => setTimeout(resolve, 3000));
    await job.progress(90);

    return {
      success: true,
      outputPath,
      duration: 5.2,
      format: 'wav'
    };
  } catch (error) {
    console.error('Queue processing error:', error);
    throw error;
  }
});

// Event handlers
voiceQueue.on('completed', (job, result) => {
  console.log(`Job ${job.id} completed:`, result);
});

voiceQueue.on('failed', (job, err) => {
  console.error(`Job ${job.id} failed:`, err.message);
});

voiceQueue.on('progress', (job, progress) => {
  console.log(`Job ${job.id} progress: ${progress}%`);
});

module.exports = { voiceQueue, redisClient };
