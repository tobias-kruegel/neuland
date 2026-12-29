import '@fontsource/josefin-sans/400.css';
import '@fontsource/josefin-sans/600.css';
import '@fontsource/limelight/400.css';
import './ui/style.css';
import { GAME_NAME } from './config/identity';
import { App } from './ui/app';
import { loadPhotos } from './render/photos';

const root = document.getElementById('app')!;
document.title = GAME_NAME;
await loadPhotos();
try {
  const app = new App(root);
  if (import.meta.env.DEV) (window as unknown as { app: App }).app = app;
} catch (e) {
  console.error(e);
  const p = document.createElement('p');
  p.className = 'nogl';
  p.textContent = `${GAME_NAME} braucht 3D-Grafik (WebGL 2). Bitte öffne das Spiel in einem aktuellen Browser und schalte dort die Hardwarebeschleunigung ein.`;
  root.replaceChildren(p);
}
