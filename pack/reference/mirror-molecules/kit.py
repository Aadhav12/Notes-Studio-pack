import math,random,re,numpy as np,cv2,functools,html
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from skimage.morphology import skeletonize
from scipy.spatial import cKDTree
from rdkit import Chem
from rdkit.Chem import rdDepictor
INK="#101516";K="#2E7D8C";T="#D6EAEE";W=1920;H=1080
R=random.Random(11);N=lambda s:R.gauss(0,s)
f=lambda v:f"{v:.1f}"
class Fnt:
    def __init__(s,path,asc,desc):
        s.t=TTFont(path);s.gs=s.t.getGlyphSet();s.cm=s.t.getBestCmap();s.asc,s.desc=asc,desc;s.alts={n[:-2] for n in s.t.getGlyphOrder() if n.endswith(".c")};s.sk={};s.ct={}
    def shape(s,text):
        out=[];p=None
        for ch in text:
            if ord(ch) not in s.cm:raise ValueError(f"no glyph {ch!r} in {text!r}")
            g=s.cm[ord(ch)];b=g
            if g in s.alts and p and p!="space":
                if p.endswith(".b"):g=b+".c"
                elif "." not in p:g=b+".b"
            out.append(g);p=g
        return out
    def adv(s,g):return s.t["hmtx"][g][0]
    def width(s,text,size):return sum(s.adv(g) for g in s.shape(text))*size/1000
    def contours(s,g):
        if g in s.ct:return s.ct[g]
        pen=DecomposingRecordingPen(s.gs);s.gs[g].draw(pen);cs=[];c=[]
        for op,a in pen.value:
            if op=="moveTo":c=[a[0]]
            elif op=="lineTo":c.append(a[0])
            elif op=="qCurveTo":
                pts=list(a);p0=c[-1]
                for i in range(len(pts)-1):
                    q=pts[i];e=pts[i+1] if i==len(pts)-2 else((pts[i][0]+pts[i+1][0])/2,(pts[i][1]+pts[i+1][1])/2)
                    for t in(.25,.5,.75,1):c.append(((1-t)**2*p0[0]+2*t*(1-t)*q[0]+t*t*e[0],(1-t)**2*p0[1]+2*t*(1-t)*q[1]+t*t*e[1]))
                    p0=e
            elif op in("closePath","endPath"):cs.append(np.array(c,float));c=[]
        s.ct[g]=cs;return cs
    def skel(s,g):
        """pen path through a glyph: points in font units, in writing order"""
        if g in s.sk:return s.sk[g]
        cs=s.contours(g)
        if not cs:s.sk[g]=None;return None
        A=np.concatenate(cs);o=A.min(0)-40;sc=.12;wh=((A.max(0)+40-o)*sc).astype(int)+1;m=np.zeros((wh[1],wh[0]),np.uint8)
        cv2.fillPoly(m,[np.round((c-o)*sc).astype(np.int32) for c in cs],1);sk=skeletonize(m>0);todo={(x,y) for y,x in zip(*np.where(sk))}
        nb=lambda p:[(p[0]+i,p[1]+j) for i in(-1,0,1) for j in(-1,0,1) if(i or j) and(p[0]+i,p[1]+j) in todo];order=[];n=0.
        ends=[p for p in todo if len(nb(p))==1]
        def start():
            c=[p for p in ends if p in todo] or list(todo);return min(c,key=lambda p:p[0]*1.0-p[1]*.9)   # top-left first (y up)
        while todo:
            if order:
                L=np.array([o_[0] for o_ in order]);near=[p for p in todo if np.abs(L-np.array(p)).max(1).min()<=1]
                cur=near[0] if near else start();n+=0 if near else 14
            else:cur=start()
            hist=[cur]
            while cur:
                todo.discard(cur);order.append((cur,n));n+=1;c=nb(cur)
                if not c:break
                h=hist[-7:];d=np.array(h[-1])-np.array(h[0]);cur=max(c,key=lambda q:(np.dot(d,np.array(q)-np.array(h[-1]))/(np.hypot(*(np.array(q)-np.array(h[-1])))+1e-6)) if len(h)>1 else 0);hist.append(cur)
        P=np.array([o_[0] for o_ in order])/sc+o;t=np.array([o_[1] for o_ in order]);s.sk[g]=(P,t/max(t.max(),1),max(t.max()/sc,120));return s.sk[g]
