"""Every character in the game, from four directions.

Shapes are written once for a front view (facing down right) and a back view
(facing up right). Facing left turns the measurements before anything is lit,
so light always comes from the upper left and weapons stay in the left hand.
"""
from contextlib import contextmanager

import numpy as np

from pixel import Sprite, ramp

FUR=ramp("1c1210 3a261c 5c3f2a 82603f a8845a ccae80");ASH=ramp("1e1c22 3c3a40 625e60 8c8680 b6ae9e dcd4c0")
GREY=ramp("14141c 2a2b36 454650 666670 8c8b90 b6b4b0");BROWN=ramp("17100f 2e211c 4a372c 6a5240 8e7256 b09678")
BEAR=ramp("0a0a10 181822 292a36 3e404e 5a5c68 82828a");SNK=ramp("0e1a16 1c3428 30523a 4e7448 7a9a5c b0c080")
PALE=ramp("2a2834 565264 8a8494 b8b2b6 dcd6d0 f6f2e8")
SK=ramp("2c1412 552a24 80463a a86a52 cc9474");HUM=ramp("3a201e 6e4236 a06c54 c89a78 e8c8a4");PINK=ramp("341a1e 643640 94565a be8078 dcaa9a")
BLU=ramp("141a24 2a3844 445a66 668088 94aaa8");LE=ramp("120d10 261a1a 402c26 604636 84644a")
AR=ramp("0e0e16 20222c 363a46 545a66 7e8488 b0b2aa");GO=ramp("24160e 543618 8a6228 bc9240 e4c878")
RD=ramp("180a0e 360f16 5c1a1e 862c28 ae4c3a");TI=ramp("20140e 46301a 725028 9c763c c49e5c")
CK=ramp("0e0d14 1c1b26 2e2d3a 454452 625f6c 868088");CL=ramp("16161e 2c2e38 484c56 6a6e74 92948e");BO=ramp("2a2220 5a4c40 8e7e68 bcae90 e2d8bc")
SAF=ramp("2a1a10 5a3a1c 8c6428 b88e44 dcbc74");CRM=ramp("2a2424 584c44 8a7a68 b4a48a d8ccae");TEAL=ramp("0c1a20 183640 2c5660 4a7c80 7ca6a0")
HAIR=ramp("1a0c0a 3c1812 662a1c 8e4428 b46a40");INK=ramp("0c0a10 16141c 24222c 383642 55525e");PLUM=ramp("140e1a 2a1c34 463050 684a70 906e94")
EM=ramp("6a1a06 f07018 ffd880");CY=ramp("0c4058 46c0d8 d8fcff");VI=ramp("3a1460 a860f0 ecd0ff");GR=ramp("1c4010 a4d840 f4ffb0")

TIG=ramp("2a0e08 64240e a2461a cc6e26 e6983e f4c878");CREAM=ramp("3a2a20 7a6048 b49a74 dcc8a0 f4e8cc");WEA=ramp("1c100a 3e2414 6a4020 94602e ba8644 d8b070")
YEL=ramp("241604 543508 8c5c10 c08a1c e4b83a f8e27c");MUST=ramp("1e1408 443010 72541c 9c7a2c c4a24a e4cc80");JADE=ramp("0c2018 1a4434 2e6c50 4c9470 7cbc94 b8e0c0")


class Fig(Sprite):
    """A figure whose parts can be posed. With no rig it is the standing picture."""
    def __init__(s, w, h, x, y, turn):
        super().__init__(w, h);s.turn=-1 if turn else 1;s.base=(40,78,x,y);s.k=(1,1);s.foot=(x,y)
        s.rig=None;s.A=None;s.rest=None;s.log=[];s.many=0;s.food=None;s.empty=False
    def raw(s, x, y):   # where a measurement lands before any posing
        px,py,ox,oy=s.base;return ox+(x-px)*s.k[0]*s.turn, oy+(y-py)*s.k[1]
    def pose(s, x, y, A):   # A moves points measured from the feet, as if facing right
        fx,fy=s.foot;X,Y=(x-fx)*s.turn,y-fy
        return fx+(A[0,0]*X+A[0,1]*Y+A[0,2])*s.turn, fy+A[1,0]*X+A[1,1]*Y+A[1,2]
    def at(s, x, y):
        x,y=s.raw(x,y);return (x,y) if s.A is None else s.pose(x,y,s.A)
    @contextmanager
    def part(s, name):   # everything drawn inside belongs to this part of the rig
        old=s.A
        if s.rig is not None:s.A=s.rig.get(name,old)
        yield
        s.A=old
    @contextmanager
    def nudge(s, x, y, deg, about=(41,45), name='head'):   # another copy of a part, moved and tilted
        old,log=s.A,s.log
        fx,fy=s.foot;px,py=s.raw(*about);px,py=(px-fx)*s.turn,py-fy;k=(s.k[0]+s.k[1])/2
        a=np.radians(deg);c,n=np.cos(a),np.sin(a)
        tilt=np.array([[c,-n,px-c*px+n*py+x*k],[n,c,py-n*px-c*py+y*k],[0,0,1]])
        s.A=s.rig[name]@tilt;s.log=list(log)
        yield
        s.A,s.log=old,log
    def _hairs(s, hairs):   # fur keeps the places it has in the standing picture
        fx,fy=s.foot
        if s.rest is None:s.log.append([(x-fx,y-fy,d,n) for x,y,d,n in hairs]);return hairs
        s.log.append(0);out=[]
        for x,y,d,n in s.rest[len(s.log)-1]:
            x,y=x+fx,y+fy
            if s.A is not None:x,y=s.pose(x,y,s.A)
            out.append((x,y,d,n))
        return out
    def scale(s, kx, ky, px=40, py=78):   # resize what follows, keeping (px, py) where it is
        x,y=s.raw(px,py);s.base=(px,py,x,y);s.k=(kx,ky)
    def f(s, pts):
        r=(s.k[0]+s.k[1])/2;return [(*s.at(p[0],p[1]),*[v*r for v in p[2:]]) for p in pts]
    def _poly(s, p, smooth=True):return super()._poly(s.f(p),smooth)
    def _limb(s, p):return super()._limb(s.f(p))
    def _q(s, x, y):
        x,y=s.at(x+(.5 if s.turn<0 else 0),y);return int(x-(.5 if s.turn<0 else 0)),int(y)
    def stroke(s, p, r, tone, width=1, **k):return super().stroke([s._q(*q) for q in p],r,tone,max(1,round(width*s.k[1])),**k)
    def px(s, d, r, tone, glow=False):
        n=2 if s.k[1]>1.3 else 1
        super().px([(x+i,y+j) for x,y in (s._q(*q) for q in d) for i in range(n) for j in range(n)],r,tone,glow)
    def fur(s, *a, **k):l=k.get('lean',(.3,1));k['lean']=(l[0]*s.turn,l[1]);super().fur(*a,**k)
    def blob(s, p, r, round=6, *a, **k):
        m=(s.k[0]+s.k[1])/2
        if k.get('folds'):k['folds']=[([q[:2] for q in s.f(c)],x*m,w*m) for c,x,w in k['folds']]
        return super().blob(p,r,round*m,*a,**k)
    def limb(s, p, r, round=None, **k):return super().limb(p,r,(round or max(q[2] for q in p))*(s.k[0]+s.k[1])/2,**k)
    def inside(s, p, smooth=True):return s._reduce(s._poly(p,smooth))>=.5


# ---- weapons: x, top, bottom, height of the hand -------------------------------------------------
def pole(s,x,a,b,r,w=1.4):s.limb([(x,a+(b-a)*i/20,w) for i in range(21)],r,bias=-1)
def w_staff(s,x,a,b,h):
    pole(s,x,a,b,AR,1.5);pole(s,x,a,a+13,GO,2);pole(s,x,b-13,b,GO,2);s.px([(x-1,a+7),(x,a+7),(x-1,b-7),(x,b-7)],GO,0)
