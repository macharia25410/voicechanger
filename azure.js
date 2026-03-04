const fs = require('fs');
const sdk = require('microsoft-cognitiveservices-speech-sdk');

const processWithAzure = async ({
  filePath,
  targetLanguage,
  gender,
  tone
}) => {
  const speechKey = process.env.AZURE_SPEECH_KEY;
  const speechRegion = process.env.AZURE_SPEECH_REGION;

  if (!speechKey || !speechRegion) {
    console.warn('Azure Speech credentials not set, using mock response');
    return `./outputs/mock_azure_${Date.now()}.wav`;
  }

  try {
    // Create audio config from file
    const audioConfig = sdk.AudioConfig.fromWavFileInput(filePath);
    
    // Create speech config
    const speechConfig = sdk.SpeechConfig.fromSubscription(
      speechKey,
      speechRegion
    );

    // Set output audio configuration
    const outputAudioConfig = sdk.AudioConfig.fromDefaultSpeakerOutput();

    // Create recognizer for transcription
    const recognizer = new sdk.SpeechRecognizer(
      speechConfig,
      audioConfig
    );

    // Recognize speech
    return new Promise((resolve, reject) => {
      recognizer.recognizeOnceAsync(result => {
        if (result.reason === sdk.ResultReason.RecognizedSpeech) {
          console.log('Recognized text:', result.text);

          // Create synthesizer for TTS
          const ttsConfig = sdk.SpeechSynthesisOutputConfig.fromAudioFileOutput(
            `./outputs/azure_${Date.now()}.wav`
          );

          const synthesizer = new sdk.SpeechSynthesizer(
            speechConfig,
            ttsConfig
          );

          // Build SSML for synthesis
          const ssml = buildSSML(
            result.text,
            targetLanguage,
            gender,
            tone
          );

          synthesizer.speakSsmlAsync(ssml, result => {
            if (result.reason === sdk.SynthesizerReason.SynthesizingAudioCompleted) {
              const outputPath = `./outputs/azure_${Date.now()}.wav`;
              resolve(outputPath);
            } else {
              reject(new Error('Speech synthesis failed'));
            }
            synthesizer.close();
          });
        } else {
          reject(new Error('Speech recognition failed'));
        }
        recognizer.close();
      });
    });
  } catch (error) {
    console.error('Azure Speech error:', error.message);
    throw new Error('Azure Speech processing failed');
  }
};

// Build SSML for Azure Speech Synthesis
const buildSSML = (text, targetLanguage, gender, tone) => {
  const langMap = {
    'es': 'es-ES',
    'fr': 'fr-FR',
    'de': 'de-DE',
    'it': 'it-IT',
    'ja': 'ja-JP',
    'zh': 'zh-CN',
    'pt': 'pt-BR',
    'ru': 'ru-RU',
    'en': 'en-US'
  };

  const voice = gender === 'female' ? 'neural' : 'neural';
  const lang = langMap[targetLanguage] || 'en-US';
  
  // Pitch adjustment based on tone
  const pitchMap = {
    'happy': '+20%',
    'serious': '-10%',
    'neutral': '0%'
  };
  const pitch = pitchMap[tone] || '0%';

  return `
    <speak version='1.0' xml:lang='${lang}'>
      <voice name='${gender === "female" ? "female" : "male"}'>
        <prosody pitch='${pitch}'>
          ${text}
        </prosody>
      </voice>
    </speak>
  `.trim();
};

module.exports = { processWithAzure };
