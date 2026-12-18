import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles/index.css';
import { registerCustomerPwaServiceWorker } from './utils/pwaInstall';
import { registerWebMcpTools } from './utils/webmcp';

registerCustomerPwaServiceWorker();
registerWebMcpTools();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
