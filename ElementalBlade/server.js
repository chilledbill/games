import http from 'node:http'
import {readFile} from 'node:fs/promises'
http.createServer(async(req,res)=>{
  const path=req.url.split('?')[0].slice(1)||'index.html'
  if(!/^(index.html|style.css|src\/[a-z]+\.js|content\/arena\.json|node_modules\/three\/build\/three.module.js)$/.test(path)){
    res.writeHead(404).end()
    return
  }
  try {
    const body=await readFile(new URL(path,import.meta.url))
    res.writeHead(200,{'Cache-Control':'no-store','Content-Type':({js:'text/javascript',css:'text/css',html:'text/html',json:'application/json'})[path.split('.').at(-1)]+'; charset=utf-8'}).end(body)
  } catch { res.writeHead(404).end() }
}).listen(5173,'127.0.0.1',()=>console.log('http://127.0.0.1:5173'))
