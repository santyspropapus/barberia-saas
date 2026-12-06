import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { temaService } from './services/temaService';
import { Raiz } from './ui/app/Raiz';

temaService.iniciar();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Raiz />
  </StrictMode>,
);
