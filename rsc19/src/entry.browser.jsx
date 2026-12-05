import {createFromReadableStream} from '@vitejs/plugin-rsc/browser';
import {hydrateRoot} from 'react-dom/client';
const response=await fetch('/.rsc'+location.search);if(!response.ok||!response.body)throw new Error('RSC fetch failed');hydrateRoot(document,await createFromReadableStream(response.body));
