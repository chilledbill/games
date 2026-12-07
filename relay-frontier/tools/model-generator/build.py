"""Build phase-one terrain. Run with stock Python 3 from any directory."""
import json
import math
from pathlib import Path
from glb import Model

ROOT = Path(__file__).resolve().parents[2]
PALETTE = json.loads((ROOT/'assets/materials/palette.json').read_text())


def rectangle(w, d, cut):
    x, z = w/2, d/2
    if cut < .005:
        return [(-x,-z),(x,-z),(x,z),(-x,z)]
    c = min(cut, x*.8, z*.8)
    return [(-x+c,-z),(x-c,-z),(x,-z+c),(x,z-c),(x-c,z),(-x+c,z),(-x,z-c),(-x,-z+c)]


def plate(m, x, z, w, d, lo, hi, mat, cut=.025, bevel=.012):
    """Clipped footprint and sloped shoulder, with planar top and flat normals."""
    bevel = min(bevel,(hi-lo)*.65,w*.15,d*.15)
    rings = []
    for y, inset in [(lo,0),(hi-bevel,0),(hi,bevel)] if bevel else [(lo,0),(hi,0)]:
        rings.append([(x+a,y,z+b) for a,b in rectangle(w-2*inset,d-2*inset,cut)])
    m.face(mat,rings[0])
    for lower,upper in zip(rings,rings[1:]):
        for i in range(len(lower)):
            j=(i+1)%len(lower)
            m.face(mat,[lower[i],upper[i],upper[j],lower[j]])
    m.face(mat,rings[-1][::-1])


def strip(m, a, b, width, y, mat):
    dx,dz=b[0]-a[0],b[1]-a[1]
    scale=width/(2*math.hypot(dx,dz))
    ox,oz=-dz*scale,dx*scale
    m.face(mat,[(a[0]+ox,y,a[1]+oz),(b[0]+ox,y,b[1]+oz),
                (b[0]-ox,y,b[1]-oz),(a[0]-ox,y,a[1]-oz)])


def facing(m, turn, x=0, z=0):
    c,s=[(1,0),(0,1),(-1,0),(0,-1)][turn%4]
    m.transform=lambda a,y,b:(x+c*a-s*b,y,z+s*a+c*b)


def deck(m, kind, y=0, d=2):
    reinforced=kind==2
    glass=kind==3
    circuit=kind==4
    border=.21 if reinforced else .088
    bottom=y-.30
    size=.32 if reinforced else .245
    if glass:
        for side in range(4):
            facing(m,side)
            plate(m,0,.882,1.964 if side%2==0 else 1.564,.20,bottom,y-.08,'frame',.018)
        facing(m,0)
    else:
        plate(m,0,0,1.964,d-.036,bottom,y-.08,'frame',.022)
    if not glass:
        plate(m,0,0,1.98,d-.02,y-.08,y-.022,'armor')
    for side in range(4):
        facing(m,side)
        span,depth=(2,d) if side%2==0 else (d,2)
        width=span*.43
        plate(m,0,depth/2-.009,width+.06,.018,bottom+.069,bottom+.185,'recess',.004,.003)
        plate(m,0,depth/2-.003,width,.006,bottom+.08,bottom+.163,'cyan',0,.002)
        # Border rails stop at the four independent corner castings.
        plate(m,0,depth/2-border/2,span-2*size,border,y-.085,y-(.01 if reinforced else 0),'rim' if not glass else 'teal',.014)
        if reinforced:
            plate(m,0,depth/2-border/2,span-2*size,border*.81,y-.008,y-.0008,'frame',.012,.003)
            for i in range(5):
                x=(i-2)*.25
                strip(m,(x-.047,depth/2-.167),(x+.047,depth/2-.047),.139,y+.0000,'amber')
    facing(m,0)
    for x in (-1,1):
        for z in (-1,1):
            cx,cz=x*(1-size/2),z*(d/2-size/2)
            plate(m,cx,cz,size,size,bottom,y-.105,'frame',0,.006)
            plate(m,cx,cz,size,size,y-.105,y-(.006 if reinforced or kind==12 else 0),'rim',.023,.020)
            if reinforced or kind==12:
                plate(m,cx,cz,size*.55,size*.55,y-.0059,y-.002,'teal',.013,.001)
                plate(m,cx,cz,size*.38,size*.38,y-.002,y,'cyan',.012,.0002)
    if glass:
        for x in (-.7,.7):
            for z in (-.7,.7):
                plate(m,x,z,.23,.23,y-.22,y-.12,'armor',.035)
                plate(m,x,z,.13,.13,y-.12,y-.115,'teal',.025,.001)
        m.part='Hardlight field'
        plate(m,0,0,1.83,1.83,y-.025,y-.009,'glass',.04,.005)
        for i in range(-2,3):
            v=i*.33
            for a,b in [((v,-.9),(v,.9)),((-.9,v),(.9,v))]:
                strip(m,a,b,.018 if not i else .009,y-.008,'cyan' if not i else 'teal')
        m.part='Chassis'
        return
    w=1-border
    if circuit:
        plate(m,0,0,w*2,w*2,y-.026,y-.003,'armor',.025)
        for turn in range(4):
            facing(m,turn)
            pts=[(.08,.16),(.08,.34),(.24,.50),(.24,.74),(.35,.85)]
            for a,b in zip(pts,pts[1:]):
                strip(m,a,b,.029,y-.001,'cyan')
            strip(m,(-.53,.34),(-.53,.73),.022,y-.001,'teal')
            plate(m,-.53,.76,.104,.104,y-.003,y,'cyan',.012,.001)
        facing(m,0)
        plate(m,0,0,.36,.36,y-.003,y-.001,'cyan',.02,.001)
        plate(m,0,0,.27,.27,y-.001,y,'deck',.015,.0005)
        return
    rows=1 if d==1 else 2
    row_depth=(d-2*border)/rows
    for col in (-1,1):
        for row in range(rows):
            plate(m,col*w/2,(row-(rows-1)/2)*row_depth,w-.022,row_depth-.022,
                  y-.027,y-.002,'deck',.018,.009)
    strip(m,(0,-d/2+border),(0,d/2-border),.018,y-.008,'cyan')
    if rows==2:
        strip(m,(-w,0),(w,0),.018,y-.008,'cyan')


