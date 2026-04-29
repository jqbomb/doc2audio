import { GoogleGenAI, Modality } from '@google/genai';

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY, vertexai: true });

/**
 * Extracts text from a document using Gemini 2.5 Flash.
 */
export async function extractTextFromDocument(base64Data: string, mimeType: string): Promise<string> {
    let finalBase64Data = base64Data;
    let finalMimeType = mimeType;

    // Vertex AI does not support DOCX natively, so we extract raw text using mammoth first
    if (mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
        const mammoth = await import('mammoth');
        
        // Convert base64 to Buffer
        let buffer;
        if (typeof Buffer !== 'undefined') {
             buffer = Buffer.from(base64Data, 'base64');
        } else {
             const binaryString = atob(base64Data);
             const len = binaryString.length;
             const bytes = new Uint8Array(len);
             for (let i = 0; i < len; i++) {
                 bytes[i] = binaryString.charCodeAt(i);
             }
             buffer = bytes.buffer;
        }

        const options = (typeof Buffer !== 'undefined') ? { buffer: buffer } : { arrayBuffer: buffer };
        const result = await mammoth.extractRawText(options as any);
        const extractedText = result.value;

        // Convert extracted text back to base64 for Vertex inlineData
        if (typeof Buffer !== 'undefined') {
            finalBase64Data = Buffer.from(extractedText).toString('base64');
        } else {
            // btoa doesn't handle unicode well, so we encode it first
            const encodedText = new TextEncoder().encode(extractedText);
            let binaryStr = '';
            for (let i = 0; i < encodedText.length; i++) {
                binaryStr += String.fromCharCode(encodedText[i]);
            }
            finalBase64Data = btoa(binaryStr);
        }
        finalMimeType = 'text/plain';
    }

    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: [
            {
                inlineData: { data: finalBase64Data, mimeType: finalMimeType }
            },
            {
                text: 'Extract all the text from this document. Return ONLY the extracted text. Do not include any markdown formatting, introductions, or conclusions. Just the raw text content.'
            }
        ]
    });
    
    if (!response.text) {
        throw new Error("Failed to extract text from the document.");
    }
    
    return response.text;
}

/**
 * Converts text to PCM audio chunks using the Gemini Live API.
 */
export async function generateAudioFromText(text: string): Promise<Uint8Array[]> {
    return new Promise((resolve, reject) => {
        const chunks: Uint8Array[] = [];
        let sessionInstance: any = null;

        const sessionPromise = ai.live.connect({
            model: 'gemini-live-2.5-flash-native-audio',
            config: {
                responseModalities: [Modality.AUDIO],
                systemInstruction: 'You are a professional audiobook narrator. Read the provided text exactly as written, clearly, naturally, and expressively. Do not add any conversational filler, introductions, or extra words.',
            },
            callbacks: {
                onopen: () => {
                    sessionPromise.then((session) => {
                        sessionInstance = session;
                        console.log(`[Gemini Service] Sending ${text.length} characters to Live API for audio generation.`);
                        // Send the text to the Live API to be read aloud
                        session.sendClientContent({
                            turns: [
                                {
                                    role: 'user',
                                    parts: [{ text: `INSTRUCTION: Read the following document in its entirety, word for word. Do not skip any sections. Do not stop until the very end.\n\nDOCUMENT:\n${text}` }]
                                }
                            ],
                            turnComplete: true
                        });
                    }).catch(reject);
                },
                onmessage: (message: any) => {
                    // Extract audio data if present
                    const base64Audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
                    if (base64Audio) {
                        const binaryString = atob(base64Audio);
                        const len = binaryString.length;
                        const bytes = new Uint8Array(len);
                        for (let i = 0; i < len; i++) {
                            bytes[i] = binaryString.charCodeAt(i);
                        }
                        chunks.push(bytes);
                    }

                    // Check if the model has finished its turn
                    if (message.serverContent?.turnComplete) {
                        if (sessionInstance) {
                            sessionInstance.close();
                        }
                        resolve(chunks);
                    }
                },
                onerror: (e: any) => {
                    console.error("Live API Error:", e);
                    reject(new Error('An error occurred while generating audio with the Live API.'));
                },
                onclose: (event) => {
                    console.log("Live API Closed:", event);
                    // Resolve with whatever chunks we have if closed unexpectedly
                    resolve(chunks);
                }
            }
        });
    });
}
