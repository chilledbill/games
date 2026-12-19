const vm=require('vm'),fs=require('fs'),assert=require('assert').strict
const nodes={},events={},localStorage={}
const document={getElementById:id=>nodes[id]??={},addEventListener:(k,f)=>events[k]=f}
const context=vm.createContext({document,localStorage,window:{scrollTo(){}},confirm:()=>true})
const script=fs.readFileSync('index.html','utf8').split('<script>')[1].split('</script>')[0]
vm.runInContext(script,context)
function click(action,key='',value=false){
 const markup=nodes.view.innerHTML+nodes.tabs.innerHTML
 assert(markup.includes('data-action="'+action+'" data-key="'+key+'" data-value="'+value+'"'),action+key)
 events.click({target:{closest:()=>({isConnected:true,dataset:{action,key,value:String(value)}})}})
}
click('sell','ward');click('send','crypt');click('sell','blade');click('send','road')
click('pass');click('sell','pick');click('send','mine',true);click('end')
click('tab','Stock');click('forge');click('tab','Save');click('save');click('load')
assert.equal(vm.runInContext('s.stock.silver',context),1)
assert(nodes.stats.textContent.includes('Day 2'))
click('tab','Ledger');assert(nodes.view.innerHTML.includes('Moonfall Mine'))
console.log('Bundled controls passed with simulated DOM')
