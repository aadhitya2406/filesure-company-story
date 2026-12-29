// Static development server for the VS Code task. Only serve files directly inside dist.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
const types = {html:'text/html',mjs:'text/javascript',svg:'image/svg+xml',css:'text/css',woff2:'font/woff2',json:'application/json',txt:'text/plain'};
const port = Number(process.env.PORT || 3000);
createServer(async (req,res)=>{
  const path=req.url.split('?')[0];
  const name=path==='/'?'index.html':path.slice(1);
  try {
    if (!/^[\w-]+\.[a-z0-9]+$/i.test(name)) throw Error();
    const contents=await readFile(new URL('./dist/'+name,import.meta.url));
    res.writeHead(200,{'Content-Type':types[name.split('.').pop()]||'application/octet-stream','Cache-Control':'no-store'});
    res.end(contents);
  } catch { res.writeHead(404).end('File unavailable'); }
}).listen(port,'127.0.0.1',()=>console.log('FileSure is running at http://127.0.0.1:'+port));
