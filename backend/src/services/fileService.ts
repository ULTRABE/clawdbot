import axios from 'axios';
import pdfParse from 'pdf-parse';
import mammoth from 'mammoth';
import { logger } from '../utils/logger';
import { promises as fs } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ALLOWED_MIME_TYPES = [
  'text/plain',
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];

export class FileService {
  async downloadFile(fileUrl: string, token: string): Promise<Buffer> {
    try {
      const response = await axios.get(fileUrl, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        responseType: 'arraybuffer',
        maxContentLength: MAX_FILE_SIZE,
        timeout: 30000,
      });

      return Buffer.from(response.data);
    } catch (error) {
      logger.error({ error, fileUrl }, 'File download error');
      throw new Error('Failed to download file');
    }
  }

  async extractText(buffer: Buffer, mimeType: string): Promise<string> {
    try {
      if (mimeType === 'text/plain') {
        return buffer.toString('utf-8');
      }

      if (mimeType === 'application/pdf') {
        const data = await pdfParse(buffer);
        return data.text;
      }

      if (mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
        const result = await mammoth.extractRawText({ buffer });
        return result.value;
      }

      throw new Error('Unsupported file type');
    } catch (error) {
      logger.error({ error, mimeType }, 'Text extraction error');
      throw new Error('Failed to extract text from file');
    }
  }

  validateMimeType(mimeType: string): boolean {
    return ALLOWED_MIME_TYPES.includes(mimeType);
  }

  async saveTempFile(buffer: Buffer, extension: string): Promise<string> {
    const tempPath = join(tmpdir(), `telegram-file-${Date.now()}${extension}`);
    await fs.writeFile(tempPath, buffer);
    return tempPath;
  }

  async deleteTempFile(filePath: string): Promise<void> {
    try {
      await fs.unlink(filePath);
    } catch (error) {
      logger.error({ error, filePath }, 'Temp file deletion error');
    }
  }
}
