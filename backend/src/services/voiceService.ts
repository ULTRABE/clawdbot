import ffmpeg from 'fluent-ffmpeg';
import ffmpegStatic from 'ffmpeg-static';
import { logger } from '../utils/logger';
import { promises as fs } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';

if (ffmpegStatic) {
  ffmpeg.setFfmpegPath(ffmpegStatic);
}

export class VoiceService {
  async convertOggToWav(oggPath: string): Promise<string> {
    const wavPath = join(tmpdir(), `voice-${Date.now()}.wav`);

    return new Promise((resolve, reject) => {
      ffmpeg(oggPath)
        .toFormat('wav')
        .audioFrequency(16000)
        .audioChannels(1)
        .on('end', () => {
          logger.debug({ oggPath, wavPath }, 'Voice conversion completed');
          resolve(wavPath);
        })
        .on('error', (error) => {
          logger.error({ error, oggPath }, 'Voice conversion error');
          reject(new Error('Failed to convert voice message'));
        })
        .save(wavPath);
    });
  }

  async deleteTempFile(filePath: string): Promise<void> {
    try {
      await fs.unlink(filePath);
    } catch (error) {
      logger.error({ error, filePath }, 'Temp file deletion error');
    }
  }

  async transcribeAudio(audioPath: string): Promise<string> {
    logger.warn('Audio transcription not implemented, returning placeholder');
    return 'Voice message transcription is not yet configured. Please set up a transcription service.';
  }
}
