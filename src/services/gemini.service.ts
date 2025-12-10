import { Injectable, signal } from '@angular/core';
import { GoogleGenAI, Type } from '@google/genai';

// This is a placeholder. In a real environment, this should be handled securely.
declare var process: any;

interface CaptionsResponse {
  captions: string[];
}

@Injectable({
  providedIn: 'root',
})
export class GeminiService {
  private ai: GoogleGenAI | null = null;
  public error = signal<string | null>(null);

  constructor() {
    try {
      if (typeof process === 'undefined' || !process.env.API_KEY) {
        throw new Error('API_KEY environment variable not found.');
      }
      this.ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    } catch (e: any) {
      console.error('Error initializing Gemini AI:', e);
      this.error.set('Failed to initialize AI service. Please check your API key setup.');
    }
  }

  private base64ToGenerativePart(base64Data: string, mimeType: string) {
    return {
      inlineData: {
        data: base64Data,
        mimeType,
      },
    };
  }

  async generateCaptions(imageBase64: string): Promise<string[]> {
    this.error.set(null);
    if (!this.ai) {
      const errorMessage = 'AI Service is not initialized.';
      this.error.set(errorMessage);
      throw new Error(errorMessage);
    }
    if (!imageBase64.startsWith('data:image')) {
      const errorMessage = 'Invalid image data provided.';
      this.error.set(errorMessage);
      throw new Error(errorMessage);
    }

    const [header, data] = imageBase64.split(',');
    const mimeType = header.match(/:(.*?);/)?.[1] || 'image/png';
    const imagePart = this.base64ToGenerativePart(data, mimeType);

    const prompt = `You are a witty meme expert. Your task is to analyze the provided image and generate 5 short, funny, and viral-worthy captions for it.
    The captions should be in the classic meme format.
    Respond with a valid JSON object that follows this exact schema: { "captions": ["caption 1", "caption 2", "caption 3", "caption 4", "caption 5"] }. Do not add any other text or formatting.`;

    const textPart = { text: prompt };

    try {
      const response = await this.ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: { parts: [imagePart, textPart] },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              captions: {
                type: Type.ARRAY,
                description: 'An array of 5 meme captions.',
                items: {
                  type: Type.STRING,
                },
              },
            },
            required: ['captions'],
          },
        },
      });

      const jsonString = response.text.trim();
      const result: CaptionsResponse = JSON.parse(jsonString);

      if (!result.captions || !Array.isArray(result.captions) || result.captions.length === 0) {
        throw new Error('AI response did not contain valid captions.');
      }

      return result.captions;
    } catch (e: any) {
      console.error('Error generating captions:', e);
      const errorMessage = `Failed to get captions from AI. ${e.message || ''}`;
      this.error.set(errorMessage);
      throw new Error(errorMessage);
    }
  }
}