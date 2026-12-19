const fs=require('fs')
const read=name=>fs.readFileSync(name,'utf8')
const css=read('style.css').replace(/(shop|customers)\.png/g,name=>'data:image/png;base64,'+fs.readFileSync(name).toString('base64'))
fs.writeFileSync('index.html',read('page.html').replace('/*ENGINE*/',()=>read('game.js')).replace('/*DATA*/',()=>read('content.json')).replace('/*UI*/',()=>read('art.js')+'\n'+read('ui.js')).replace('/*CSS*/',()=>css))
