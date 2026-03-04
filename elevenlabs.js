const axios = require('axios');
const fs = require('fs');

const processWithElevenLabs = async ({
  filePath,
  targetLanguage,
  gender,
  tone
}) => {
  const apiKey = process.env.ELEVENLABS_API_KEY;

  if (!apiKey) {
    console.warn('ElevenLabs API key not set, using mock response');
    // Mock response
    return `./outputs/mock_elevenlabs_${Date.now()}.mp3`;
  }

  try {
    // ElevenLabs uses text input, not audio
    // For audio transformation, you'd need to transcribe first
    
    const voiceId = gender === 'female' ? 'EXAVITQu4vr4xnSDxMaL' : 'AZnzlk1XvdBFFXlQrKsT';
    
    const response = await axios.post(
      `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`,
      {
        text: 'Voice transformation in progress',
        model_id: 'eleven_monolingual_v1'
      },
      {
        headers: {
          'xi-api-key': apiKey,
          'Content-Type': 'application/json'
        },
        responseType: 'arraybuffer'
      }
    );

    // Save output
    const outputPath = `./outputs/elevenlabs_${Date.now()}.mp3`;
    fs.writeFileSync(outputPath, response.data);
    return outputPath;
  } catch (error) {
    console.error('ElevenLabs error:', error.message);
    throw new Error('ElevenLabs processing failed');
  }
};

module.exports = { processWithElevenLabs };