HAND=Fnt("../hw/NotesHand.ttf",.95,.33);CAPS=Fnt("../hw/NotesCaps.ttf",.95,.20)
# ---------------- curves
def samp(P,close=False,k=8):
    P=[np.array(p,float) for p in P];n=len(P);out=[]
    if n==2 and not close:return np.array([P[0]+(P[1]-P[0])*t for t in np.linspace(0,1,12)])
    for i in range(n if close else n-1):
        g=(lambda j:P[j%n]) if close else(lambda j:P[min(max(j,0),n-1)]);a,b,c,d=g(i-1),g(i),g(i+1),g(i+2);u=b+(c-a)/6;v=c-(d-b)/6
        for t in np.linspace(0,1,k,endpoint=False):out.append((1-t)**3*b+3*t*(1-t)**2*u+3*t*t*(1-t)*v+t**3*c)
    out.append(P[0] if close else P[-1]);return np.array(out)
def svgpath(P,close=False):
    P=[np.array(p,float) for p in P];n=len(P);s=f"M{f(P[0][0])} {f(P[0][1])}"
    for i in range(n if close else n-1):
        g=(lambda j:P[j%n]) if close else(lambda j:P[min(max(j,0),n-1)]);a,b,c,d=g(i-1),g(i),g(i+1),g(i+2);u=b+(c-a)/6;v=c-(d-b)/6
        s+=f"C{f(u[0])} {f(u[1])} {f(v[0])} {f(v[1])} {f(c[0])} {f(c[1])}"
    return s+("Z" if close else "")
def wob(p,q,j=.6,over=1):
    p,q=np.array(p,float),np.array(q,float);L=np.linalg.norm(q-p) or 1;u=(q-p)/L;n=np.array([-u[1],u[0]]);p=p-u*abs(N(over));q=q+u*abs(N(over));k=max(3,int(L/70)+2);b=N(j)
    return [p+(q-p)*t+n*(b*math.sin(math.pi*t)+N(j*.45)) for t in np.linspace(0,1,k)]
def rich(s):
    """[[accent]] ~sub~ ^sup^ -> runs"""
    out=[];acc=False;mode=""
    for tk in re.split(r"(\[\[|\]\]|~|\^)",s):
        if tk=="[[":acc=True
        elif tk=="]]":acc=False
        elif tk in"~^" and tk:mode="" if mode==tk else tk
        elif tk:out.append((tk,acc,mode))
    return out
