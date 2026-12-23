import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import '../styles/site.css';
import '../styles/details.css';
import '../styles/reference-pages.css';
import '../styles/about.css';
import '../styles/contact.css';
import '../styles/loans.css';
import '../styles/income-tax.css';
import '../styles/insurance.css';
import '../styles/resources.css';
import '../styles/property-services.css';
import '../styles/services-hub.css';
import '../styles/customer-workflows.css';
import '../styles/home.css';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
