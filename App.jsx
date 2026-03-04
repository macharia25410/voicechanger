import React, { useState, useRef, useEffect } from 'react';
import './styles.css';

export default function App() {
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const audioContextRef = useRef(null);

  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [recordedBlob, setRecordedBlob] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [processedAudioUrl, setProcessedAudioUrl] = useState(null);
  const [jobId, setJobId] = useState(null);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState(null);

  // Voice customization state
  const [selectedLanguage, setSelectedLanguage] = useState('es');
  const [selectedGender, setSelectedGender] = useState('female');
  const [selectedTone, setSelectedTone] = useState('neutral');
  const [selectedAccent, setSelectedAccent] = useState('american');
  const [selectedProvider, setSelectedProvider] = useState('google');

  // Timer effect
  useEffect(() => {
    let interval;
    if (isRecording) {
      interval = setInterval(() => {
        setRecordingTime(t => t + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isRecording]);

  // Poll job status
  useEffect(() => {
    if (!jobId || !isProcessing) return;

    const interval = setInterval(async () => {
      try {
        const response = await fetch(`/api/status/${jobId}`);
        const data = await response.json();

        setProgress(data.progress || 0);

        if (data.status === 'completed') {
          setProcessedAudioUrl(data.result?.outputPath || data.result);
          setIsProcessing(false);
          setError(null);
        } else if (data.status === 'failed') {
          setError(data.error || 'Processing failed');
          setIsProcessing(false);
        }
      } catch (err) {
        console.error('Status check error:', err);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [jobId, isProcessing]);

  // Start recording
  const startRecording = async () => {
    try {
      setError(null);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioContextRef.current = new (window.AudioContext || window.webkitAudioContext)();

      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];
      setRecordingTime(0);

      mediaRecorder.ondataavailable = (event) => {
        audioChunksRef.current.push(event.data);
      };

      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/wav' });
        setRecordedBlob(audioBlob);
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
    } catch (err) {
      setError('Microphone access denied or not available');
      console.error('Recording error:', err);
    }
  };

  // Stop recording
  const stopRecording = () => {
    if (mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  // Process audio
  const processAudio = async () => {
    if (!recordedBlob) {
      setError('No audio recorded');
      return;
    }

    try {
      setError(null);
      setIsProcessing(true);
      setProgress(0);

      const formData = new FormData();
      formData.append('file', recordedBlob, 'recording.wav');
      formData.append('targetLanguage', selectedLanguage);
      formData.append('gender', selectedGender);
      formData.append('tone', selectedTone);
      formData.append('accent', selectedAccent);
      formData.append('provider', selectedProvider);

      const response = await fetch('/api/upload-process', {
        method: 'POST',
        body: formData
      });

      const data = await response.json();

      if (data.success) {
        setJobId(data.jobId);
        setProgress(10);
      } else {
        setError(data.error || 'Processing failed');
        setIsProcessing(false);
      }
    } catch (err) {
      setError(err.message);
      setIsProcessing(false);
      console.error('Processing error:', err);
    }
  };

  // Download audio
  const downloadAudio = () => {
    if (!processedAudioUrl) return;

    const link = document.createElement('a');
    link.href = processedAudioUrl;
    link.download = `voice-transformed-${Date.now()}.mp3`;
    link.click();
  };

  // Format time
  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className='container'>
      <div className='app-content'>
        {/* Header */}
        <div className='header'>
          <h1>🎤 Voice Changer</h1>
          <p>Transform your voice to any language, tone, or gender</p>
        </div>

        {/* Error message */}
        {error && (
          <div className='error-message'>
            ❌ {error}
            <button onClick={() => setError(null)} className='close-btn'>×</button>
          </div>
        )}

        {/* Recording Section */}
        <div className='section'>
          <h2>📝 Step 1: Record Your Voice</h2>
          <div className='recording-controls'>
            {!recordedBlob ? (
              <>
                {isRecording ? (
                  <>
                    <div className='timer'>{formatTime(recordingTime)}</div>
                    <button
                      onClick={stopRecording}
                      className='btn btn-danger'
                    >
                      ⏹️ Stop Recording
                    </button>
                  </>
                ) : (
                  <button
                    onClick={startRecording}
                    className='btn btn-primary'
                  >
                    🎙️ Start Recording
                  </button>
                )}
              </>
            ) : (
              <>
                <div className='success-message'>✅ Recording ready</div>
                <button
                  onClick={() => {
                    setRecordedBlob(null);
                    setProcessedAudioUrl(null);
                    setProgress(0);
                  }}
                  className='btn btn-secondary'
                >
                  🔄 Record Again
                </button>
              </>
            )}
          </div>
        </div>

        {/* Voice Customization */}
        {recordedBlob && (
          <div className='section'>
            <h2>🎨 Step 2: Customize Voice</h2>
            <div className='form-grid'>
              <div className='form-group'>
                <label>🌍 Language</label>
                <select
                  value={selectedLanguage}
                  onChange={(e) => setSelectedLanguage(e.target.value)}
                >
                  <option value='es'>Spanish</option>
                  <option value='fr'>French</option>
                  <option value='de'>German</option>
                  <option value='it'>Italian</option>
                  <option value='pt'>Portuguese</option>
                  <option value='ja'>Japanese</option>
                  <option value='zh'>Chinese</option>
                  <option value='ru'>Russian</option>
                  <option value='ar'>Arabic</option>
                  <option value='en'>English</option>
                </select>
              </div>

              <div className='form-group'>
                <label>👥 Gender</label>
                <select
                  value={selectedGender}
                  onChange={(e) => setSelectedGender(e.target.value)}
                >
                  <option value='male'>Male</option>
                  <option value='female'>Female</option>
                </select>
              </div>

              <div className='form-group'>
                <label>😊 Tone</label>
                <select
                  value={selectedTone}
                  onChange={(e) => setSelectedTone(e.target.value)}
                >
                  <option value='neutral'>Neutral</option>
                  <option value='happy'>Happy</option>
                  <option value='serious'>Serious</option>
                </select>
              </div>

              <div className='form-group'>
                <label>🌎 Accent</label>
                <select
                  value={selectedAccent}
                  onChange={(e) => setSelectedAccent(e.target.value)}
                >
                  <option value='american'>American</option>
                  <option value='british'>British</option>
                  <option value='australian'>Australian</option>
                  <option value='indian'>Indian</option>
                  <option value='spanish'>Spanish</option>
                </select>
              </div>

              <div className='form-group'>
                <label>🔊 Provider</label>
                <select
                  value={selectedProvider}
                  onChange={(e) => setSelectedProvider(e.target.value)}
                >
                  <option value='google'>Google Cloud</option>
                  <option value='elevenlabs'>ElevenLabs</option>
                  <option value='azure'>Azure Speech</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* Processing Section */}
        {recordedBlob && !isProcessing && !processedAudioUrl && (
          <div className='section'>
            <button
              onClick={processAudio}
              className='btn btn-success btn-large'
              disabled={isProcessing}
            >
              ⚡ Process Voice
            </button>
          </div>
        )}

        {/* Progress Section */}
        {isProcessing && (
          <div className='section'>
            <h2>⏳ Processing...</h2>
            <div className='progress-bar'>
              <div
                className='progress-fill'
                style={{ width: `${progress}%` }}
              ></div>
            </div>
            <p className='progress-text'>{progress}% complete</p>
          </div>
        )}

        {/* Result Section */}
        {processedAudioUrl && (
          <div className='section'>
            <h2>✅ Your Transformed Voice</h2>
            <div className='result-controls'>
              <audio
                src={processedAudioUrl}
                controls
                className='audio-player'
              />
              <button
                onClick={downloadAudio}
                className='btn btn-success'
              >
                ⬇️ Download
              </button>
              <button
                onClick={() => {
                  setRecordedBlob(null);
                  setProcessedAudioUrl(null);
                  setProgress(0);
                }}
                className='btn btn-secondary'
              >
                🔄 Try Again
              </button>
            </div>
          </div>
        )}

        {/* Features */}
        <div className='section features'>
          <h2>✨ Features</h2>
          <div className='feature-grid'>
            <div className='feature-card'>
              <span className='feature-icon'>🌍</span>
              <h3>12+ Languages</h3>
              <p>Transform to any language worldwide</p>
            </div>
            <div className='feature-card'>
              <span className='feature-icon'>👥</span>
              <h3>Gender & Tone</h3>
              <p>Change voice characteristics</p>
            </div>
            <div className='feature-card'>
              <span className='feature-icon'>⚡</span>
              <h3>Real-time</h3>
              <p>Instant voice transformation</p>
            </div>
            <div className='feature-card'>
              <span className='feature-icon'>📱</span>
              <h3>Mobile Ready</h3>
              <p>Works on all devices</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
