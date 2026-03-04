require('dotenv').config();

const express = require('express');
const cors = require('cors');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');
const rateLimit = require('express-rate-limit');
const fs = require('fs');
const path = require('path');

const { authenticateApiKey } = require('./auth');
const jobsStore = require('./jobsStore');
const { voiceQueue } = require('./queue');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(express.json());
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '60000'),
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100'),
  message: 'Too many requests, please try again later.'
});

app.use('/api/', limiter);

// File upload setup
const uploadDir = process.env.UPLOAD_DIR || './uploads';
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: parseInt(process.env.MAX_FILE_SIZE || '52428800') },
  fileFilter: (req, file, cb) => {
    const allowedMimes = [
      'audio/wav',
      'audio/mpeg',
      'audio/ogg',
      'audio/webm'
    ];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file format. Allowed: WAV, MP3, OGG, WebM'));
    }
  }
});

// Routes
// Health Check
app.get('/health', (req, res) => {
  res.json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// API Info
app.get('/api/info', (req, res) => {
  res.json({
    name: 'Voice Changer API',
    version: '1.0.0',
    endpoints: {
      upload: 'POST /api/upload-process',
      status: 'GET /api/status/:jobId',
      providers: 'GET /api/providers',
      health: 'GET /health'
    }
  });
});

// Get available providers
app.get('/api/providers', (req, res) => {
  res.json({
    providers: [
      {
        name: 'ElevenLabs',
        id: 'elevenlabs',
        description: 'Natural-sounding TTS with voice cloning',
        languages: ['en', 'es', 'fr', 'de', 'it', 'pt', 'pl', 'ru', 'ja', 'zh']
      },
      {
        name: 'Google Cloud',
        id: 'google',
        description: 'Speech-to-Text, Translation, and TTS',
        languages: ['en', 'es', 'fr', 'de', 'it', 'pt', 'zh', 'ja', 'ru', 'ar']
      },
      {
        name: 'Azure Speech',
        id: 'azure',
        description: 'SSML-powered speech synthesis',
        languages: ['en', 'es', 'fr', 'de', 'it', 'pt', 'zh', 'ja', 'ru']
      }
    ],
    genders: ['male', 'female'],
    tones: ['neutral', 'happy', 'serious'],
    accents: ['american', 'british', 'australian', 'indian', 'spanish']
  });
});

// Upload and process audio
app.post('/api/upload-process',
  authenticateApiKey,
  upload.single('file'),
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
      }

      const {
        targetLanguage = 'es',
        gender = 'female',
        tone = 'neutral',
        accent = 'american',
        provider = 'google'
      } = req.body;

      // Validate inputs
      if (!['male', 'female'].includes(gender)) {
        return res.status(400).json({ error: 'Invalid gender' });
      }

      if (!['neutral', 'happy', 'serious'].includes(tone)) {
        return res.status(400).json({ error: 'Invalid tone' });
      }

      // Create job
      const jobId = uuidv4();
      const jobData = {
        filePath: req.file.path,
        targetLanguage,
        gender,
        tone,
        accent,
        provider
      };

      // Add to queue
      const job = await voiceQueue.add(jobData, {
        jobId,
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 2000
        },
        removeOnComplete: false
      });

      // Store job info
      jobsStore.createJob(jobId, {
        fileName: req.file.originalname,
        fileSize: req.file.size,
        ...jobData
      });

      res.json({
        success: true,
        jobId,
        status: 'processing',
        message: 'Your voice transformation is being processed'
      });
    } catch (error) {
      console.error('Upload error:', error);
      res.status(500).json({
        error: 'Upload failed',
        message: error.message
      });
    }
  }
);

// Get job status
app.get('/api/status/:jobId', authenticateApiKey, async (req, res) => {
  try {
    const { jobId } = req.params;
    const job = await voiceQueue.getJob(jobId);

    if (!job) {
      const storedJob = jobsStore.getJob(jobId);
      if (!storedJob) {
        return res.status(404).json({ error: 'Job not found' });
      }
      return res.json(storedJob);
    }

    const progress = job._progress || 0;
    const status = job.isCompleted() ? 'completed'
      : job.isFailed() ? 'failed'
        : job.isActive() ? 'processing'
          : 'pending';

    const data = {
      jobId,
      status,
      progress,
      data: job.data
    };

    if (job.isCompleted()) {
      data.result = job.returnvalue;
      data.completedAt = new Date(job.finishedOn).toISOString();
    }

    if (job.isFailed()) {
      data.error = job.failedReason;
    }

    res.json(data);
  } catch (error) {
    console.error('Status error:', error);
    res.status(500).json({
      error: 'Status check failed',
      message: error.message
    });
  }
});

// Error handling middleware
app.use((error, req, res, next) => {
  console.error('Error:', error);

  if (error instanceof multer.MulterError) {
    return res.status(400).json({
      error: 'File upload error',
      message: error.message
    });
  }

  res.status(error.status || 500).json({
    error: error.name || 'Internal Server Error',
    message: error.message
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: 'Not Found',
    message: `Route ${req.method} ${req.path} not found`
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`🎤 Voice Changer API running on http://localhost:${PORT}`);
  console.log(`📡 API Info: http://localhost:${PORT}/api/info`);
  console.log(`🏥 Health: http://localhost:${PORT}/health`);
});

module.exports = app;
