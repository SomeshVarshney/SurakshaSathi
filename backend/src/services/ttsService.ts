import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import { SupportedLanguage } from '../schemas/apiSchemas';

export type FemaleEdgeVoice = 'hi-IN-SwaraNeural' | 'en-IN-NeerjaNeural';

export function getEdgeVoiceForLanguage(language: SupportedLanguage): FemaleEdgeVoice {
  if (language === 'en-IN') {
    return 'en-IN-NeerjaNeural';
  }
  // Both Hindi and Hinglish use SwaraNeural (female)
  return 'hi-IN-SwaraNeural';
}

export async function synthesizeWithEdgeTTS(
  text: string,
  language: SupportedLanguage
): Promise<{ audioBuffer: Buffer; voice: FemaleEdgeVoice }> {
  const voice = getEdgeVoiceForLanguage(language);
  const tts = new MsEdgeTTS();
  await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);

  const { audioStream } = await tts.toStream(text);
  const chunks: Buffer[] = [];

  await new Promise<void>((resolve, reject) => {
    audioStream.on('data', (chunk: Buffer | Uint8Array) => {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    });
    audioStream.on('end', () => resolve());
    audioStream.on('error', (err: Error) => reject(err));
  });

  const audioBuffer = Buffer.concat(chunks);
  if (audioBuffer.length === 0) {
    throw new Error('Edge TTS returned empty audio stream');
  }

  return { audioBuffer, voice };
}