def w_rings(s,x,a,b,h):
    pole(s,x,a+10,b,SAF,1.2);s.limb([(x,a+12,1.3),(x-6,a+7,1.3),(x-5,a,1.3),(x,a-3,1.4),(x+5,a,1.3),(x+6,a+7,1.3),(x,a+12,1.3)],GO)
    s.limb([(x,a-3,1.2),(x,a-6,.9)],GO,bias=1)
    for d in(-7,7):s.limb([(x+d,a+8,.9),(x+d*1.25,a+11,.9),(x+d*.9,a+13,.9)],GO,bias=1)
def w_rake(s,x,a,b,h):
    pole(s,x,a+4,b,LE,1.6);s.limb([(x-10,a+4,2.1),(x+10,a+4,2.1)],AR)
    for d in range(-9,11,3):s.limb([(x+d,a+6,.9),(x+d,a+11,.6)],AR,bias=1)
    s.limb([(x,a+1,1.8),(x,a+8,1.8)],GO)
def w_pearl(s,x,a,b,h):
    pole(s,x,a+10,b,PALE,1.2);s.limb([(x-5,a-1,.9),(x-6,a+6,1.3),(x,a+11,1.6),(x+6,a+6,1.3),(x+5,a-1,.9)],GO)
    s.ell(x,a+3,3.8,3.8,CY,flat=1);s.px([(x-2,a+1),(x-1,a+1),(x-2,a+2)],CY,2,glow=True)
def w_spade(s,x,a,b,h):
    pole(s,x,a+6,b-6,LE,1.5);s.limb([(x-8,a,.7),(x-6.5,a+5,2),(x,a+8,2.6),(x+6.5,a+5,2),(x+8,a,.7)],AR,bias=1)
    s.blob([(x-2,b-9),(x+2,b-9),(x+5,b-1),(x,b+1),(x-5,b-1)],AR,2,smooth=False);s.limb([(x,a+9,2),(x,a+12,1.8)],GO)
def w_sabre(s,x,a,b,h):
    s.blob([(x-1.6,h-4),(x+1.8,h-4),(x+3.5,h-18),(x+1,h-34),(x-3,h-27),(x-2.4,h-16)],AR,2.4,bias=1,smooth=False);s.px([(x+2,h-14),(x+2,h-21)],AR,0)
    s.limb([(x-3.5,h-3.5,1.2),(x+3.5,h-3.5,1.2)],LE,bias=1);s.limb([(x,h,1.2),(x,h+5,1.4)],LE)
def w_spear(s,x,a,b,h):
    pole(s,x,a+10,b,LE,1.2);s.blob([(x,a-3),(x+3.2,a+5),(x+1.2,a+11),(x-1.2,a+11),(x-3.2,a+5)],AR,2,smooth=False,bias=1)
    s.limb([(x,a+12,2),(x-1,a+17,2.2),(x-1,a+21,.8)],RD)
def w_sword(s,x,a,b,h):
    s.blob([(x-1.7,h-5),(x+1.7,h-5),(x+1.7,h-31),(x,h-36),(x-1.7,h-31)],PALE,2,smooth=False);s.stroke([(x,h-6),(x,h-32)],PALE,1)
    s.limb([(x-4,h-4.5,1.2),(x+4,h-4.5,1.2)],GO);s.limb([(x,h,1.2),(x,h+5,1.4)],LE);s.limb([(x,h+6,1),(x-2,h+11,1.3),(x-1,h+16,.7)],RD)
def w_brush(s,x,a,b,h):
    pole(s,x,a+14,b,RD,1.4);s.limb([(x,a+13,2.2),(x,a+17,2)],GO)
    s.blob([(x-3.5,a+12),(x-4,a+6),(x-1,a),(x+1,a-6),(x+3.5,a+4),(x+3.5,a+12)],PALE,3);s.blob([(x-2,a),(x+1,a-6),(x+2.4,a+1)],INK,2,line=False)
def w_glaive(s,x,a,b,h):
    pole(s,x,a+10,b,LE,1.3);s.blob([(x,a-9),(x+4,a+2),(x+1.4,a+11),(x-1.4,a+11),(x-4,a+2)],AR,3,smooth=False,bias=1);s.stroke([(x,a-6),(x,a+9)],AR,1)
    s.limb([(x,a+12,2.6),(x-1,a+18,3),(x-2,a+24,1)],PLUM);s.limb([(x,a+11,2),(x,a+12,2)],GO);pole(s,x,b-5,b,GO,1.7)


def in_part(name):
    def wrap(draw):
        def inner(s,*a,**k):
            with s.part(name):return draw(s,*a,**k)
        return inner
    return wrap


# ---- body parts ----------------------------------------------------------------------------------
def boots(s,v,cloth,boot,guard=None):
    if v=='f':
        with s.part('leg1'):s.limb([(46,61,4),(48,67,3.3),(47,72,2.5)],cloth,bias=-1);s.blob([(44,69),(50,69),(51,73),(55,75),(54,78),(45,77)],boot,3,bias=-1)
        with s.part('leg2'):s.limb([(36,62,4.3),(33,69,3.6),(34,75,2.7)],cloth);s.blob([(30,72),(37,72),(38,76),(43,79),(42,82),(31,81)],boot,3)
        if guard:
            with s.part('leg1'):s.blob([(45,64),(51,64),(50,71),(46,71)],guard,3,bias=-1)
            with s.part('leg2'):s.blob([(30,66),(37,66),(37,74),(31,74)],guard,3.5);s.stroke([(30,67),(37,67)],GO,3)
    else:
        with s.part('leg1'):s.limb([(34,60,4),(33,67,3.3),(34,72,2.5)],cloth,bias=-1);s.blob([(30,67),(37,67),(38,72),(36,77),(31,76)],boot,3,bias=-1)
        with s.part('leg2'):
            s.limb([(46,61,4.3),(47,69,3.6),(47,75,2.7)],cloth);s.blob([(43,70),(50,70),(54,74),(52,80),(44,81)],boot,3)
            if guard:s.stroke([(43,71),(50,71)],GO,3)
def robe(s,v,r,trim,shoe=LE):
    if v=='f':
        with s.part('foot2'):s.blob([(33,75),(40,76),(42,81),(33,81)],shoe,3)
        with s.part('foot1'):s.blob([(47,73),(53,73),(55,78),(47,78)],shoe,3,bias=-1)
    else:
        with s.part('foot1'):s.blob([(32,72),(38,72),(38,77),(32,77)],shoe,3,bias=-1)
        with s.part('foot2'):s.blob([(45,74),(51,74),(52,80),(45,80)],shoe,3)
    p=[(31,44),(51,44),(53,56),(58,71),(53,76),(47,73),(42,78),(35,76),(29,78),(23,73),(28,56)]
    s.blob(p,r,9,folds=[([(33,54),(29,75)],2,1.6),([(40,56),(39,76)],2,1.6),([(48,54),(53,74)],2,1.6)]);m=s.inside(p)
    s.stroke([(24,72),(30,76),(36,74),(42,76),(48,71),(54,74),(58,70)],trim,3,clip=m)
    if v=='f':s.stroke([(36,44),(43,53),(42,76)],trim,3,2,clip=m);s.stroke([(50,44),(43,53)],trim,3,2,clip=m)
    return m
def belt(s,r,buckle=GO,y=56):
    s.limb([(29,y-1,1.8),(40,y+1.6,2),(52,y-1,1.7)],r,bias=1)
    if buckle:s.ell(42,y+1.5,2.1,2.1,buckle)
PL=[(31,44),(41,42),(51,44),(52,51),(50,58),(31,58),(29,50)]
def mail(s,r,seam):
    s.blob(PL,r,8,bias=-1);m=s.inside(PL)
    for y in(47,51,55):
        s.stroke([(28,y),(40,y+2),(53,y)],seam,0,clip=m)
        for x in range(31,52,4):s.stroke([(x+(y%8==3)*2,y+1),(x+(y%8==3)*2,y+3)],seam,0,clip=m)
