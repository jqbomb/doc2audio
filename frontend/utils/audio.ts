import * as lamejs from '@breezystack/lamejs';

export async function encodeToMp3(chunks: Uint8Array[]): Promise<string> {
    if (chunks.length === 0) {
        throw new Error("No audio data received to encode.");
    }

    // Combine all Uint8Array chunks into one
    const totalLength = chunks.reduce((acc, chunk) => acc + chunk.length, 0);
    const combined = new Uint8Array(totalLength);
    let offset = 0;
    for (const chunk of chunks) {
        combined.set(chunk, offset);
        offset += chunk.length;
    }

    // The Live API returns 16-bit PCM. We view the Uint8Array as an Int16Array.
    const pcm16 = new Int16Array(combined.buffer);

    // Initialize MP3 Encoder: Mono, 24kHz (Live API output rate), 128kbps
    const encoder = new lamejs.Mp3Encoder(1, 24000, 128);
    const mp3Data: Int8Array[] = [];
    const sampleBlockSize = 1152; // Standard block size for MP3 encoding

    for (let i = 0; i < pcm16.length; i += sampleBlockSize) {
        const chunk = pcm16.subarray(i, i + sampleBlockSize);
        const mp3buf = encoder.encodeBuffer(chunk);
        if (mp3buf.length > 0) {
            mp3Data.push(mp3buf);
        }
    }
    
    const mp3buf = encoder.flush();
    if (mp3buf.length > 0) {
        mp3Data.push(mp3buf);
    }

    const blob = new Blob(mp3Data, { type: 'audio/mp3' });
    return URL.createObjectURL(blob);
}