class Scene:
    def __init__(s,id,title=None,size=100):
        s.id=id;s.items=[];s.g=None;s.title=title
        if title:s.text(title,96,40,1728,size,font=CAPS,color=K,tag="h2",lh=1.0)
    def text(s,t,x,y,w,size=36,color=INK,font=HAND,align="left",tag="p",lh=1.25,speed=1.):s.items.append(dict(k="text",t=t,x=x,y=y,w=w,size=size,color=color,font=font,align=align,tag=tag,lh=lh,speed=speed))
    def fig(s,alt):s.g=(len(s.items),alt)
    def add(s,**k):s.items.append(dict(g=s.g,**k))
    def st(s,P,w=2.6,c=INK,close=False):s.add(k="stroke",P=P,w=w,c=c,close=close)
    def line(s,p,q,w=2.6,c=INK,j=.6):s.st(wob(p,q,j),w,c)
    def arrow(s,P,w=2.4,c=K,h=15):
        s.st(P,w,c);S=samp(P);d=S[-1]-S[-5];a=math.atan2(d[1],d[0]);e=S[-1];L=lambda q:e-h*np.array([math.cos(a+q),math.sin(a+q)]);s.st([L(.5),e,L(-.5)] if False else [L(.5),e],w,c);s.st([e,L(-.5)],w,c)
    def wash(s,P,c=T):s.add(k="wash",P=P,c=c)
    def blob(s,x,y,rx,ry=None,c=T):
        ry=ry or rx;s.wash([(x+rx*(1+N(.05))*math.cos(a),y+ry*(1+N(.05))*math.sin(a)) for a in np.linspace(0,2*math.pi,9)[:-1]],c)
    def lab(s,t,x,y,size=36,c=INK,a="c",font=HAND):
        runs=rich(t);w=sum(font.width(r[0],size*(.66 if r[2] else 1)) for r in runs);s.add(k="glyph",runs=runs,x=x-{"c":w/2,"l":0,"r":w}[a],y=y,size=size,c=c,font=font);return w   # y = baseline
    def atom(s,t,x,y,size=38,c=INK):s.lab(t,x,y+size*.30,size,c)
    def wedge(s,p,q,w=9,c=INK):
        p,q=np.array(p,float),np.array(q,float);u=(q-p)/np.linalg.norm(q-p);n=np.array([-u[1],u[0]]);s.add(k="poly",P=[p-n*.8,q-n*w+u*N(.8),q+n*w+u*N(.8),p+n*.8],c=c)
    def hash(s,p,q,w=9,c=INK):
        p,q=np.array(p,float),np.array(q,float);L=np.linalg.norm(q-p);u=(q-p)/L;n=np.array([-u[1],u[0]]);k=max(4,int(L/8.5))
        for t in np.linspace(.12,1,k):
            m=p+(q-p)*t;s.st([m-n*w*t,m+n*w*t+u*N(.5)],2.4,c)
    def bond(s,p,q,o=1,tp=0,tq=0,c=INK,c2=K,gap=4.2,w=2.6):
        p,q=np.array(p,float),np.array(q,float);u=(q-p)/np.linalg.norm(q-p);n=np.array([-u[1],u[0]]);p=p+u*tp;q=q-u*tq
        if o==1:s.line(p,q,w,c)
        elif o==2:s.line(p-n*gap,q-n*gap,w,c);s.line(p+n*gap,q+n*gap,w,c2)
        else:s.line(p,q,w,c);s.line(p-n*gap*1.7,q-n*gap*1.7,w,c2);s.line(p+n*gap*1.7,q+n*gap*1.7,w,c2)
    def mol(s,m,x,y,bl=60,mirror=False,size=38,rot=0,star=(),tint=True,show=()):
        """skeletal formula of an RDKit mol with 2D coords, centred on x,y; returns atom positions"""
        m=Chem.Mol(m);Chem.Kekulize(m,clearAromaticFlags=True);cf=m.GetConformer();P=cf.GetPositions()[:,:2]
        Chem.WedgeMolBonds(m,cf)
        b0=np.mean([np.linalg.norm(P[e.GetBeginAtomIdx()]-P[e.GetEndAtomIdx()]) for e in m.GetBonds()]);a=math.radians(rot);P=P@np.array([[math.cos(a),math.sin(a)],[-math.sin(a),math.cos(a)]])*bl/b0*[1,-1]
        if mirror:P=P*[-1,1]
        P=P-(P.min(0)+P.max(0))/2+[x,y];lab={}
        for at in m.GetAtoms():
            if at.GetSymbol()!="C" or at.GetIdx() in show:
                i=at.GetIdx();h=at.GetTotalNumHs();e=at.GetSymbol();left=P[i][0]<np.mean([P[b.GetIdx()][0] for b in at.GetNeighbors()])-2
                lab[i]=(e+("H"+(f"~{h}~" if h>1 else "") if h else ""),"l") if not(h and left) else("H"+(f"~{h}~" if h>1 else "")+e,"r")
        if tint:
            for i in star:s.blob(P[i][0],P[i][1],30)
        ri=m.GetRingInfo().AtomRings()
        for b in m.GetBonds():
            i,j=b.GetBeginAtomIdx(),b.GetEndAtomIdx();p,q=P[i].copy(),P[j].copy();u=(q-p)/np.linalg.norm(q-p);n=np.array([-u[1],u[0]]);t=size*.46
            if i in lab:p+=u*t
            if j in lab:q-=u*t
            d=b.GetBondDir();o=b.GetBondTypeAsDouble()
            if d==Chem.BondDir.BEGINWEDGE:s.wedge(p,q,bl*.12)
            elif d==Chem.BondDir.BEGINDASH:s.hash(p,q,bl*.12)
            elif o==2:
                rg=[r for r in ri if i in r and j in r]
                if rg:
                    c=P[list(rg[0])].mean(0);n=-n if n@(c-p)<0 else n;s.line(p,q);s.line(p+n*10+u*8,q+n*10-u*8,2.6,K)
                else:s.bond(p,q,2)
            elif o==3:s.bond(p,q,3)
            else:s.line(p,q)
        for i,(l,an) in lab.items():
            wO=HAND.width(re.sub(r"~.*?~","",l).replace("H","") or "H",size);s.lab(l,P[i][0]-(wO/2 if an=="l" else -wO/2),P[i][1]+size*.30,size,K,an)
        for i in star:
            an=sorted(math.atan2(*(P[a.GetIdx()]-P[i])[::-1]) for a in m.GetAtomWithIdx(i).GetNeighbors());gp=[((b-a)%(2*math.pi) or 2*math.pi,a) for a,b in zip(an,an[1:]+an[:1])];g_,a_=max(gp);v=(math.cos(a_+g_/2),math.sin(a_+g_/2));s.lab("*",P[i][0]+v[0]*27,P[i][1]+v[1]*27+25,44,K)
        return P