def kilt(s,v,r,marks=LE,b=True):
    if v=='f':
        p=[(29,55),(39,58),(51,54),(57,63),(52,68),(48,65),(43,71),(38,67),(32,71),(29,66),(23,66)];k=s.blob(p,r,7,smooth=False,folds=[([(35,58),(32,69)],1.5,1.5),([(46,58),(48,66)],1.5,1.5)])
        if marks:
            for q in[((25,63),(30,64)),((28,59),(32,61)),((31,67),(34,66)),((37,61),(41,63)),((41,67),(44,66)),((50,58),(47,60)),((54,62),(49,63))]:s.stroke(q,marks,0,clip=k)
        if b:belt(s,LE)
    else:s.blob([(28,55),(52,55),(57,64),(52,69),(46,66),(40,71),(35,66),(29,69),(24,63)],r,7,smooth=False,folds=[([(34,58),(31,67)],1.5,1.5),([(46,58),(50,67)],1.5,1.5)])
@in_part('cape')
def cape(s,v,r):
    if v=='f':s.blob([(31,43),(44,41),(48,60),(42,70),(38,64),(33,78),(28,70),(22,79),(20,70),(14,74),(18,58),(24,48)],r,9,smooth=False,folds=[([(33,46),(28,60),(23,76)],2,1.8),([(38,46),(36,58),(33,74)],2,1.8)])
    else:s.blob([(30,42),(51,42),(55,53),(57,64),(54,71),(50,65),(46,75),(41,67),(36,74),(32,66),(27,71),(25,62),(27,51)],r,10,smooth=False,folds=[([(35,46),(32,58),(29,69)],2.2,1.8),([(42,46),(42,58),(41,66)],2,1.6),([(48,46),(50,58),(52,68)],2.2,1.8)])
@in_part('tail')
def tail(s,v,r,k=1):
    if v=='f':s.limb([(33,60,2*k),(24,64,2.1*k),(16,60,2*k),(13,52,1.8*k),(17,47,1.5*k),(20,50,1)],r)
    else:s.limb([(41,60,2.1*k),(34,67,2.2*k),(23,66,2*k),(14,60,1.9*k),(11,52,1.7*k),(15,47,1.4*k),(18,50,1)],r)
@in_part('tail')
def brushtail(s,v,r):
    p=[(34,58,2.5),(25,61,4),(17,58,4.6),(12,50,3.4),(11,44,1)] if v=='f' else [(41,59,2.5),(33,66,4.2),(23,66,4.8),(15,59,3.8),(12,51,1)]
    s.limb(p,r);s.fur(21,50,length=4,lean=(-.6,-.5))
def pauldron(s,q,r,b,trim=GO):
    p=s.blob(q,r,5,bias=b)
    if trim:s.stroke(q[2:5],trim,3,clip=p)
def arm(s,pts,c,b=0,move=((0,0),(0,0))):
    (ex,ey),(hx,hy)=move;p0,p1,p2=pts;pts=[p0,(p1[0]+ex,p1[1]+ey,p1[2]),(p2[0]+hx,p2[1]+hy,p2[2])]
    s.limb(pts,c['sleeve'],bias=b);(x0,y0,_),(x1,y1,_)=pts[1:]
    if c.get('wide'):s.limb([(x0,y0,3),(x1+(x0-x1)*.25,y1+(y0-y1)*.25,4.3)],c['sleeve'],bias=b)
    else:s.limb([(x0,y0+.5,3),(x1+(x0-x1)*.2,y1+(y0-y1)*.2,2.6)],c['bracer'],bias=b)
    s.ell(x1,y1+1.5,2.8,2.6,c['hand'],bias=b)

def figure(s,v,near,c,rig=None):
    """near: the weapon hand (always the left) is on the side closest to us.
    rig: a function from animate.py that says how far each part has moved."""
    s.scale(*c.get('bulk',(1,1)));sh=c.get('shoulder');held=free=((0,0),(0,0))
    grip=((17,53) if near else (62,47)) if v=='f' else ((63,53) if near else (18,46))   # the hand on the weapon
    if rig:s.rig,held,free=rig(s,grip);s.A=s.rig['body']
    P=lambda q,b:pauldron(s,q,sh,b,c.get('trim',GO)) if sh else None
    def weapon(*a):
        if rig and s.empty:return   # it has left the hand
        with s.part('weapon'):c['weapon'](s,*a)
    if rig and s.many:more_arms(s,c,grip,s.many)
    if v=='f':
        if 'behind' in c:c['behind'](s,v)
        c['lower'](s,v)
        if near:arm(s,[(51,46,3.2),(56,53,2.8),(55,59,2.3)],c,-1,free)
        else:
            weapon(62,9,82,47);arm(s,[(51,46,3.2),(57,52,2.8),(61,46,2.4)],c,-1,held)
        P([(47,41),(54,42),(58,48),(54,51),(48,48)],-1)
        if near:weapon(17,11,84,53);arm(s,[(31,47,3.6),(24,55,3),(18,52,2.4)],c,0,held)
        else:arm(s,[(31,47,3.6),(24,54,3),(26,61,2.4)],c,0,free)
        P([(35,41),(27,42),(21,50),(25,54),(34,52),(37,46)],0)
    else:
        if not near:weapon(18,9,80,46);arm(s,[(29,46,3.2),(22,51,2.8),(18.5,45,2.4)],c,-1,held)
        c['lower'](s,v)
        if near:arm(s,[(29,46,3.2),(24,53,2.8),(24,59,2.3)],c,-1,free)
        if 'behind' in c:c['behind'](s,v)
        P([(34,41),(27,41),(22,47),(25,51),(33,48)],-1)
        if not near:arm(s,[(51,47,3.6),(57,54,3),(55,61,2.4)],c,0,free)
        else:weapon(63,11,84,53);arm(s,[(51,47,3.6),(57,55,3),(62,52,2.4)],c,0,held)
        P([(46,41),(54,42),(60,50),(56,54),(47,52),(44,46)],0)
    if 'neck' in c:c['neck'](s,v)
    body=s.base,s.k;s.scale(*c.get('head_size',(1,1)),41,45)
    if rig and s.many>.4:   # two more faces, one looking out past each ear
        for x in(-1,1):
            with s.nudge(x*15*s.many,1,x*13*s.many):c['head'](s,v)
    with s.part('head'):c['head'](s,v)
    if rig and s.over:   # an empty hand lifted to the face goes in front of it
        s.base,s.k=body
        arm(s,([(51,46,3.2),(56,53,2.8),(55,59,2.3)] if near else [(31,47,3.6),(24,54,3),(26,61,2.4)]) if v=='f' else [(29,46,3.2),(24,53,2.8),(24,59,2.3)] if near else [(51,47,3.6),(57,54,3),(55,61,2.4)],c,0,free)
    if rig and s.food:
        with s.part('body'):bun(s,*s.food)
def more_arms(s,c,grip,grow):
    """Three Heads, Six Arms: four extra arms fan out behind, each with a weapon of its own."""
    for side,out,up,deg in((-1,13,-9,-62),(1,13,-9,62),(-1,17,5,-104),(1,17,5,104)):
        x0,y0=41+side*8,46;x,y=x0+side*out*grow,y0+up*grow
        with s.nudge(x-grip[0],y-grip[1],deg*grow,grip,'body'):c['weapon'](s,grip[0],11,84,grip[1])
        s.limb([(x0,y0,3.2),(x0+(x-x0)*.6,y0+(y-y0)*.4+2,2.9),(x,y,2.4)],c['sleeve'],bias=-1);s.ell(x,y+1,2.8,2.6,c['hand'],bias=-1)
def bun(s,x,y,bites):
    """Pigsy's snack: a steamed bun, less of it each time."""
    s.ell(x,y,5,4.4,CRM,bias=1)
    if bites<2:s.px([(int(x),int(y)-3),(int(x)-1,int(y)-2),(int(x)+1,int(y)-2)],SAF,2)
    for i in range(bites):s.ell(x+3.4-i*3,y-2.5,2.3,2.3,SAF,line=False,flat=2)
def scarf(r):return lambda s,v:s.limb([(33,44,2.4),(42,46.5,2.8),(50,43,2.2)] if v=='f' else [(31,44,2.3),(41,47,2.8),(50,44,2.3)],r,bias=1)


