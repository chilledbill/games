import {readFileSync,writeFileSync,readdirSync} from 'node:fs'
import {validate} from './src/content.js'

const read=file=>readFileSync(file,'utf8')
const content=JSON.parse(read('content/arena.json'))
validate(content)
const encode=source=>'data:text/javascript;base64,'+Buffer.from(source).toString('base64')
const imports={three:encode(read('node_modules/three/build/three.module.min.js'))}
for(const file of readdirSync('src').filter(name=>name.endsWith('.js'))){
  const source=read('src/'+file)
    .replace("await (await fetch('content/arena.json')).json()",()=>JSON.stringify(content))
    .replaceAll("from './","from 'blade/")
    .replace("from '../node_modules/three/build/three.module.js'","from 'three'")
  imports['blade/'+file]=encode(source)
}
const html=read('index.html')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+read('style.css')+'</style>')
  .replace('<script type="module" src="src/main.js"></script>',()=>
    '<script type="importmap">'+JSON.stringify({imports})+'</script><script type="module">import "blade/main.js"</script>')
writeFileSync('ElementalBlade.html',html+'<!-- '+read('node_modules/three/LICENSE')+' -->')
