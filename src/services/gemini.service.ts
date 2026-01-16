import { Injectable, signal } from '@angular/core';
import { GoogleGenAI } from '@google/genai';

@Injectable({ providedIn: 'root' })
export class GeminiService {
  private ai: GoogleGenAI | null = null;
  private apiKey: string | undefined;
  isConfigured = signal(false);
  configurationError = signal<string | null>(null);

  constructor() {
    try {
      this.apiKey = (process as any).env?.API_KEY || '';

      if (!this.apiKey) {
        const errorMessage = 'Gemini API key is not configured. AI features will use fallback mode.';
        this.configurationError.set(errorMessage);
        console.warn(errorMessage);
        return;
      }
      this.ai = new GoogleGenAI({ apiKey: this.apiKey });
      this.isConfigured.set(true);
    } catch (error) {
      const errorMessage = 'Failed to initialize Gemini Service.';
      this.configurationError.set(errorMessage);
      console.error(errorMessage, error);
    }
  }

  private checkConfig(): boolean {
    return this.isConfigured() && !!this.ai;
  }

  private cleanJson(text: string): string {
    return text.replace(/```json\n?|\n?```/g, '').trim();
  }

  async generateProductDetailsFromImage(base64Image: string, price: number, existingCategories: string[]): Promise<{ name: string; description: string; category: string; }> {
    const fallbackDetails = { name: 'منتج جديد', description: 'هذا وصف افتراضي للمنتج (لم يتم ضبط مفتاح AI)', category: 'عام' };

    if (!this.checkConfig()) {
      console.log('AI not configured, returning fallback product details.');
      return new Promise(resolve => setTimeout(() => resolve(fallbackDetails), 1000));
    }

    const imagePart = { inlineData: { mimeType: 'image/jpeg', data: base64Image } };
    const categoriesString = existingCategories.length > 0 ? `[${existingCategories.join(', ')}]` : 'عام';

    try {
      const response = await this.ai!.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: { parts: [imagePart, { text: `Analyze image. Price: ${price} DZD. Categories: ${categoriesString}. Output JSON: { "name": "Arabic Name", "description": "Arabic Desc", "category": "One Category" }` }] },
        config: { responseMimeType: 'application/json' },
      });
      return JSON.parse(this.cleanJson(response.text!));
    } catch (error) {
      console.error('Gemini API Error:', error);
      return fallbackDetails;
    }
  }

  async generateAdCopy(productName: string, productDescription: string): Promise<any> {
    const fallbackAd = {
      headline: 'عرض رائع لا يفوت!',
      subheadline: `اكتشف ${productName} الآن بسعر مميز`,
      features: [
        { title: 'جودة عالية', description: 'صنع بأفضل المواد لضمان المتانة والأداء', image: null },
        { title: 'تصميم عصري', description: 'يناسب أسلوب حياتك ويضيف لمسة جمالية', image: null },
        { title: 'سعر منافس', description: 'أفضل قيمة مقابل السعر في السوق', image: null }
      ]
    };

    if (!this.checkConfig()) {
      return new Promise(resolve => setTimeout(() => resolve(fallbackAd), 1000));
    }

    try {
      const response = await this.ai!.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: `Marketing JSON for "${productName}". Desc: "${productDescription}". JSON Only: { "headline": "Ar", "subheadline": "Ar", "features": [{"title":"Ar","description":"Ar","imagePrompt":"En"}] }`,
        config: { responseMimeType: 'application/json' }
      });
      return JSON.parse(this.cleanJson(response.text!));
    } catch { return fallbackAd; }
  }

  async generateMarketingImage(prompt: string): Promise<string | undefined> {
    if (!this.checkConfig()) {
      return new Promise(resolve => setTimeout(() => resolve('https://via.placeholder.com/800x600?text=AI+Image+Generated'), 1000));
    }
    try {
      const response = await this.ai!.models.generateImages({
        model: 'imagen-4.0-generate-001',
        prompt: prompt + ", photorealistic, 4k",
        config: { numberOfImages: 1, outputMimeType: 'image/jpeg', aspectRatio: '4:3' }
      });
      return response.generatedImages?.[0]?.image?.imageBytes ? `data:image/jpeg;base64,${response.generatedImages[0].image.imageBytes}` : undefined;
    } catch (e) { console.error(e); return undefined; }
  }

  async generateMarketingVideo(prompt: string, imageBase64?: string): Promise<string> {
    if (!this.checkConfig()) {
      console.warn('AI not configured, returning fallback video.');
      return new Promise(resolve => setTimeout(() => resolve('https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4'), 1000));
    }

    try {
      let operation;
      const model = 'veo-3.1-fast-generate-preview';

      if (imageBase64) {
        operation = await this.ai!.models.generateVideos({
          model: model,
          prompt: prompt,
          image: { imageBytes: imageBase64, mimeType: 'image/jpeg' },
          config: { numberOfVideos: 1 }
        });
      } else {
        operation = await this.ai!.models.generateVideos({
          model: model,
          prompt: prompt,
          config: { numberOfVideos: 1 }
        });
      }

      let attempts = 0;
      while (!operation.done && attempts < 30) {
        await new Promise(resolve => setTimeout(resolve, 5000));
        operation = await this.ai!.operations.getVideosOperation({ operation: operation });
        attempts++;
      }

      if (!operation.done) throw new Error("Video generation timed out.");
      const videoUri = operation.response?.generatedVideos?.[0]?.video?.uri;
      if (!videoUri) throw new Error('No video URI.');

      const videoRes = await fetch(`${videoUri}&key=${this.apiKey}`);
      const blob = await videoRes.blob();
      return URL.createObjectURL(blob);

    } catch (error: any) {
      console.error('Video generation failed:', error);
      throw new Error('فشل توليد الفيديو.');
    }
  }

  async researchMarketTrends(query: string): Promise<{ text: string; sources: any[] }> {
    if (!this.checkConfig()) {
      return { text: 'الخدمة غير متوفرة (API Key مفقود).', sources: [] };
    }
    try {
      const response = await this.ai!.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `Answer this query in Arabic with recent data: ${query}`,
        config: { tools: [{ googleSearch: {} }] }
      });

      const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
      const sources = chunks.map((c: any) => c.web).filter((w: any) => w);

      return {
        text: response.text || 'لا توجد نتائج.',
        sources: sources
      };
    } catch (error) {
      return { text: 'حدث خطأ أثناء البحث.', sources: [] };
    }
  }

  async editProductImage(base64Image: string, editPrompt: string): Promise<string | undefined> {
    if (!this.checkConfig()) {
      return new Promise(resolve => setTimeout(() => resolve('https://via.placeholder.com/800x600?text=Edited+Image'), 1000));
    }
    try {
      const descriptionResponse = await this.ai!.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: {
          parts: [
            { inlineData: { mimeType: 'image/jpeg', data: base64Image } },
            { text: `Describe a new version of this image with the following change applied: "${editPrompt}". Give a detailed photorealistic prompt for an image generator.` }
          ]
        }
      });

      const newPrompt = descriptionResponse.text!;
      return await this.generateMarketingImage(newPrompt);
    } catch (error) {
      return undefined;
    }
  }
}
