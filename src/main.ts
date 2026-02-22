
import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { routes } from './app/app.routes';
import { App } from './app/app';
import { importProvidersFrom } from '@angular/core';
import { HttpClientModule } from '@angular/common/http';
import { Dashboard } from './app/dashboard/dashboard';

bootstrapApplication(App,  {
  providers: [
    provideRouter(routes),
    importProvidersFrom(HttpClientModule)
  ]
});