# ---- heads ---------------------------------------------------------------------------------------
def eyes(s,r,y=34,xs=(44,52)):
    a,b=xs;s.px([(a,y),(a+1,y),(b,y),(b+1,y)],r,1,glow=True);s.px([(a+2,y),(b-1,y)],r,2,glow=True)
def h_monkey(s,v):
    if v=='f':
        s.blob([(41,46),(35,44),(28,47),(29,42),(22,42),(26,37),(19,34),(25,31),(20,25),(27,25),(26,17),(33,20),(35,12),(40,17),(46,11),(48,17),(54,16),(54,22),(59,26),(57,32),(57,38),(52,44)],FUR,10,smooth=False)
        s.fur(3,70,length=4,lean=(-.8,.5));s.ell(33,34,2.6,3.4,SK,bias=-1);s.px([(33,34),(33,35),(34,35)],SK,0)
        s.blob([(40,31),(44,29),(48,31),(52,29),(55,31),(55,36),(52,40),(45,41),(40,37)],SK,6);s.blob([(45,37),(49,35),(54,36),(56,39),(53,43),(47,43),(44,40)],SK,4,bias=1,line=False)
        s.stroke([(46,41),(50,42),(54,40)],SK,0);s.px([(47,42),(53,41)],BO,4);s.px([(50,38),(53,38)],SK,0);s.stroke([(41,31),(47,34)],FUR,0,2);s.stroke([(51,33),(55,31)],FUR,0,2);eyes(s,EM,35)
        s.limb([(27,26,1),(35,27,1.2),(45,26.5,1.2),(55,24,1)],GO,bias=1);s.ell(48,26,2,2,GO,bias=1);s.px([(48,26)],EM,1)
    else:
        s.blob([(55,30),(60,33),(60,38),(56,42),(52,40)],SK,3)
        s.blob([(31,45),(25,48),(26,42),(19,42),(23,36),(17,32),(23,28),(20,21),(28,21),(29,13),(35,17),(39,10),(43,15),(49,11),(50,17),(56,18),(56,24),(59,29),(56,34),(56,41),(51,45),(47,51),(43,46),(38,52),(35,46)],FUR,11,smooth=False)
        s.fur(9,110,length=5,lean=(-.35,.9));s.ell(52,34,2.3,3.2,SK,bias=-1);s.px([(52,34),(52,35)],SK,0);s.limb([(22,25,1),(32,28.5,1.2),(44,28.5,1.2),(56,24,1)],GO,bias=1)
def human(s,skin,look,y=33):
    s.ell(33,34,2.4,3.8,skin,bias=-1);s.blob([(34,25),(43,21),(53,24),(55,32),(53,39),(47,43),(39,41),(34,34)],skin,8)
    s.stroke([(43,31),(47,32)],LE,0);s.stroke([(51,32),(54,31)],LE,0)
    if look:eyes(s,look,34,(44,51))
    else:s.px([(45,34),(46,34),(45,35),(52,34),(52,35),(53,34)],LE,0)
    s.px([(50,37),(49,37)],skin,1);s.stroke([(46,40),(50,40)],skin,0)
def h_monk(s,v):
    cr=[(28,28),(28,18),(33,21),(35,12),(40,18),(44,9),(48,17),(53,12),(54,20),(58,18),(57,27),(48,29),(38,30)]
    if v=='f':
        s.blob([(30,28),(34,28),(33,44),(28,48),(27,38)],RD,3,bias=-1);human(s,HUM,None);s.blob(cr,SAF,5,smooth=False)
        for a in((33,24),(39,24),(46,23),(52,22)):s.ell(*a,1.7,2.4,RD,bias=1)
        s.stroke([(28,27),(38,29),(48,28),(57,26)],GO,4)
    else:
        s.blob([(55,31),(58,34),(57,39),(53,41)],HUM,3);s.ell(41,33,13,11.5,HUM);s.ell(53,35,2.2,3.8,HUM,bias=-1)
        s.blob([(25,27),(26,17),(31,20),(34,11),(39,17),(43,9),(47,16),(52,12),(54,19),(57,18),(57,26),(48,31),(35,31)],SAF,6,smooth=False);s.stroke([(25,26),(35,30),(48,30),(57,25)],GO,4)
        s.blob([(35,29),(39,30),(37,46),(33,50),(32,40)],RD,3);s.blob([(45,30),(49,29),(50,42),(48,50),(45,42)],RD,3)
def h_pig(s,v):
    if v=='f':
        s.blob([(50,20),(58,18),(63,27),(60,34),(53,28)],PINK,3,bias=-1);s.ell(42,31,13.5,12.5,PINK)
        s.blob([(33,17),(42,12),(52,16),(55,23),(45,26),(35,26),(30,23)],INK,6);s.stroke([(31,24),(38,26),(47,26),(55,23)],GO,3);s.ell(47,20,2,2,GO)
        s.ell(53,36,6,5,PINK,bias=1);s.px([(52,36),(52,35),(56,36),(56,35)],PINK,0);s.stroke([(42,42),(48,43),(54,42)],PINK,0);s.px([(46,41),(46,40),(56,41),(56,40)],BO,4)
        s.stroke([(42,28),(47,30)],LE,0,2);s.stroke([(52,29),(56,28)],LE,0);s.px([(44,32),(45,32),(53,31),(54,31)],EM,1,glow=True)
        s.blob([(33,22),(25,20),(17,27),(15,38),(22,41),(29,34),(34,29)],PINK,4);s.stroke([(28,26),(21,33),(20,37)],PINK,0)
    else:
        s.ell(57,35,4.5,4,PINK,bias=1);s.ell(41,31,14,12.5,PINK);s.blob([(28,26),(31,16),(41,11),(51,15),(55,24),(48,30),(35,31)],INK,7);s.stroke([(28,26),(35,30),(48,29),(55,23)],GO,3)
        s.blob([(29,23),(21,21),(14,29),(14,39),(20,41),(27,34),(31,29)],PINK,4,bias=-1);s.blob([(51,23),(58,20),(65,28),(66,38),(60,40),(54,33)],PINK,4);s.stroke([(36,37),(41,39),(46,37)],PINK,1)
def antlers(s,b=0):
    for p in([(34,17,1.6),(29,9,1.5),(23,4,.9)],[(31,12,1.1),(25,12,.7)],[(49,16,1.6),(54,8,1.5),(61,4,.9)],[(52,11,1.1),(58,12,.7)]):s.limb(p,BO,bias=b)
def h_dragon(s,v):
    if v=='f':
        antlers(s);s.blob([(30,20),(24,30),(22,42),(18,52),(26,50),(27,57),(33,48),(36,38)],PALE,5,smooth=False);human(s,HUM,CY)
        s.blob([(29,31),(29,20),(36,14),(45,13),(53,17),(57,25),(56,32),(53,25),(48,29),(45,23),(39,30),(36,25),(34,34),(32,42)],PALE,7,smooth=False);s.fur(5,24,length=4,lean=(-.4,.9))
        s.stroke([(34,20),(42,19),(53,21)],GO,3);s.ell(47,20,1.8,1.8,CY,flat=1)
    else:
        antlers(s);s.blob([(54,30),(57,34),(56,39),(52,41)],HUM,3);s.blob([(27,34),(27,22),(33,15),(42,12),(51,16),(56,25),(55,36),(54,46),(50,54),(47,62),(42,56),(37,64),(34,55),(28,58),(28,46)],PALE,10,smooth=False,folds=[([(36,18),(34,52)],2,2),([(46,18),(46,54)],2,2)])
        s.fur(6,60,length=6,lean=(-.05,1));s.stroke([(27,23),(36,27),(47,27),(56,23)],GO,3)
