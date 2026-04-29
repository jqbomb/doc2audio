import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load the environment variables from the backend's .env.local 
// so that the GenAI SDK can natively authenticate with Vertex AI using Application Default Credentials
dotenv.config({ path: path.resolve(__dirname, '../../backend/.env.local') });

const { extractTextFromDocument } = await import('../services/gemini');

describe('Document Extraction Tests', () => {
    
    // We increase the timeout as calling the LLM can take a few seconds
    const TIMEOUT = 30000;

    const dataDir = path.resolve(__dirname, '../../tests/data');
    const files = fs.readdirSync(dataDir).filter(f => !f.startsWith('.'));

    it('should have files to test', () => {
        expect(files.length).toBeGreaterThan(0);
    });

    for (const filename of files) {
        it(`should extract text from ${filename}`, async () => {
            const filePath = path.join(dataDir, filename);
            const fileBuffer = fs.readFileSync(filePath);
            const base64Data = fileBuffer.toString('base64');
            
            // Determine MIME type
            let mimeType = 'application/octet-stream';
            const ext = path.extname(filename).toLowerCase();
            if (ext === '.md') mimeType = 'text/markdown';
            else if (ext === '.docx') mimeType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
            else if (ext === '.doc') mimeType = 'application/msword';
            else if (ext === '.pdf') mimeType = 'application/pdf';
            else if (ext === '.txt') mimeType = 'text/plain';

            const extractedText = await extractTextFromDocument(base64Data, mimeType);
            
            expect(typeof extractedText).toBe('string');
            expect(extractedText.length).toBeGreaterThan(0);
            
            // Log a snippet of the extracted text for manual verification
            console.log(`--- Extracted text snippet from ${filename} ---`);
            console.log(extractedText.substring(0, 150).replace(/\n/g, ' ') + '...\n');
            
        }, TIMEOUT);
    }
});