def tower(m, levels):
    for level in range(levels):
        lo=level*1.5
        hi=lo+1.5
        plate(m,0,0,1.87,1.87,lo,hi-.25,'recess',.08)
        for side in range(4):
            facing(m,side)
            plate(m,0,.941,1.43,.075,lo+.09,hi-.29,'frame',.04,.024)
            plate(m,0,.977,1.18,.043,lo+.19,hi-.43,'armor',.05)
            plate(m,0,.997,.86,.006,hi-.54,hi-.48,'cyan',0,.002)
            plate(m,0,.955,1.53,.085,lo,lo+.13,'frame')
        facing(m,0)
        for x in (-.862,.862):
            for z in (-.862,.862):
                plate(m,x,z,.214,.214,lo+.08,hi-.19,'rim',.024)
                for dx,dz in [(math.copysign(.105,x),0),(0,math.copysign(.105,z))]:
                    plate(m,x+dx,z+dz,.009 if dx else .077,.009 if dz else .077,
                          lo+.19,hi-.32,'cyan',0,.003)
                plate(m,x,z,.276,.276,lo,lo+.18,'frame')
        if level<levels-1:
            plate(m,0,0,2,2,hi-.25,hi,'armor',.04,.034)
    deck(m,9,levels*1.5)


def wall(m, length, capped=(True,True), sideways_light=False):
    plate(m,0,0,length,.22,.07,.82,'recess',.012)
    plate(m,0,0,length,.25,0,.13,'frame',.014)
    plate(m,0,0,length,.25,.79,.987,'rim',.014,.016)
    plate(m,0,0,length-.06,.20,.985,.991,'frame',.014,.003)
    for i in range(5):
        x=(i-2)*(length-.38)/5
        strip(m,(x-.045,-.064),(x+.045,.064),min(.17,length/7),.993,'amber')
    for sign in (-1,1):
        plate(m,0,sign*.107,length-.4,.026,.17,.72,'armor',.025)
        if sideways_light:
            plate(m,0,sign*.122,length*.41,.005,.61,.68,'cyan',0,.001)
    for end,cap in zip((-1,1),capped):
        if cap:
            x=end*(length/2-.10)
            plate(m,x,0,.18,.25,.10,.85,'frame',.01)
            for sign in (-1,1):
                plate(m,x,sign*.122,.057,.006,.17,.73,'cyan',0,.002)
            plate(m,x,0,.20,.25,.775,1,'rim',.012,.017)