def h_sandy(s,v):
    if v=='f':
        s.blob([(38,47),(31,49),(30,43),(23,43),(26,36),(20,32),(26,28),(22,20),(30,20),(33,11),(39,16),(46,9),(49,15),(56,15),(55,22),(60,28),(57,36),(53,44)],HAIR,9,smooth=False);s.fur(8,60,length=4,lean=(-.7,.6))
        human(s,BLU,GR);s.blob([(36,37),(44,40),(50,38),(55,36),(56,43),(53,50),(49,46),(46,55),(42,48),(37,51)],HAIR,5,smooth=False,bias=1);s.stroke([(46,41),(51,40)],HAIR,0)
        s.limb([(30,24,1.2),(42,25,1.3),(56,22,1.1)],GO,bias=1);s.ell(48,23,2.3,2.8,BO)
    else:
        s.blob([(54,31),(59,34),(57,41),(52,41)],BLU,3)
        s.blob([(32,46),(26,50),(26,43),(19,43),(22,36),(16,31),(23,27),(20,19),(28,20),(31,11),(37,15),(43,8),(47,14),(54,12),(54,20),(60,24),(56,31),(58,40),(52,44),(50,54),(45,48),(40,57),(37,48)],HAIR,11,smooth=False)
        s.fur(10,120,length=5,lean=(-.3,.9));s.ell(53,34,2,3.2,BLU,bias=-1);s.limb([(23,24,1.1),(34,28,1.3),(46,28,1.3),(57,23,1.1)],GO,bias=1)
def wolf(F,look,scar=False):
    def head(s,v):
        if v=='f':
            s.blob([(46,20),(54,7),(57,23)],F,3,smooth=False,bias=-1)
            s.blob([(40,48),(34,46),(28,50),(28,43),(21,42),(25,36),(20,31),(27,27),(30,19),(39,15),(49,16),(56,22),(57,31),(53,43)],F,10,smooth=False);s.fur(12,70,length=4,lean=(-.7,.6))
            s.blob([(29,26),(29,8),(40,19)],F,3,smooth=False);s.stroke([(32,22),(31,14)],SK,1,2)
            s.blob([(44,41),(52,43),(61,42),(60,46),(52,47),(45,45)],F,3,bias=-1);s.blob([(43,33),(49,29),(56,32),(64,36),(66,40),(61,43),(51,43),(43,40)],F,5,bias=1)
            s.stroke([(46,42),(54,43),(63,42)],LE,0);s.px([(50,43),(50,44),(55,44),(60,43),(60,44)],BO,4);s.blob([(62,35),(66,36),(66,39),(62,39)],INK,2,smooth=False)
            s.stroke([(41,27),(47,30)],F,0,2);s.stroke([(52,29),(56,27)],F,0,2);eyes(s,look,31,(43,53))
            if scar:s.stroke([(43,25),(47,36)],SK,3)
        else:
            s.blob([(53,30),(62,32),(65,36),(61,40),(53,40)],F,4);s.px([(65,35),(65,36)],INK,0)
            s.blob([(27,23),(25,7),(38,17)],F,3,smooth=False,bias=-1);s.blob([(46,17),(55,6),(57,24)],F,3,smooth=False)
            s.blob([(31,46),(25,50),(25,43),(19,41),(23,35),(19,29),(26,25),(30,18),(41,14),(52,17),(57,25),(57,34),(55,42),(50,47),(46,54),(41,48),(36,53),(34,47)],F,11,smooth=False);s.fur(13,110,length=5,lean=(-.3,.9))
    return head
def h_taoist(s,v):
    wolf(GREY,VI)(s,v)
    if v=='f':s.blob([(32,20),(33,9),(47,6),(54,10),(54,19),(43,22)],INK,4,smooth=False);s.stroke([(32,19),(43,21),(54,18)],GO,3);s.blob([(43,9),(48,8),(48,16),(43,17)],SAF,2,smooth=False,bias=1);s.stroke([(45,10),(46,15)],RD,2)
    else:s.blob([(30,21),(31,9),(42,6),(53,9),(54,20),(42,24)],INK,4,smooth=False);s.stroke([(30,20),(42,23),(54,19)],GO,3)
def snake(S,look,hood=True):
    def head(s,v):
        if v=='f':
            if hood:
                s.blob([(41,50),(30,47),(22,38),(22,26),(30,16),(41,12),(52,15),(59,25),(58,38),(52,47)],S,8,bias=-1)
                for a,b in((27,29),(28,36),(54,41)):s.ell(a,b,2,2.6,S,flat=4);s.px([(a,b)],S,0)
            else:s.limb([(40,48,6),(38,38,6),(41,30,6)],S,bias=-1)
            s.blob([(33,28),(36,20),(45,16),(54,20),(61,29),(63,35),(58,39),(47,40),(37,37)],S,8,bias=1)
            s.stroke([(43,38),(53,39),(62,35)],S,0);s.px([(56,40),(56,41),(61,37),(61,38)],BO,4);s.px([(60,31),(61,31)],S,0);s.stroke([(63,36),(66,38),(69,37)],RD,4);s.stroke([(66,38),(68,40)],RD,4)
            s.stroke([(43,25),(49,28)],S,0,2);s.stroke([(55,27),(58,26)],S,0);s.px([(46,29),(47,29),(48,29),(46,30),(47,30),(56,29),(57,29)],look,1,glow=True);s.px([(47,29),(57,29)],look,2,glow=True)
            for p in[(38,24),(41,21),(45,19),(39,30),(50,20),(42,33)]:s.px([p,(p[0]+1,p[1]+1)],S,2)
        else:
            s.blob([(52,26),(62,29),(64,34),(59,38),(52,37)],S,4,bias=1)
            if hood:
                s.blob([(41,51),(29,47),(20,38),(20,26),(28,16),(41,11),(54,15),(61,26),(60,38),(53,47)],S,10);s.blob([(34,28),(35,18),(42,14),(49,18),(51,28),(47,36),(42,40),(37,36)],S,6,bias=1)
                for a in(27,54):s.ell(a,33,3,4.4,S,flat=4);s.ell(a,33,1.4,2.2,S,flat=0)
            else:s.limb([(41,49,6),(41,40,6.4)],S);s.blob([(30,33),(31,22),(40,15),(50,18),(55,28),(52,37),(42,41),(34,39)],S,8,bias=1)
            for y in(21,26,31,36):s.stroke([(38,y),(42,y+2),(46,y)],S,1)
    return head
def h_scholar(s,v):
    snake(PALE,EM,False)(s,v)
    if v=='f':
        for q in([(33,21,1.8),(22,18,2),(13,20,1.3)],[(54,17,1.6),(63,14,1.7),(70,16,1.1)]):s.limb(q,INK)
        s.blob([(32,26),(32,17),(36,13),(38,7),(48,6),(52,13),(56,21),(45,23)],INK,4,smooth=False,bias=1);s.stroke([(33,25),(45,22),(56,20)],GO,3);s.ell(48,16,2,2,TEAL,bias=1)
    else:
        for q in([(30,20,1.7),(20,17,1.8),(12,19,1.2)],[(53,18,1.8),(64,15,2),(71,17,1.3)]):s.limb(q,INK)
        s.blob([(29,26),(30,17),(35,13),(37,6),(47,6),(50,13),(55,17),(56,25),(43,28)],INK,5,smooth=False,bias=1);s.stroke([(29,25),(43,27),(56,24)],GO,3)
def stripes(s,marks,m,r=INK):
    for q in marks:s.stroke(q,r,1,2,clip=m)
def h_tiger(s,v,F=TIG):
    if v=='f':
        s.ell(53,18,4.4,4.6,F,bias=-1);s.ell(53,18,2,2.4,INK)
        m=s.blob([(40,49),(32,47),(26,50),(26,43),(20,40),(24,34),(22,27),(28,20),(38,15),(49,16),(56,22),(59,31),(57,40),(51,47)],F,10,smooth=False);s.fur(31,60,length=3,lean=(-.6,.6))
        stripes(s,[[(43,16),(44,22)],[(48,16),(48,23)],[(38,16),(39,21)],[(23,30),(31,31)],[(22,36),(31,36)],[(25,42),(33,41)],[(58,28),(55,30)],[(59,35),(56,35)]],m)
        s.ell(30,19,5,5,F);s.ell(30.5,19.5,2.4,2.6,INK)
        s.blob([(42,43),(52,46),(60,42),(58,48),(49,50),(43,47)],CREAM,3,bias=-1);s.blob([(41,37),(48,34),(56,35),(62,38),(61,43),(53,45),(43,44)],CREAM,5,bias=1)
        s.blob([(53,33),(60,33),(59,37),(56,38)],PINK,2,smooth=False);s.stroke([(45,44),(53,45),(60,42)],LE,0,2);s.px([(47,45),(47,46),(47,47),(57,44),(57,45),(57,46)],BO,4)
        s.stroke([(39,28),(47,31)],INK,1,2);s.stroke([(53,30),(58,27)],INK,1,2);eyes(s,GR,33,(43,53))
    else:
        s.blob([(54,33),(62,35),(62,40),(57,43),(53,41)],CREAM,4);s.ell(29,19,4.8,5,F,bias=-1)
        m=s.blob([(32,47),(25,49),(25,43),(20,38),(23,31),(23,24),(30,17),(41,14),(52,17),(58,26),(58,38),(53,46),(46,51),(38,51)],F,11,smooth=False);s.fur(32,90,length=4,lean=(-.2,.9))
        stripes(s,[[(41,14),(41,24)],[(36,16),(37,23)],[(47,16),(46,23)],[(22,29),(32,32)],[(21,36),(33,38)],[(25,44),(34,44)],[(58,28),(50,31)],[(59,35),(50,37)],[(55,43),(48,43)]],m)
        s.ell(53,19,5,5,F)
