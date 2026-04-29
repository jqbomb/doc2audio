import { describe, it, expect } from 'vitest';
import path from 'path';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load the environment variables from the backend's .env.local 
// so that the GenAI SDK can natively authenticate with Vertex AI using Application Default Credentials
dotenv.config({ path: path.resolve(__dirname, '../../backend/.env.local') });

if (process.env.GOOGLE_CLOUD_LOCATION === 'global') {
    process.env.GOOGLE_CLOUD_LOCATION = 'us-central1';
}

const { generateAudioFromText } = await import('../services/gemini');

describe('Audio Generation Tests', () => {
    
    // Generating audio over WebSocket can take a bit longer
    const TIMEOUT = 30000;

    it('should generate audio chunks from text', async () => {
        const textToRead = "Hello world! This is a test of the audio generation capabilities.";
        
        const audioChunks = await generateAudioFromText(textToRead);
        
        // Assert that we received an array of Uint8Arrays
        expect(Array.isArray(audioChunks)).toBe(true);
        expect(audioChunks.length).toBeGreaterThan(0);
        
        // Assert that the first chunk has data
        expect(audioChunks[0]).toBeInstanceOf(Uint8Array);
        expect(audioChunks[0].length).toBeGreaterThan(0);
        
        // Log the number of chunks and total size for manual verification
        const totalSize = audioChunks.reduce((acc, chunk) => acc + chunk.length, 0);
        console.log(`--- Audio Generation Complete ---`);
        console.log(`Received ${audioChunks.length} chunks totaling ${totalSize} bytes.`);
        
    }, TIMEOUT);
});
