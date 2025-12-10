import { ChangeDetectionStrategy, Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { GeminiService } from '../../services/gemini.service';

interface MemeTemplate {
  name: string;
  url: string;
}

@Component({
  selector: 'app-meme-editor',
  templateUrl: './meme-editor.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MemeEditorComponent {
  private geminiService = inject(GeminiService);
  canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('memeCanvas');

  // Signals for state management
  selectedImage = signal<string | null>(null);
  topText = signal<string>('Top Text');
  bottomText = signal<string>('Bottom Text');
  isLoading = signal<boolean>(false);
  captions = signal<string[]>([]);
  error = this.geminiService.error;

  templates: MemeTemplate[] = [
    { name: 'Happy Dog', url: 'https://picsum.photos/id/237/500/400' },
    { name: 'Cityscape', url: 'https://picsum.photos/id/10/500/400' },
    { name: 'Mountains', url: 'https://picsum.photos/id/1043/500/400' },
    { name: 'Laptop', url: 'https://picsum.photos/id/0/500/400' },
  ];

  async selectTemplate(template: MemeTemplate) {
    this.captions.set([]);
    this.error.set(null);
    this.isLoading.set(true);
    try {
      const response = await fetch(template.url);
      const blob = await response.blob();
      const reader = new FileReader();
      reader.onload = () => {
        this.selectedImage.set(reader.result as string);
        this.isLoading.set(false);
      };
      reader.readAsDataURL(blob);
    } catch (e) {
      console.error('Error fetching template:', e);
      this.error.set('Could not load template image. Please try another.');
      this.isLoading.set(false);
    }
  }

  onFileSelected(event: Event): void {
    this.captions.set([]);
    this.error.set(null);
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      const file = input.files[0];
      const reader = new FileReader();
      reader.onload = () => this.selectedImage.set(reader.result as string);
      reader.readAsDataURL(file);
    }
  }

  async getMagicCaptions(): Promise<void> {
    const image = this.selectedImage();
    if (!image) {
      this.error.set('Please select an image first.');
      return;
    }

    this.isLoading.set(true);
    this.captions.set([]);
    try {
      const results = await this.geminiService.generateCaptions(image);
      this.captions.set(results.slice(0, 5));
    } catch (e) {
      console.error(e);
    } finally {
      this.isLoading.set(false);
    }
  }

  applyCaption(caption: string) {
    if (caption.includes('|')) {
      const [top, bottom] = caption.split('|');
      this.topText.set(top.trim());
      this.bottomText.set(bottom.trim());
    } else {
      this.topText.set('');
      this.bottomText.set(caption);
    }
  }

  updateTopText(event: Event) {
    this.topText.set((event.target as HTMLInputElement).value);
  }

  updateBottomText(event: Event) {
    this.bottomText.set((event.target as HTMLInputElement).value);
  }
  
  downloadMeme() {
    const canvasEl = this.canvas().nativeElement;
    const ctx = canvasEl.getContext('2d');
    const image = this.selectedImage();
    if (!ctx || !image) return;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      canvasEl.width = img.width;
      canvasEl.height = img.height;
      ctx.drawImage(img, 0, 0);

      const fontSize = canvasEl.width / 15;
      ctx.font = `${fontSize}px Impact`;
      ctx.fillStyle = 'white';
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'black';
      ctx.lineWidth = fontSize / 20;

      const top = this.topText().toUpperCase();
      ctx.strokeText(top, canvasEl.width / 2, fontSize * 1.2);
      ctx.fillText(top, canvasEl.width / 2, fontSize * 1.2);

      const bottom = this.bottomText().toUpperCase();
      ctx.strokeText(bottom, canvasEl.width / 2, canvasEl.height - fontSize * 0.5);
      ctx.fillText(bottom, canvasEl.width / 2, canvasEl.height - fontSize * 0.5);
      
      const link = document.createElement('a');
      link.download = 'meme.png';
      link.href = canvasEl.toDataURL('image/png');
      link.click();
    };
    img.src = image;
  }
}