def h_vanguard(s,v):
    h_tiger(s,v)
    if v=='f':s.blob([(29,25),(30,17),(37,11),(47,10),(55,15),(57,23),(48,21),(38,23)],AR,6,smooth=False);s.stroke([(29,25),(38,23),(48,21),(57,23)],GO,3)
    else:s.blob([(25,26),(28,16),(37,11),(46,11),(54,16),(57,25),(48,28),(35,28)],AR,7,smooth=False);s.stroke([(25,26),(35,28),(48,28),(57,25)],GO,3)
    s.limb([(43,12,1.6),(39,9,2.4),(32,9,2.4),(26,12,1.8),(22,17,.8)],RD,bias=1)
def weasel(F,look):
    def head(s,v):
        if v=='f':
            s.ell(51,20,3.4,3.6,F,bias=-1)
            s.blob([(38,49),(32,46),(28,40),(27,31),(31,22),(39,17),(48,18),(55,24),(57,32),(54,40),(48,46)],F,9);s.fur(41,60,length=4,lean=(-.6,.7))
            s.ell(32,21,4,4.2,F);s.ell(32.4,21.4,1.9,2.1,PINK)
            s.blob([(41,45),(49,46),(59,41),(56,46),(47,49)],CREAM,2.5,bias=-1);s.blob([(41,35),(49,31),(58,33),(66,37),(65,40),(57,43),(46,43)],F,5,bias=1);s.blob([(42,41),(50,40),(60,40),(56,43),(46,45)],CREAM,2.5,line=False)
            s.blob([(63,35),(67,36),(67,39),(63,39)],INK,2,smooth=False);s.stroke([(46,43),(55,43),(63,41)],LE,0);s.px([(50,44),(56,43),(56,44)],BO,4)
            for q in([(58,39),(65,43)],[(57,40),(62,46)]):s.stroke(q,CREAM,3)
            s.stroke([(38,31),(47,32),(57,31)],INK,1,4);eyes(s,look,32,(43,53))
        else:
            s.blob([(53,31),(62,34),(65,37),(60,41),(52,41)],F,4);s.px([(65,36),(65,37)],INK,0);s.ell(31,21,4,4.2,F,bias=-1)
            s.blob([(33,48),(27,41),(25,32),(29,22),(38,16),(48,17),(55,24),(57,33),(54,42),(48,49),(40,51)],F,10);s.fur(42,90,length=5,lean=(-.2,.95));s.ell(52,21,4.2,4.4,F)
    return head
def hood(s,v,r=MUST):
    if v=='f':s.blob([(29,29),(30,20),(37,14),(47,14),(54,19),(57,27),(47,25),(37,26)],r,6,smooth=False);s.stroke([(29,28),(37,25),(47,24),(57,26)],RD,3,2);s.limb([(29,27,1.6),(22,31,2),(17,28,1)],RD)
    else:s.blob([(25,30),(28,20),(37,14),(47,14),(54,20),(57,29),(47,32),(34,32)],r,7,smooth=False);s.stroke([(25,29),(34,31),(47,31),(57,28)],RD,3,2);s.limb([(40,31,1.8),(37,38,2.2),(41,44,1)],RD)
def h_scout(s,v):weasel(WEA,EM)(s,v);hood(s,v)
def h_yellow(s,v):
    weasel(YEL,EM)(s,v)
    if v=='f':
        s.blob([(29,28),(31,18),(38,12),(47,11),(55,16),(58,25),(52,24),(48,29),(43,25),(35,27)],GO,7,smooth=False);s.stroke([(29,27),(35,26),(43,24),(48,28),(52,23),(58,24)],RD,3);s.ell(48,19,2.6,3,RD,bias=1)
    else:s.blob([(25,27),(28,17),(36,12),(46,11),(54,16),(58,25),(50,31),(41,29),(32,32)],GO,8,smooth=False);s.stroke([(25,27),(32,31),(41,28),(50,30),(58,24)],RD,3)
    for q in([(39,13,1.6),(33,5,1.6),(23,2,1.4),(12,5,.7)],[(48,12,1.6),(52,4,1.6),(61,0,1.4),(71,3,.7)]):s.limb(q,RD,bias=1)
def h_lingji(s,v):
    s.limb([(41+19*np.cos(a),26+19*np.sin(a),1) for a in np.linspace(0,2*np.pi,25)],SAF,bias=2)
    if v=='f':
        human(s,HUM,None);s.blob([(32,30),(32,22),(38,16),(47,16),(54,21),(55,28),(47,26),(38,27)],HUM,8,bias=1,line=False);s.px([(48,24),(48,25)],RD,3)
        for q in([(43,31),(47,31)],[(51,31),(54,31)]):s.stroke(q,PALE,4,2)
        s.blob([(41,38),(47,40),(53,38),(54,43),(51,50),(47,56),(44,50),(40,44)],PALE,4,bias=1,smooth=False);s.stroke([(46,41),(50,41)],SK,1)
        s.blob([(37,18),(40,10),(46,7),(51,11),(52,18),(45,20)],GO,3,bias=1,smooth=False)
    else:
        s.blob([(54,31),(57,34),(56,39),(52,41)],HUM,3);s.ell(41,32,13,12,HUM);s.ell(53,35,2.2,3.8,HUM,bias=-1);s.blob([(33,21),(36,11),(42,7),(48,11),(50,21),(41,23)],GO,3,smooth=False,bias=1)
def h_bear(s,v):
    if v=='f':
        s.ell(53,17,4.4,4.6,BEAR,bias=-1);s.blob([(40,48),(31,46),(25,48),(26,41),(21,37),(26,32),(25,24),(32,17),(43,14),(53,18),(58,27),(58,38),(52,46)],BEAR,10,smooth=False);s.fur(14,90,length=4,lean=(-.6,.7))
        s.ell(30,18,5,5,BEAR);s.ell(30.5,18.5,2.4,2.6,SK,bias=-1)
        s.blob([(44,42),(53,44),(60,42),(58,47),(49,48)],BEAR,3,bias=-1);s.blob([(43,35),(50,31),(58,33),(63,37),(61,42),(53,44),(44,42)],BROWN,5,bias=1);s.blob([(58,32),(63,33),(63,37),(58,37)],INK,2,smooth=False,bias=1)
        s.stroke([(46,43),(53,44),(61,42)],LE,0,2);s.px([(48,44),(48,45),(53,45),(58,43),(58,44)],BO,4);s.stroke([(40,29),(47,32)],BEAR,0,2);s.stroke([(53,30),(58,28)],BEAR,0,2);eyes(s,EM,33,(43,53))
        s.blob([(29,28),(31,18),(38,12),(47,11),(55,16),(58,25),(52,24),(48,29),(43,25),(35,27)],AR,7,smooth=False);s.stroke([(29,27),(35,26),(43,24),(48,28),(52,23),(58,24)],GO,3);s.ell(48,20,2.6,3,RD,bias=1);s.stroke([(38,13),(36,24)],AR,0)
        s.limb([(44,11,1.8),(41,4,2.4),(33,1,2.8),(24,5,2),(19,11,.8)],RD,bias=1);s.limb([(46,12,1.5),(47,6,1.2)],GO)
    else:
        s.blob([(54,31),(62,33),(63,38),(58,42),(53,41)],BROWN,4);s.ell(29,18,4.6,4.8,BEAR,bias=-1)
        s.blob([(31,47),(24,50),(25,42),(19,38),(24,32),(23,24),(30,17),(41,13),(52,17),(58,26),(58,38),(53,46),(47,53),(42,48),(36,54)],BEAR,11,smooth=False);s.fur(15,150,length=5,lean=(-.2,.95));s.ell(53,18,5,5,BEAR)
        s.blob([(25,27),(28,17),(36,12),(46,11),(54,16),(58,25),(50,31),(41,29),(32,32)],AR,8,smooth=False);s.stroke([(25,27),(32,31),(41,28),(50,30),(58,24)],GO,3);s.stroke([(41,12),(41,27)],AR,0)
        s.limb([(42,11,1.8),(39,4,2.4),(31,2,2.8),(22,6,2.4),(17,15,1.6),(15,22,.7)],RD,bias=1)


