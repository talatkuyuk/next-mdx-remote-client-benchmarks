import {createFromReadableStream,getClientEntryUrl} from '@vitejs/plugin-rsc/ssr';
import {renderToReadableStream} from 'react-dom/server.edge';
export async function handleSsr(stream){const root=await createFromReadableStream(stream);return renderToReadableStream(root,{bootstrapModules:[getClientEntryUrl()]});}
