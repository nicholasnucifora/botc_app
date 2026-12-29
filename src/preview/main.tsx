import { createRoot } from 'react-dom/client';
import { Preview } from './Preview';
import '@fontsource/source-serif-4/latin-500.css';
import '@fontsource/bitter/latin-500.css';
import './preview.css';
import './variants.css';

createRoot(document.getElementById('root')!).render(<Preview />);