# ---- costumes ------------------------------------------------------------------------------------
def low_general(s,v):
    boots(s,v,CL,LE,AR)
    if v=='f':mail(s,AR,AR);kilt(s,v,TI);s.limb([(41,59,1.2),(40,66,1.4),(42,73,1)],RD,bias=1)
    else:kilt(s,v,TI)
def back_general(s,v):
    if v=='f':tail(s,v,FUR);cape(s,v,RD)
    else:cape(s,v,RD);tail(s,v,FUR)
@in_part('skirt')
def low_monk(s,v):
    robe(s,v,CRM,SAF)
    if v=='f':
        q=[(36,42),(52,43),(54,54),(56,66),(48,70),(40,68),(30,60),(28,54),(38,50)]
        s.blob(q,RD,8,folds=[([(48,46),(38,56)],1.6,1.4),([(52,50),(46,66)],1.6,1.4)]);m=s.inside(q)
        for l in[((52,42),(30,56)),((56,52),(36,64)),((40,46),(50,70)),((32,52),(42,68))]:s.stroke(l,SAF,2,clip=m)
        for i,p in enumerate([(35,47),(35,50),(37,53),(40,55),(43,54),(45,51)]):s.ell(*p,1.3,1.3,LE,bias=1)
    else:
        q=[(30,42),(51,42),(54,54),(56,66),(46,69),(34,69),(26,64),(27,52)];s.blob(q,RD,10,folds=[([(36,46),(33,66)],2,1.6),([(46,46),(49,66)],2,1.6)]);m=s.inside(q)
        for x in(33,41,49):s.stroke([(x,42),(x+(x-41)*.4,70)],SAF,2,clip=m)
        for y in(50,59):s.stroke([(24,y-1),(41,y+2),(58,y-1)],SAF,2,clip=m)
def low_pig(s,v):
    boots(s,v,CL,LE);s.blob(PL,LE if v=='b' else INK,9)
    if v=='f':
        s.ell(42,54,8.6,8,PINK);s.px([(44,56)],PINK,0);s.blob([(30,43),(37,42),(35,52),(34,60),(28,57)],INK,4,bias=1);s.blob([(49,42),(52,44),(54,55),(51,59),(50,50)],INK,4)
        kl=[(28,59),(40,63),(54,58),(58,67),(50,72),(41,74),(31,73),(24,68)];s.blob(kl,CL,7,folds=[([(36,63),(34,72)],1.6,1.4),([(47,63),(49,71)],1.6,1.4)]);belt(s,RD,GO,60);s.stroke([(33,44),(48,55)],LE,3,2)
    else:s.blob([(29,42),(52,42),(56,56),(41,60),(26,56)],INK,9,bias=1,folds=[([(41,44),(41,58)],1.6,1.4)]);s.stroke([(49,43),(30,57)],LE,3,2);s.blob([(27,56),(41,59),(55,56),(58,67),(49,72),(40,73),(30,72),(24,67)],CL,7);belt(s,RD,None,57);s.limb([(42,63,1.4),(46,66,1.2),(43,68,1),(41,66,.8)],PINK,bias=1)
@in_part('skirt')
def low_dragon(s,v):
    robe(s,v,TEAL,PALE)
    if v=='f':
        s.blob(PL,PALE,8,bias=-1);m=s.inside(PL)
        for y in range(45,58,3):
            for x in range(30+(y%2)*2,53,4):s.stroke([(x,y),(x+1,y+1),(x+3,y)],PALE,1,clip=m)
        belt(s,TEAL);s.limb([(42,59,1.5),(41,68,2),(43,74,1)],PALE,bias=1)
    else:belt(s,PALE,None)
def low_sandy(s,v):
    boots(s,v,CL,LE);s.blob(PL,BLU if v=='f' else BROWN,8);kilt(s,v,BROWN,None);
    if v=='f':
        s.blob([(29,43),(36,42),(41,50),(50,57),(44,60),(33,56)],BROWN,5)
        for p in((33,48),(37,51.5),(42,53),(47,51.5),(50,48)):s.ell(*p,2.3,2.2,BO,bias=1);s.px([(int(p[0])-1,int(p[1])),(int(p[0])+1,int(p[1]))],LE,0)
    else:s.blob([(30,42),(51,42),(54,55),(41,60),(27,55)],BROWN,9,folds=[([(41,44),(41,58)],1.6,1.4)]);belt(s,LE,None)
def low_wolf(s,v):
    boots(s,v,GREY,LE);s.blob(PL,LE,8);m=s.inside(PL)
    s.stroke([(32,44),(50,57)] if v=='f' else [(50,44),(32,57)],BROWN,4,2,clip=m);kilt(s,v,BROWN,None)
    if v=='b':belt(s,LE,None)
def naga(S,robe_=None):
    @in_part('skirt')
    def low(s,v):
        with s.part('tail'):s.limb([(28,75,4.6),(19,76,3.6),(12,71,2.6),(11,64,1.7),(15,60,.8)],S,bias=-1)
        s.limb([(26,75,4.8),(34,79,5),(46,79,5),(55,75,4.8),(52,69,4.4),(40,68,4.4),(30,70,4.4)],S);s.limb([(31,69,4.8),(40,71,5.2),(49,68,5),(45,60,5.6),(41,52,6.6)],S)
        if v=='f':
            for x in range(33,56,3):s.stroke([(x,78),(x,81)],S,4)
        s.blob(PL,LE,8);kilt(s,v,LE,None,b=v=='f')
        if v=='f':s.stroke([(33,45),(49,56)],GO,2,2)
    return low
@in_part('skirt')
def low_taoist(s,v):
    m=robe(s,v,PLUM,INK);belt(s,GREY,GO if v=='f' else None)
    if v=='f':
        for x,y in((35,60),(50,61)):s.blob([(x-1.6,y),(x+1.8,y),(x+1.8,y+10),(x-1.6,y+10)],SAF,2,smooth=False,bias=1);s.stroke([(x,y+2),(x+1,y+4),(x,y+7)],RD,2)
    else:s.ell(42,51,5.6,5.6,PALE);s.blob([(42,45.5),(47.5,50),(46,55),(42,56.5),(44,52),(41,50)],INK,3,line=False);s.px([(44,48)],PALE,4);s.px([(40,53)],INK,1)
@in_part('skirt')
def low_scholar(s,v):
    with s.part('tail'):s.limb([(34,72,4.4),(24,76,3.6),(15,74,2.8),(10,67,1.9),(13,61,.8)],PALE,bias=-1)
    robe(s,v,CRM,INK,PALE);belt(s,INK,TEAL if v=='f' else None)
    if v=='f':s.limb([(48,59,1),(49,66,1.4),(48,71,.8)],TEAL,bias=1)
def low_bear(s,v):
    boots(s,v,BEAR,AR,AR);mail(s,AR,AR);kilt(s,v,PLUM,None)
    if v=='f':
        s.ell(42,49,3.8,3.8,GO);s.ell(42,49,2,2,VI,flat=1);s.blob([(38,58),(46,58),(47,69),(42,74),(38,69)],RD,3);s.stroke([(38,69),(42,73),(47,68)],GO,3)
