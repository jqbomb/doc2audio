export const fileToBase64 = (file: File): Promise<{ base64: string, mimeType: string }> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => {
            const result = reader.result as string;
            const base64 = result.split(',')[1];
            
            // Infer mime type if missing (common for some extensions)
            let mimeType = file.type;
            if (!mimeType) {
                const ext = file.name.split('.').pop()?.toLowerCase();
                if (ext === 'md') mimeType = 'text/markdown';
                else if (ext === 'docx') mimeType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
                else if (ext === 'doc') mimeType = 'application/msword';
                else mimeType = 'application/octet-stream';
            }
            
            resolve({ base64, mimeType });
        };
        reader.onerror = error => reject(error);
    });
};
