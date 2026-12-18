import bpy, math, sys
from pathlib import Path
args=sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
if len(args)!=2: raise SystemExit("Usage: blender -b --python tools/build_rider.py -- /path/to/Spacesuit.gltf /path/to/rider.glb")
from mathutils import Vector, Quaternion, Matrix
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(Path(args[0]).resolve()))
a=next(o for o in bpy.data.objects if o.type=='ARMATURE'); a.animation_data_clear()
for action in list(bpy.data.actions): bpy.data.actions.remove(action)
p=a.pose.bones
def upd(): bpy.context.view_layer.update()
def reset():
 for b in p: b.matrix_basis=Matrix.Identity(4); b.rotation_mode='QUATERNION'
 upd()
def move(name,pos):
 b=p[name]; m=b.matrix.copy();m.translation=Vector(pos);b.matrix=m;upd()
def aim(name,direction):
 b=p[name]; m=b.matrix.copy(); v=(m.to_3x3()@Vector((0,1,0))).normalized(); q=v.rotation_difference(Vector(direction).normalized()); m=q.to_matrix().to_4x4()@m;m.translation=b.matrix.translation;b.matrix=m;upd()
def rot(name,axis,angle):
 b=p[name];m=b.matrix.copy(); o=m.translation.copy();m=Quaternion(Vector(axis),math.radians(angle)).to_matrix().to_4x4()@m;m.translation=o;b.matrix=m;upd()
def leg(side,foot):
 upper=p['UpperLeg.'+side]; lower=p['LowerLeg.'+side]
 hip=upper.head.copy(); ankle=Vector((foot[0],foot[1],.105));d=ankle-hip;dist=min(d.length,.862);u=d.normalized();l=.433
 center=hip+u*(dist*.5); bend=Vector((0,-1,0));bend=(bend-u*bend.dot(u)).normalized();knee=center+bend*math.sqrt(max(.0001,l*l-dist*dist*.25))
 aim(upper.name,knee-hip);aim(lower.name,ankle-p[lower.name].head)
 move('Foot.'+side,foot)
def pose(i):
 reset()
 h=[.70,.54,.42,.42][i]; lean=[10,43,28,28][i]
 move('Body',(0,.02,h));rot('Hips',(1,0,0),lean*.42);rot('Abdomen',(1,0,0),lean*.38);rot('Torso',(1,0,0),lean*.20)
 if i==2:rot('Torso',(0,1,0),-23)
 if i==3:rot('Torso',(0,1,0),23)
 leg('L',(.30,-.06,.023));leg('R',(-.30,-.06,.023))
 if i==0:arm=[((.65,-.18,-.62),(.1,-.25,-1)),((-.65,-.18,-.62),(-.1,-.25,-1))]
 elif i==1:arm=[((.30,-.18,-1),(-.25,-1,.18)),((-.30,-.18,-1),(.25,-1,.18))]
 elif i==2:arm=[((.35,-.10,-1),(.23,-.18,-1)),((-.8,-.1,-.25),(-1,-.18,-.25))]
 else:arm=[((.8,-.1,-.25),(1,-.18,-.25)),((-.35,-.10,-1),(-.23,-.18,-1))]
 for side,(u,l) in zip(['L','R'],arm):aim('UpperArm.'+side,u);aim('LowerArm.'+side,l)
 rot('Head',(1,0,0),-lean*.65)
 for b in p:
  for path in ['location','rotation_quaternion','scale']: b.keyframe_insert(data_path=path,frame=1+i*30,group=b.name)
for i in range(4):pose(i)
a.animation_data.action.name='RidingPoses'
bpy.context.scene.frame_start=1;bpy.context.scene.frame_end=91;bpy.context.scene.render.fps=30
bpy.context.scene.frame_set(1)
bpy.ops.export_scene.gltf(filepath=str(Path(args[1]).resolve()),export_format='GLB',export_animations=True,export_animation_mode='ACTIONS',export_frame_range=True,export_force_sampling=True)
print('done')