def low_tiger(s,v):
    boots(s,v,TIG,LE);s.blob(PL,MUST,8);m=s.inside(PL)
    s.stroke([(32,44),(50,57)] if v=='f' else [(50,44),(32,57)],LE,3,3,clip=m);kilt(s,v,RD,None)
    if v=='b':belt(s,LE,None)
def low_vanguard(s,v):
    boots(s,v,TIG,LE,AR);mail(s,AR,AR);kilt(s,v,TIG,INK)
    if v=='f':s.ell(42,50,3.4,3.4,GO)
def low_scout(s,v):
    boots(s,v,WEA,LE);s.blob(PL,LE,8);m=s.inside(PL);s.stroke([(32,44),(50,57)] if v=='f' else [(50,44),(32,57)],MUST,4,3,clip=m);kilt(s,v,MUST,None)
    if v=='b':belt(s,LE,None)
def low_yellow(s,v):
    boots(s,v,YEL,AR,GO);mail(s,GO,GO);kilt(s,v,RD,None)
    if v=='f':s.ell(42,49,3.8,3.8,AR);s.ell(42,49,2,2,EM,flat=1);s.blob([(38,58),(46,58),(47,69),(42,74),(38,69)],MUST,3)
@in_part('skirt')
def low_lingji(s,v):
    robe(s,v,JADE,GO)
    q=[(36,42),(52,43),(54,54),(56,66),(48,70),(40,68),(30,60),(28,54),(38,50)] if v=='f' else [(30,42),(51,42),(54,54),(56,66),(46,69),(34,69),(26,64),(27,52)]
    s.blob(q,SAF,8,folds=[([(48,46),(38,56)],1.6,1.4),([(52,50),(46,66)],1.6,1.4)])
    if v=='f':
        for p in [(35,45),(35,49),(37,53),(41,55),(45,54),(48,51),(50,47)]:s.ell(*p,1.5,1.5,RD,bias=1)
def w_javelin(s,x,a,b,h):
    pole(s,x,a+10,b,LE,1.1);s.blob([(x,a-1),(x+2.4,a+7),(x+1,a+12),(x-1,a+12),(x-2.4,a+7)],BO,2,smooth=False,bias=1);s.limb([(x,a+13,1.7),(x,a+15,1.7)],RD)
def w_trident(s,x,a,b,h):
    pole(s,x,a+10,b,RD,1.4)
    for d in(-6,0,6):s.blob([(x+d,a-(8 if d==0 else 3)),(x+d+1.8,a+2),(x+d+1,a+9),(x+d-1,a+9),(x+d-1.8,a+2)],AR,2,smooth=False,bias=1)
    s.limb([(x-6,a+8,1.4),(x,a+11,2),(x+6,a+8,1.4)],AR);s.limb([(x,a+13,2.2),(x-1,a+18,2.6),(x-2,a+23,1)],MUST)
def w_dragon(s,x,a,b,h):
    pole(s,x,a+10,b,GO,1.5);s.limb([(x,a+12,1.8),(x-4,a+7,2),(x-2,a+1,2),(x+4,a-1,2.2),(x+8,a+2,1.6)],JADE,bias=1);s.limb([(x+2,a-2,1),(x-2,a-6,.7)],GO);s.px([(int(x+5),int(a-1))],EM,2,glow=True)

CAST={
 'monkey_king':dict(side='heroes',behind=back_general,lower=low_general,sleeve=FUR,bracer=AR,hand=SK,shoulder=AR,weapon=w_staff,neck=scarf(RD),head=h_monkey),
 'tripitaka':dict(side='heroes',lower=low_monk,sleeve=CRM,wide=True,hand=HUM,weapon=w_rings,head=h_monk),
 'pigsy':dict(side='heroes',bulk=(1.2,1.0),lower=low_pig,sleeve=PINK,bracer=LE,hand=PINK,weapon=w_rake,neck=scarf(RD),head=h_pig,head_size=(1.06,1.04)),
 'white_dragon_horse':dict(side='heroes',lower=low_dragon,sleeve=TEAL,wide=True,hand=HUM,weapon=w_pearl,shoulder=PALE,neck=scarf(PALE),head=h_dragon),
 'sandy':dict(side='heroes',bulk=(1.12,1.08),lower=low_sandy,sleeve=BLU,bracer=LE,hand=BLU,weapon=w_spade,shoulder=BROWN,trim=None,head=h_sandy),
 'wolf_demon':dict(side='enemies',behind=lambda s,v:brushtail(s,v,GREY),lower=low_wolf,sleeve=GREY,bracer=LE,hand=GREY,weapon=w_sabre,shoulder=LE,trim=None,head=wolf(GREY,EM,True),head_size=(.95,.95)),
 'snake_demon':dict(side='enemies',lower=naga(SNK),sleeve=SNK,bracer=LE,hand=SNK,weapon=w_spear,shoulder=LE,trim=None,head=snake(SNK,EM),head_size=(.92,.92)),
 'grey_wolf_taoist':dict(side='enemies',bulk=(1.04,1.06),behind=lambda s,v:brushtail(s,v,GREY),lower=low_taoist,sleeve=PLUM,wide=True,hand=GREY,weapon=w_sword,neck=scarf(GREY),head=h_taoist),
 'white_snake_scholar':dict(side='enemies',bulk=(1,1.04),lower=low_scholar,sleeve=CRM,wide=True,hand=PALE,weapon=w_brush,neck=scarf(TEAL),head=h_scholar),
 'weasel_scout':dict(side='enemies',bulk=(.94,.96),behind=lambda s,v:brushtail(s,v,WEA),lower=low_scout,sleeve=WEA,bracer=LE,hand=WEA,weapon=w_javelin,neck=scarf(RD),head=h_scout,head_size=(.95,.95)),
 'tiger_soldier':dict(side='enemies',bulk=(1.08,1.0),behind=lambda s,v:tail(s,v,TIG),lower=low_tiger,sleeve=TIG,bracer=LE,hand=TIG,weapon=w_sabre,shoulder=LE,trim=None,head=h_tiger),
 'tiger_vanguard':dict(side='enemies',bulk=(1.2,1.1),behind=lambda s,v:(cape(s,v,RD),tail(s,v,TIG,1.2)),lower=low_vanguard,sleeve=TIG,bracer=AR,hand=TIG,weapon=w_sabre,shoulder=AR,neck=scarf(CREAM),head=h_vanguard,head_size=(1.08,1.06)),
 'yellow_wind_demon':dict(side='enemies',size=(192,176),anchor=(96,150),bulk=(1.7,1.55),behind=lambda s,v:(cape(s,v,MUST),brushtail(s,v,YEL)),lower=low_yellow,sleeve=YEL,bracer=GO,hand=YEL,weapon=w_trident,shoulder=GO,neck=scarf(CREAM),head=h_yellow,head_size=(1.5,1.45)),
 'lingji':dict(side='heroes',lower=low_lingji,sleeve=SAF,wide=True,hand=HUM,weapon=w_dragon,head=h_lingji),
 'black_wind_demon':dict(side='enemies',size=(192,176),anchor=(96,150),bulk=(1.85,1.55),behind=lambda s,v:cape(s,v,RD),lower=low_bear,sleeve=BEAR,bracer=AR,hand=BEAR,weapon=w_glaive,shoulder=AR,neck=scarf(BEAR),head=h_bear,head_size=(1.6,1.5)),
}
VIEWS={'down_left':('f',True),'down_right':('f',False),'up_left':('b',True),'up_right':('b',False)}
def start(name,view,size=None,anchor=None):
    c=CAST[name];w,h=size or c.get('size',(96,96));x,y=anchor or c.get('anchor',(48,80))
    return Fig(w,h,x,y-2,VIEWS[view][1])
def draw(name,view):
    s=start(name,view);figure(s,*VIEWS[view],CAST[name]);return finish(s)
def finish(s):return s.image(outline=(20,13,20),rim=(104,92,128))
