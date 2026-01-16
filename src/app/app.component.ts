import { Component, effect, inject, Renderer2 } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SettingsService } from '../services/settings.service';
import { CommonModule, DOCUMENT } from '@angular/common'; // Import DOCUMENT correctly
import { Title } from '@angular/platform-browser';

@Component({
    selector: 'app-root',
    standalone: true,
    imports: [RouterOutlet, CommonModule],
    template: `
    <div [class.dark]="settings().theme === 'dark'">
       <router-outlet></router-outlet>
       
       <!-- Toast Notification -->
       <div *ngIf="toastState().visible" 
            class="fixed bottom-4 left-1/2 transform -translate-x-1/2 z-50 bg-slate-800 text-white px-6 py-3 rounded-full shadow-xl flex items-center gap-3 animate-fade-in-up">
           <i class="fas fa-check-circle text-green-400"></i>
           <span>{{ toastState().message }}</span>
       </div>
    </div>
  `,
    styleUrls: [] // Can be removed if using inline styles mostly
})
export class AppComponent {
    settingsService = inject(SettingsService);
    renderer = inject(Renderer2);
    titleService = inject(Title);
    document = inject(DOCUMENT); // Correct injection token

    settings = this.settingsService.settings;
    toastState = this.settingsService.toastState;

    constructor() {
        effect(() => {
            const currentSettings = this.settings();
            this.titleService.setTitle(currentSettings.storeName + ' | Boit Nano');

            const html = this.document.documentElement;
            if (currentSettings.theme === 'dark') {
                this.renderer.addClass(html, 'dark');
            } else {
                this.renderer.removeClass(html, 'dark');
            }
        });
    }
}
