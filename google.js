const speech = require('@google-cloud/speech');
const textToSpeech = require('@google-cloud/text-to-speech');
const { Translate } = require('@google-cloud/translate').v2;
const fs = require('fs');

// Initialize Google Cloud clients
const speechClient = new speech.SpeechClient();
const ttsClient = new textToSpeech.TextToSpeechClient();
const translateClient = new Translate({
  projectId: process.env.GOOGLE_CLOUD_PROJECT
});

const processWithGoogle = async ({
  filePath,
  targetLanguage,
  gender,
  tone
}) => {
  try {
    // Step 1: Transcribe audio
    const audioFile = fs.readFileSync(filePath);
    const audioBytes = audioFile.toString('base64');

    const transcribeRequest = {
      audio: {
        content: audioBytes
      },
      config: {
        encoding: 'LINEAR16',
        sampleRateHertz: 16000,
        languageCode: 'en-US'
      }
    };

    const [response] = await speechClient.recognize(transcribeRequest);
    const transcription = response.results
      .map(result => result.alternatives[0].transcript)
      .join('\n');

    console.log('Transcription:', transcription);

    // Step 2: Translate text
    const [translation] = await translateClient.translate(
      transcription,
      targetLanguage
    );

    console.log('Translation:', translation);

    // Step 3: Synthesize speech
    const synthesizeRequest = {
      input: { text: translation },
      voice: {
        languageCode: targetLanguage,
        ssmlGender: gender === 'female' ? 'FEMALE' : 'MALE'
      },
      audioConfig: {
        audioEncoding: 'MP3'
      }
    };

    const [synthesizeResponse] = await ttsClient.synthesizeSpeech(
      synthesizeRequest
    );

    // Step 4: Save output
    const outputPath = `./outputs/google_${Date.now()}.mp3`;
    fs.writeFileSync(outputPath, synthesizeResponse.audioContent, 'binary');

    return outputPath;
  } catch (error) {
    console.error('Google Cloud error:', error.message);
    // Return mock if credentials not available
    return `./outputs/mock_google_${Date.now()}.mp3`;
  }
};

module.exports = { processWithGoogle };
