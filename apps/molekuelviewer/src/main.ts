import './styles/app.css';
import { App } from './ui/app';
import { createNglRenderer } from './renderer/ngl/ngl-renderer';
import { connectScorm } from './scorm/scorm';

const scorm = connectScorm();
const root = document.getElementById('app')!;
const params = new URLSearchParams(location.search);

function webglAvailable(): boolean {
  try {
    const c = document.createElement('canvas');
    const ok = !!(c.getContext('webgl2') ?? c.getContext('webgl'));
    (c.getContext('webgl2') as WebGL2RenderingContext | null)?.getExtension('WEBGL_lose_context')?.loseContext();
    return ok;
  } catch { return false; }
}

if (!webglAvailable()) {
  root.innerHTML = '';
  const box = document.createElement('div');
  box.className = 'fatal';
  box.innerHTML = '<h1>3D-Darstellung nicht möglich</h1><p>Dieser Browser stellt kein WebGL bereit. Bitte einen aktuellen Browser (Safari, Chrome, Edge, Firefox) verwenden oder die Hardwarebeschleunigung einschalten.</p>';
  root.append(box);
} else {
  const app = new App({ root, rendererFactory: createNglRenderer, initialEntry: params.get('molekuel') ?? undefined });
  // Diagnosezugriff nur für automatisierte Tests (?test=1); im Unterricht nicht vorhanden
  if (params.get('test') === '1') (window as unknown as { sivexViewer: unknown }).sivexViewer = { app, scorm };
}
