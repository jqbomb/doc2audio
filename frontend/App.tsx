import React, { useState, useCallback, useRef } from 'react';
import { UploadCloud, FileText, Music, Loader2, Download, AlertCircle, CheckCircle2 } from 'lucide-react';
import { fileToBase64 } from './utils/file';
import { extractTextFromDocument, generateAudioFromText } from './services/gemini';
import { encodeToMp3 } from './utils/audio';

type AppState = 'idle' | 'extracting' | 'generating' | 'encoding' | 'done' | 'error';

export default function App() {
    const [file, setFile] = useState<File | null>(null);
    const [appState, setAppState] = useState<AppState>('idle');
    const [errorMessage, setErrorMessage] = useState<string>('');
    const [mp3Url, setMp3Url] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const selectedFile = e.target.files?.[0];
        if (selectedFile) {
            const validTypes = ['application/pdf', 'text/plain', 'text/markdown', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/msword'];
            const validExtensions = ['.pdf', '.txt', '.md', '.docx', '.doc'];
            
            const isValidType = validTypes.includes(selectedFile.type);
            const isValidExt = validExtensions.some(ext => selectedFile.name.toLowerCase().endsWith(ext));

            if (isValidType || isValidExt) {
                setFile(selectedFile);
                setAppState('idle');
                setMp3Url(null);
                setErrorMessage('');
            } else {
                setErrorMessage('Unsupported file type. Please upload a PDF, TXT, DOC, DOCX, or MD file.');
            }
        }
    };

    const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        e.stopPropagation();
    };

    const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        e.stopPropagation();
        const droppedFile = e.dataTransfer.files?.[0];
        if (droppedFile) {
            // Re-use the input logic by creating a synthetic event or just calling the validation
            const dataTransfer = new DataTransfer();
            dataTransfer.items.add(droppedFile);
            if (fileInputRef.current) {
                fileInputRef.current.files = dataTransfer.files;
                const event = new Event('change', { bubbles: true });
                fileInputRef.current.dispatchEvent(event);
            }
        }
    };

    const processDocument = async () => {
        if (!file) return;

        try {
            // Step 1: Extract Text
            setAppState('extracting');
            const { base64, mimeType } = await fileToBase64(file);
            const extractedText = await extractTextFromDocument(base64, mimeType);

            if (!extractedText.trim()) {
                throw new Error("No text could be extracted from the document.");
            }

            // Step 2: Generate Audio (TTS)
            setAppState('generating');
            const pcmChunks = await generateAudioFromText(extractedText);

            if (pcmChunks.length === 0) {
                throw new Error("Failed to generate audio from the text.");
            }

            // Step 3: Encode to MP3
            setAppState('encoding');
            const url = await encodeToMp3(pcmChunks);
            
            setMp3Url(url);
            setAppState('done');

        } catch (error: any) {
            console.error("Processing error:", error);
            setErrorMessage(error.message || "An unexpected error occurred during processing.");
            setAppState('error');
        }
    };

    const resetApp = () => {
        setFile(null);
        setAppState('idle');
        setMp3Url(null);
        setErrorMessage('');
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-emerald-50 py-12 px-4 sm:px-6 lg:px-8 flex flex-col items-center">
            <div className="max-w-3xl w-full space-y-8">
                
                {/* Header */}
                <div className="text-center">
                    <div className="mx-auto h-16 w-16 bg-[#5BA908] rounded-2xl flex items-center justify-center shadow-lg mb-6 transform rotate-3">
                        <Music className="h-8 w-8 text-white transform -rotate-3" />
                    </div>
                    <h1 className="text-4xl font-extrabold text-gray-900 tracking-tight sm:text-5xl">
                        Doc2Audio
                    </h1>
                    <p className="mt-4 text-lg text-gray-500 max-w-2xl mx-auto">
                        Transform your static documents into high-quality MP3 audio files using Gemini's advanced AI. Supports PDF, TXT, DOCX, and MD.
                    </p>
                </div>

                {/* Main Card */}
                <div className="bg-white rounded-3xl shadow-xl border border-gray-100 overflow-hidden">
                    <div className="p-8 sm:p-10">
                        
                        {/* Upload Area */}
                        {appState === 'idle' || appState === 'error' ? (
                            <div 
                                className={`relative border-2 border-dashed rounded-2xl p-12 text-center transition-all duration-200 ease-in-out
                                    ${file ? 'border-[#5BA908] bg-green-50/50' : 'border-gray-300 hover:border-[#5BA908] hover:bg-gray-50'}
                                `}
                                onDragOver={handleDragOver}
                                onDrop={handleDrop}
                            >
                                <input 
                                    type="file" 
                                    ref={fileInputRef}
                                    onChange={handleFileSelect}
                                    accept=".pdf,.txt,.md,.docx,.doc"
                                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                                />
                                
                                {!file ? (
                                    <div className="space-y-4 pointer-events-none">
                                        <UploadCloud className="mx-auto h-12 w-12 text-gray-400" />
                                        <div className="text-gray-600">
                                            <span className="font-semibold text-[#5BA908]">Click to upload</span> or drag and drop
                                        </div>
                                        <p className="text-sm text-gray-500">PDF, TXT, DOCX, MD (Max 10MB recommended)</p>
                                    </div>
                                ) : (
                                    <div className="space-y-4 pointer-events-none">
                                        <FileText className="mx-auto h-12 w-12 text-[#5BA908]" />
                                        <div className="text-lg font-medium text-gray-900">{file.name}</div>
                                        <p className="text-sm text-gray-500">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
                                    </div>
                                )}
                            </div>
                        ) : null}

                        {/* Error Message */}
                        {appState === 'error' && (
                            <div className="mt-6 bg-red-50 border border-red-200 rounded-xl p-4 flex items-start space-x-3">
                                <AlertCircle className="h-5 w-5 text-red-500 mt-0.5 flex-shrink-0" />
                                <div className="text-sm text-red-700">{errorMessage}</div>
                            </div>
                        )}

                        {/* Processing State */}
                        {['extracting', 'generating', 'encoding'].includes(appState) && (
                            <div className="py-12 flex flex-col items-center justify-center space-y-6">
                                <div className="relative">
                                    <div className="absolute inset-0 bg-green-100 rounded-full animate-ping opacity-75"></div>
                                    <div className="relative bg-[#5BA908] rounded-full p-4 shadow-lg">
                                        <Loader2 className="h-8 w-8 text-white animate-spin" />
                                    </div>
                                </div>
                                <div className="text-center space-y-2">
                                    <h3 className="text-xl font-semibold text-gray-900">
                                        {appState === 'extracting' && 'Reading Document...'}
                                        {appState === 'generating' && 'Generating Audio...'}
                                        {appState === 'encoding' && 'Encoding to MP3...'}
                                    </h3>
                                    <p className="text-gray-500 text-sm">
                                        {appState === 'extracting' && 'Extracting text using Gemini 2.5 Flash'}
                                        {appState === 'generating' && 'Synthesizing voice using Gemini Live API'}
                                        {appState === 'encoding' && 'Compressing audio data'}
                                    </p>
                                </div>
                            </div>
                        )}

                        {/* Success State */}
                        {appState === 'done' && mp3Url && (
                            <div className="py-8 flex flex-col items-center space-y-8 text-center">
                                <div className="bg-green-100 rounded-full p-3">
                                    <CheckCircle2 className="h-10 w-10 text-green-600" />
                                </div>
                                <div>
                                    <h3 className="text-2xl font-bold text-gray-900 mb-2">Audio Ready!</h3>
                                    <p className="text-gray-500">Your document has been successfully converted to MP3.</p>
                                </div>
                                
                                <div className="w-full max-w-md bg-gray-50 rounded-2xl p-6 border border-gray-200 shadow-inner">
                                    <audio controls className="w-full" src={mp3Url}>
                                        Your browser does not support the audio element.
                                    </audio>
                                </div>

                                <div className="flex space-x-4">
                                    <a 
                                        href={mp3Url} 
                                        download={`${file?.name.split('.')[0] || 'document'}_audio.mp3`}
                                        className="inline-flex items-center px-6 py-3 border border-transparent text-base font-medium rounded-xl shadow-sm text-white bg-[#5BA908] hover:bg-[#4a8a06] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#5BA908] transition-colors"
                                    >
                                        <Download className="mr-2 h-5 w-5" />
                                        Download MP3
                                    </a>
                                    <button 
                                        onClick={resetApp}
                                        className="inline-flex items-center px-6 py-3 border border-gray-300 text-base font-medium rounded-xl shadow-sm text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-colors"
                                    >
                                        Convert Another
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* Action Button (Idle/Error) */}
                        {(appState === 'idle' || appState === 'error') && (
                            <div className="mt-8">
                                <button
                                    onClick={processDocument}
                                    disabled={!file}
                                    className={`w-full flex justify-center items-center py-4 px-8 border border-transparent rounded-xl shadow-sm text-lg font-medium text-white transition-all duration-200
                                        ${file 
                                            ? 'bg-[#5BA908] hover:bg-[#4a8a06] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#5BA908] hover:shadow-lg transform hover:-translate-y-0.5' 
                                            : 'bg-gray-300 cursor-not-allowed'
                                        }
                                    `}
                                >
                                    <Music className="mr-2 h-5 w-5" />
                                    Convert to Audio
                                </button>
                            </div>
                        )}

                    </div>
                </div>
                
                {/* Footer info */}
                <p className="text-center text-sm text-gray-400">
                    Powered by Google Gemini API. Audio is generated using the native audio capabilities of the Gemini Live API.
                </p>
            </div>
        </div>
    );
}
