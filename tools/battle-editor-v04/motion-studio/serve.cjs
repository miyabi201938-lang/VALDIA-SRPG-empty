/* Single-file preview only. No directory listing or read access to project assets. */
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const file=path.resolve(process.argv[2]||'Valdia-Motion-Studio.html');
const port=Number(process.argv[3]||3000);
fs.accessSync(file,fs.constants.R_OK);
http.createServer((req,res)=>{
  if(!['GET','HEAD'].includes(req.method)||!['/','/index.html','/Valdia-Motion-Studio.html'].includes(req.url.split('?')[0])){
    res.writeHead(404);res.end('Not found');return;
  }
  fs.readFile(file,(err,data)=>{
    if(err){res.writeHead(503);res.end('Updating');return;}
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Length':data.length,
      'X-Content-Type-Options':'nosniff','Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'});
    res.end(req.method==='HEAD'?undefined:data);
  });
}).listen(port,'0.0.0.0',()=>console.log('Valdia Motion Studio '+port));
