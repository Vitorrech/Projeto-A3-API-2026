import { provideHttpClient } from '@angular/common/http';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter, withHashLocation, withInMemoryScrolling } from '@angular/router';
import { initializeApp } from 'firebase/app';
import { AppComponent } from './app/app.component';
import { routes } from './app/app.routes';

initializeApp({
  apiKey: 'AIzaSyBsJeEomQXAvT7BbTxRN06l1aigWoxPs6s',
  authDomain: 'teste-21e52.firebaseapp.com',
  projectId: 'teste-21e52',
  storageBucket: 'teste-21e52.firebasestorage.app',
  messagingSenderId: '1071893457182',
  appId: '1:1071893457182:web:392e93d61776b5d21e410f',
});

bootstrapApplication(AppComponent, {
  providers: [provideHttpClient(), provideRouter(routes, withHashLocation(), withInMemoryScrolling({ scrollPositionRestoration: 'top' }))]
}).catch(erro => console.error('Falha ao iniciar o Dobra.', erro));