def fractured(m):
    # Horizontal sections trace a shear fracture. The central channel stays clear.
    for sign in (-1,1):
        m.part='Break left' if sign<0 else 'Break right'
        levels=[(0,.42),(.19,.44),(.29,.34),(.47,.36),(.56,.46),(.74,.42),(.84,.52),(.981,.48)]
        for (lo,a),(hi,b) in zip(levels,levels[1:]):
            def ring(y,edge):
                left,right=sorted((sign*edge,sign))
                return [(left,y,-.108),(right,y,-.108),(right,y,.108),(left,y,.108)]
            low,high=ring(lo,a),ring(hi,b)
            for i in range(4):
                j=(i+1)%4
                fracture=i==(1 if sign<0 else 3)
                m.face('teal' if fracture else 'armor',[low[i],high[i],high[j],low[j]])
            if lo==0: m.face('frame',low)
            if hi==.981: m.face('frame',high[::-1])
            for z in (-.109,.109):
                x1,x2=sign*a,sign*b
                pts=[(x1,lo,z),(x2,hi,z),(x2+sign*.028,hi,z),(x1+sign*.028,lo,z)]
                m.face('cyan',pts if z*sign<0 else pts[::-1])
        plate(m,sign*.755,0,.49,.245,.80,.987,'rim',.014)
        plate(m,sign*.738,0,.40,.207,.986,.991,'frame',.01,.002)
        for x in (.61,.76):
            strip(m,(sign*x-.037,-.06),(sign*x+.037,.06),.086,.993,'amber')
        plate(m,sign*.925,0,.15,.25,.77,1,'rim',.013,.015)
        plate(m,sign*.755,0,.49,.25,0,.115,'frame',.014)
        for z in (-.117,.117):
            plate(m,sign*.87,z,.10,.014,.13,.77,'frame',.008)
            plate(m,sign*.87,z*1.05,.052,.004,.18,.71,'cyan',0,.001)
        m.collider('blocking',[sign*.67,.5,0],[.66,1,.25])
    for i,(x,y,z,s) in enumerate([(-.21,.05,.068,.095),(.17,.19,-.05,.057),(.07,.035,.08,.058)]):
        m.part=f'Fragment {i+1}'
        plate(m,x,z,s,s,y,y+s,'deck',.012,.007)


def build(item):
    m=Model()
    n=int(item['id'][-2:])
    w,h,d=item['nominal_dimensions_m_XYZ']
    if n in (5,11):
        if n==5:
            wall(m,2)
            m.collider('blocking',[0,.5,0],[2,1,.25])
        else:
            fractured(m)
    elif n in (6,7):
        # Flush butt joints share a single corner casting, within a 2 m envelope.
        side=-1 if n==6 else 1
        for turn,x,z in [(0,-side*.125,side*.875),(1,side*.875,-side*.125)]:
            facing(m,turn,x,z)
            wall(m,1.75,(side==1,side==-1),True)
            m.collider('blocking',[x,.5,z],[1.75,1,.25] if not turn else [.25,1,1.75])
        facing(m,0,side*.875,side*.875)
        plate(m,0,0,.25,.25,0,1,'rim',.018,.022)
        m.collider('blocking',[side*.875,.5,side*.875],[.25,1,.25])
        facing(m,0)
        if n==6:
            m.part='Optional corner landing'
            plate(m,-.23,-.23,1.04,1.04,-.12,-.024,'frame',.015)
            for x in (-.49,.03):
                for z in (-.49,.03):
                    plate(m,x,z,.505,.505,-.025,0,'deck',.012,.006)
            strip(m,(-.75,-.23),(.29,-.23),.014,-.009,'cyan')
            strip(m,(-.23,-.75),(-.23,.29),.014,-.009,'cyan')
            m.collider('walkable',[-.23,-.06,-.23],[1.04,.12,1.04])
            m.colliders[-1]['optionalPart']=m.part
    elif n in (9,10):
        tower(m,n-8)
        m.collider('blocking',[0,(h-.05)/2,0],[w,h-.05,d])
        m.collider('walkable',[0,h-.025,0],[w,.05,d])
    else:
        deck(m,n,d=d)
        if n==12:
            m.part='Lift emitter'
            plate(m,0,0,1.58,1.58,-.397,-.30,'armor',.12)
            plate(m,0,0,1.22,1.22,-.46,-.397,'recess',.12)
            plate(m,0,0,.94,.94,-.50,-.46,'cyan',.16)
        m.collider('walkable',[0,-.15,0],[w,.3,d])
    m.save(ROOT/'assets'/item['output'],PALETTE,dict(assetId=item['id'],units='m',colliders=m.colliders))


if __name__=='__main__':
    for item in json.loads((ROOT/'asset-kit/asset_manifest.json').read_text())['assets']:
        if item['category']=='01_terrain':
            build(item)