def mol2d(smi):
    rdDepictor.SetPreferCoordGen(True);m=Chem.MolFromSmiles(smi);rdDepictor.Compute2DCoords(m);return m
def cip(smi):return Chem.FindMolChiralCenters(Chem.MolFromSmiles(smi),useLegacyImplementation=False)
def cip2d(center,groups):
    """check a hand drawn centre: groups = [(smiles element, x,y(down), 0|1 wedge|-1 hash)]"""
    m=Chem.RWMol();c=m.AddAtom(Chem.Atom("C"));cf=Chem.Conformer(1+sum(len(g[0]) for g in groups));cf.SetAtomPosition(0,(center[0],-center[1],0));k=1
    for els,x,y,d in groups:
        prev=0
        for n,e in enumerate(els):
            i=m.AddAtom(Chem.Atom(e));m.AddBond(prev,i,Chem.BondType.SINGLE)
            if n==0 and d:m.GetBondBetweenAtoms(0,i).SetBondDir(Chem.BondDir.BEGINWEDGE if d>0 else Chem.BondDir.BEGINDASH)
            cf.SetAtomPosition(i,(center[0]+(x-center[0])*(n+1),-(center[1]+(y-center[1])*(n+1)),0));prev=i
    mm=m.GetMol();mm.AddConformer(cf);Chem.SanitizeMol(mm);Chem.AssignChiralTypesFromBondDirs(mm);return Chem.FindMolChiralCenters(mm,useLegacyImplementation=False)
# ---------------- text layout shared by deck and film
def layout(it):
    fn,size=it["font"],it["size"];words=[]   # split runs into words keeping style
    lines=[];cur=[];cw=0;L=it["lh"]*size;y0=it["y"]
    toks=[]
    for tx,acc,mode in rich(it["t"]):
        for p in re.split(r"( |\n)",tx):
            if p:toks.append((p,acc,mode))
    # glue tokens into words
    word=[];seq=[]
    for p in toks:
        if p[0] in" \n":
            if word:seq.append(word);word=[]
            seq.append(p[0])
        else:word.append(p)
    if word:seq.append(word)
    sp=fn.width(" ",size);ww=lambda w:sum(fn.width(p,size*(.66 if m else 1)) for p,_,m in w);pend=0
    for q in seq:
        if q==" ":pend=sp;continue
        if q=="\n":lines.append((cur,cw));cur=[];cw=0;pend=0;continue
        a=ww(q)
        if cur and cw+pend+a>it["w"]:lines.append((cur,cw));cur=[];cw=0;pend=0
        cur.append((cw+pend,q));cw+=pend+a;pend=0
    lines.append((cur,cw));out=[]
    for n,(ws,w) in enumerate(lines):
        base=y0+n*L+(L-(fn.asc+fn.desc)*size)/2+fn.asc*size;ox=it["x"]+{"left":0,"center":(it["w"]-w)/2,"right":it["w"]-w}[it["align"]]
        for x,q in ws:
            for p,acc,m in q:
                z=size*(.66 if m else 1);out.append((p,ox+x,base+({"~":.16,"^":-.36,"":0}[m])*size,z,K if acc else it["color"]));x+=fn.width(p,z)
    return out,len(lines)
def glyphs(it):
    """every glyph as (font, name, x, baseline, size, colour)"""
    if it["k"]=="text":runs=[(t,x,y,z,c) for t,x,y,z,c in layout(it)[0]]
    else:
        runs=[];x=it["x"]
        for t,acc,m in it["runs"]:
            z=it["size"]*(.66 if m else 1);runs.append((t,x,it["y"]+{"~":.16,"^":-.36,"":0}[m]*it["size"],z,K if acc else it["c"]));x+=it["font"].width(t,z)
    fn=it["font"];out=[]
    for t,x,y,z,c in runs:
        for g in fn.shape(t):out.append((fn,g,x,y,z,c));x+=fn.adv(g)*z/1000
    return out
