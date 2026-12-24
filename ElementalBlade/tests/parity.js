import {createSimulation} from '../src/sim.js'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const data=JSON.parse(readFileSync('content/arena.json'))
// Replay the original M1 control profile. Current movement is tested in combat.js.
data.abilities.find(skill=>skill.id==='wide_slash').movement={windup:0,active:0,recovery:0}
data.behaviors.find(b=>b.id==='pursue').positioning=false
const hash=createHash('sha256')
for(const count of [1,3,5]) for(const mode of ['idle','slash','moving']){
  const sim=createSimulation({...data,spawns:data.spawns.slice(0,count+1)})
  for(let i=0;i<600;i++){
    const moving=mode==='moving'
    sim.enqueue({attack:mode!=='idle' && i%31===0,face:moving?i/45:Math.PI,
      x:moving?Math.sin(i/42):0,z:moving?Math.cos(i/37):0})
    const events=sim.step()
    const {actors,result}=sim.getView()
    const state=actors.map(a=>[a.id,a.x,a.z,a.face,a.hp,a.phase,a.remaining,a.execution?.id,a.execution?.victims])
    hash.update(JSON.stringify([state,result,events.map(e=>[e.tick,e.type,e.id,e.target,e.execution,e.damage,e.reason])]))
    if(result)break
  }
}
const baseline='ae3222b294302e55bda8f0da65a6d7f72041c8455970af424466a923d00b8d96'
if(hash.digest('hex')!==baseline) throw Error('M1 encounter traces changed. Review balance or rules.')
console.log('Nine M1 encounter traces match')
