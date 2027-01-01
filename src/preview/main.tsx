import { createRoot } from 'react-dom/client';
import { Preview } from './Preview';
import '@fontsource/source-serif-4/latin-500.css';
import './preview.css';
import './variants.css';
import './review.css';
import './home.css';
import './reference.css';
import '../ui/reference.css';
import '../ui/finished.css';
import './gallery.css';

createRoot(document.getElementById('root')!).render(<Preview />);
