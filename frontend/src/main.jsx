import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import './styles/global.css';
import './styles/cards.css';
import './styles/landing.css';
import './styles/pages.css';
import './styles/game.css';
import './styles/hud.css';
import './styles/mobile-app.css';
import './styles/mobile-game.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
);
