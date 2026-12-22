import cv2,numpy as np,pickle,math
from potrace import Bitmap
from skimage.morphology import skeletonize
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
comps,inks=pickle.load(open("seg.pkl","rb"));U=8   # trace at 8x
def get(ref,cut=None):
    p,i=map(int,ref.split("."));lab,B=comps[p];x0,y0,x1,y1,l=B[i];y0-=4;x0-=4;y1+=4;x1+=4
    near=np.isin(lab[y0:y1,x0:x1],l).astype(np.uint8);m=cv2.dilate(near,np.ones((5,5)))*(1-((lab[y0:y1,x0:x1]>0)&(near==0)))
    g=np.where(m>0,inks[p][y0:y1,x0:x1],0).astype(np.float32);g/=np.percentile(g[g>60],85)
    if cut:g=g[:,:int(g.shape[1]*cut)]
    def med():
        v=[b[3] for b in B if abs(b[0]-x0)<420 and abs((b[1]+b[3])/2-(y0+y1)/2)<36 and 18<b[3]-b[1]<62]
        return np.median(v) if v else y1-4
    return g,med()-y0   # ink, baseline row
def sw(b):
    d=cv2.distanceTransform(b,cv2.DIST_L2,5);s=skeletonize(b>0);return 2*np.median(d[s]) if s.any() else 0
def norm(g,sx,sy,target):
    """resize ink to 8x * scale, then even out the pen weight"""
    h,w=g.shape;G=cv2.resize(g,(max(1,round(w*U*sx)),max(1,round(h*U*sy))),interpolation=cv2.INTER_CUBIC)
    G=cv2.GaussianBlur(G,(0,0),U*.55);b=(G>.45).astype(np.uint8);pad=40;b=cv2.copyMakeBorder(b,pad,pad,pad,pad,cv2.BORDER_CONSTANT)
    if target:
        e=round((target*U-sw(b))/2);e=max(-8,min(16,e))
        if abs(e)>=1:
            k=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*abs(e)+1,)*2);b=cv2.dilate(b,k) if e>0 else cv2.erode(b,k)
    b=(cv2.GaussianBlur(b.astype(np.float32),(0,0),3.2)>.5).astype(np.uint8);return b,pad
def strokes(lines,width):
    """pen strokes in px, y up from baseline"""
    pts=np.concatenate([np.array(l,float) for l in lines]);W=int((pts[:,0].max()+20)*U);top=95
    b=np.zeros((int((top+40)*U),W+80),np.uint8);off=10
    for l in lines:
        l=np.array(l,float)
        if len(l)>2:  # smooth through the points
            t=np.linspace(0,len(l)-1,60);from scipy.interpolate import CubicSpline
            l=CubicSpline(range(len(l)),l)(t)
        q=np.round(np.c_[(l[:,0]+off)*U,(top-l[:,1])*U]).astype(np.int32);cv2.polylines(b,[q],False,1,int(width*U))
    return b,top*U,off*U
def curves(b):
    ys,xs=np.where(b);return Bitmap(b==0).trace(turdsize=60,alphamax=1.15,opttolerance=.6),xs.min(),xs.max()
class Font:
    def __init__(s,name,k,sb,width):s.n=name;s.k=k;s.sb=sb;s.pw=width;s.g={".notdef":(TTGlyphPen(None).glyph(),500)};s.cmap={};s.alts={}
    def add(s,gn,b,base,cp=None,sb=None,mono=None):
        path,x0,x1=curves(b);K=s.k/U;sb=s.sb if sb is None else sb;pen=TTGlyphPen(None);c=Cu2QuPen(pen,1.0,reverse_direction=False)
        T=lambda p:((p.x-x0)*K+sb*s.k,(base-p.y)*K)
        for cv in path:
            c.moveTo(T(cv.start_point))
            for sg in cv.segments:
                if sg.is_corner:c.lineTo(T(sg.c));c.lineTo(T(sg.end_point))
                else:c.curveTo(T(sg.c1),T(sg.c2),T(sg.end_point))
            c.closePath()
        s.g[gn]=(pen.glyph(),round((x1-x0)*K+2*sb*s.k))
        if cp:s.cmap[cp]=gn
    def ink(s,gn,ref,cp=None,h=None,sx=1,desc=False,base=None,cut=None,w=None,flip=False,sb=None,lift=0):
        g,med=get(ref,cut)
        if flip:g=g[::-1,::-1]
        ys,xs=np.where(g>.45);H=ys.max()-ys.min()+1;sy=1
        if h:sy=h/H;sx=sx*sy
        b,pad=norm(g,sx,sy,w or s.pw);yb=np.where(b)[0];bot,tp=yb.max(),yb.min()
        if base=="top":bl=tp+h*U
        elif desc:bl=med*U*sy+pad
        else:
            bl=med*U*sy+pad if not h else bot
            bl=bot-max(-2.5*U,min(3.0*U,bot-bl))     # keep a little natural bounce
        s.add(gn,b,bl+lift*U,cp,sb)
    def draw(s,gn,lines,cp=None,w=None,sb=None):b,bl,_=strokes(lines,w or s.pw);s.add(gn,b,bl,cp,sb)
    def letter(s,ch,refs,**k):
        nm=ch if ch.isalpha() else {"0":"zero","1":"one","2":"two","3":"three","4":"four","5":"five","6":"six","7":"seven","8":"eight","9":"nine"}[ch]
        for i,r in enumerate(refs):s.ink(nm+["",".b",".c"][i],r,ord(ch) if i==0 else None,**k)
        if len(refs)==3:s.alts[nm]=1
    def save(s,fn,asc,desc,space):
        s.g["space"]=(TTGlyphPen(None).glyph(),space);s.cmap[32]="space";s.cmap[160]="space"
        o=[".notdef","space"]+[x for x in s.g if x not in(".notdef","space")];fb=FontBuilder(1000,isTTF=True);fb.setupGlyphOrder(o);fb.setupCharacterMap(s.cmap)
        fb.setupGlyf({n:s.g[n][0] for n in o});fb.setupHorizontalMetrics({n:(s.g[n][1],fb.font["glyf"][n].xMin if hasattr(fb.font["glyf"][n],"xMin") else 0) for n in o})
        fb.setupHorizontalHeader(ascent=asc,descent=-desc);fb.setupNameTable({"familyName":s.n,"styleName":"Regular","fullName":s.n,"psName":s.n.replace(" ","")+"-Regular","uniqueFontIdentifier":s.n+" 1.0","version":"Version 1.000"})
        fb.setupOS2(sTypoAscender=asc,sTypoDescender=-desc,usWinAscent=asc+100,usWinDescent=desc+60,sxHeight=round(25*s.k),sCapHeight=round(38*s.k),achVendID="NONE",fsType=0);fb.setupPost()
        A=sorted(s.alts);al=" ".join(A);rest=" ".join(n for n in o[2:] if "." not in n)
        addOpenTypeFeaturesFromString(fb.font,f"languagesystem DFLT dflt;languagesystem latn dflt;@A=[{al}];@B=[{' '.join(a+'.b' for a in A)}];@C=[{' '.join(a+'.c' for a in A)}];@P=[{rest}];feature calt {{ lookup R {{ sub @B @A' by @C; sub @P @A' by @B; }} R; }} calt;")
        fb.save(fn+".ttf");f=fb.font;f.flavor="woff2";f.save(fn+".woff2");print(fn,len(o),"glyphs")
# ================= body hand
F=Font("Notes Hand",16.5,3.6,4.7)
low=dict(a="0.27 1.137 2.309",b="0.29 1.162 2.456",c="0.26 0.563 2.214",d="0.24 0.707 2.404",e="0.576 0.637 1.590",f="0.40 1.528 2.219",h="0.799 0.605 1.538",i="0.137 2.27 2.398",k="0.119 0.640 1.549",l="0.149 0.156 1.142",m="0.577 0.593 1.403",n="0.31 0.139 1.591",o="0.30 0.140 1.592",r="0.131 0.560 1.222",s="0.135 1.183 2.322",t="0.144 2.28 2.121",u="0.37 1.182 2.584",w="2.454 1.588 0.805",x="1.134 0.607 1.134")
for c,r in low.items():F.letter(c,r.split())
for c,r in dict(g="0.150 2.34 1.611",p="0.152 0.617 2.441",y="0.126 0.157 2.457",j="2.526").items():F.letter(c,r.split(),desc=True)
F.draw("v",[[(2,25),(6,13),(11,1.5)],[(11,1.5),(16,13),(21.5,25.5)]],ord("v"))
F.draw("z",[[(2,24),(21,25)],[(21,25),(2,1)],[(2,1),(23,2)]],ord("z"))
F.draw("q",[[(22,21),(15,26),(5,20),(3,8),(9,1),(17,6),(22,20)],[(22,25),(21,5),(21,-17)],[(21,-17),(27,-12)]],ord("q"))
for c,r in dict(A="0.117",B="0.700",C="0.734",D="2.94",E="2.104",F="2.106",H="0.22",I="1.275",N="2.160",O="0.154",P="2.63",R="2.252",S="1.430",T="2.114",U="1.462",X="1.612",Y="1.614").items():F.ink(c,r,ord(c),h=37)
for c,r,sx in(("G","0.540",1.45),("K","0.17",1.4),("L","1.374",1.35),("M","3.8",1.45)):F.ink(c,r,ord(c),h=37,sx=sx)
F.ink("W","2.454",ord("W"),h=36,sx=1.0);F.draw("V",[[(2,37),(8,18),(14,1.5)],[(14,1.5),(20,18),(27,37.5)]],ord("V"))
F.draw("Z",[[(2,36),(26,37)],[(26,37),(2,1)],[(2,1),(28,2)]],ord("Z"))
F.draw("J",[[(6,37),(26,37)],[(17,37),(17,12),(11,1),(2,7)]],ord("J"))
F.draw("Q",[[(17,37),(5,30),(3,12),(13,1),(26,9),(28,26),(17,37)],[(18,11),(31,-3)]],ord("Q"))
for c,r in {"1":"0.592","2":"1.7","3":"1.37","4":"1.45","5":"0.585","6":"2.601","7":"0.621","8":"0.631","9":"0.587"}.items():F.letter(c,[r],h=35)
F.ink("zero","2.505",ord("0"),h=35,sx=.92)
F.ink("period","1.32",ord("."),w=5.6);F.draw("comma",[[(4,4),(2,-7)]],ord(","),w=5.2)
F.draw("colon",[[(3,3),(3.5,3.2)],[(3.4,20),(3.8,20.3)]],ord(":"),w=6);F.draw("semicolon",[[(4,4),(2,-7)],[(4.4,20),(4.8,20.3)]],ord(";"),w=5.6)
F.draw("quotesingle",[[(3,39),(2.5,30)]],ord("'"));F.draw("quoteright",[[(5,39),(2.5,30)]],0x2019);F.cmap[0x2018]="quoteright"
F.draw("quotedbl",[[(3,39),(2.5,30)],[(11,39),(10.5,30)]],ord('"'));F.draw("quotedblright",[[(5,39),(2.5,30)],[(13,39),(10.5,30)]],0x201D);F.cmap[0x201C]="quotedblright"
F.draw("hyphen",[[(2,13),(8,13.6),(15,13.8)]],ord("-"));F.draw("endash",[[(2,13),(12,13.6),(23,13.8)]],0x2013);F.cmap[0x2212]="endash";F.draw("emdash",[[(2,13),(20,13.8),(40,13.4)]],0x2014)
F.ink("plus","1.618",ord("+"),h=23,lift=2);F.draw("equal",[[(2,19),(12,19.6),(23,19.4)],[(2.5,9),(12,9.2),(24,9.8)]],ord("="))
F.draw("multiply",[[(2,22),(18,4)],[(18,22),(2.5,4)]],0xD7);F.draw("slash",[[(2,-4),(18,41)]],ord("/"))
F.ink("parenleft","1.157",ord("("),desc=True);F.ink("parenright","1.171",ord(")"),desc=True)
F.draw("degree",[[(7,38),(2,33),(6,27),(12,31),(10,37),(6,38)]],0xB0,w=3.8)
F.draw("percent",[[(8,36),(3,31),(6,24),(12,28),(11,35),(7,36)],[(28,38),(6,-1)],[(27,13),(22,8),(25,1),(31,5),(30,12),(26,13)]],ord("%"),w=4.2)
F.draw("question",[[(2,30),(10,38),(19,31),(12,20),(10,11)],[(9.6,3),(10,3.2)]],ord("?"),w=5);F.draw("exclam",[[(4,38),(3,12)],[(3,3),(3.3,3.1)]],ord("!"),w=5)
F.draw("ampersand",[[(27,1),(8,24),(9,35),(17,34),(16,25),(4,13),(6,2),(17,2),(26,15)]],ord("&"))
F.ink("arrowright","1.615",0x2192,h=None,lift=0)
F.draw("alpha",[[(25,25),(19,9),(10,2),(3,8),(4,19),(11,25),(18,18),(21,6),(28,2)]],0x3B1)
F.draw("bracketleft",[[(12,42),(3,42)],[(3,42),(3,-5)],[(3,-5),(12,-5)]],ord("["));F.draw("bracketright",[[(2,42),(11,42)],[(11,42),(11,-5)],[(11,-5),(2,-5)]],ord("]"))
F.draw("asterisk",[[(9,38),(9,22)],[(2,34),(16,26)],[(16,34),(2,26)]],ord("*"));F.draw("lessequal",[[(22,28),(3,19)],[(3,19),(22,10)],[(3,4),(22,4)]],0x2264)
F.draw("less",[[(22,28),(3,18)],[(3,18),(22,8)]],ord("<"));F.draw("greater",[[(3,28),(22,18)],[(22,18),(3,8)]],ord(">"))
F.save("NotesHand",950,330,round(16*16.5))
# ================= tall heading capitals
C=Font("Notes Caps",10.4,4.6,4.9)
caps=dict(A="0.6 2.245 3.12",B="0.8",C="0.5 2.246 3.10",D="0.2",E="0.20 2.244 3.9",F="0.201",G="0.540",H="0.0",I="3.5 2.248 3.14",K="0.17",L="1.374",M="3.8 0.537 3.16",N="0.10 0.535 3.7",O="0.4 1.373 2.249",P="0.217",R="0.3 2.243 3.0",S="0.21 3.15 3.17",T="2.247 3.4 1.367",U="0.202",Y="0.1")
for c,r in caps.items():C.letter(c,r.split(),h=76)
C.ink("W","3.8",ord("W"),h=76,flip=True)
D=C.draw;D("V",[[(2,75),(17,1)],[(17,1),(32,76)]],ord("V"));D("X",[[(3,75),(32,1)],[(31,76),(2,1)]],ord("X"));D("Z",[[(3,73),(31,74)],[(31,74),(2,2)],[(2,2),(33,3)]],ord("Z"))
D("J",[[(8,74),(32,75)],[(21,75),(21,22),(13,2),(2,12)]],ord("J"));D("Q",[[(20,75),(6,60),(3,24),(16,2),(31,16),(35,52),(20,75)],[(22,18),(39,-5)]],ord("Q"))
for c,r in {"0":"2.505","1":"0.592","2":"1.7","3":"1.37","4":"1.45","5":"0.585","6":"2.601","7":"0.621","8":"0.631","9":"0.587"}.items():C.letter(c,[r],h=72,sx=.62)
D("hyphen",[[(2,34),(20,35)]],ord("-"));D("endash",[[(2,34),(30,35)]],0x2013);D("period",[[(3,3),(3.4,3.2)]],ord("."),w=7);D("comma",[[(5,4),(2,-12)]],ord(","));D("colon",[[(3,12),(3.4,12.2)],[(3.4,44),(3.8,44.2)]],ord(":"),w=7)
D("quoteright",[[(6,76),(3,60)]],0x2019);C.cmap[ord("'")]="quoteright";D("plus",[[(2,36),(26,37)],[(14,50),(14,22)]],ord("+"));D("question",[[(2,60),(14,75),(26,60),(16,40),(14,20)],[(13.6,3),(14,3.2)]],ord("?"));D("exclam",[[(4,76),(3,22)],[(3,3),(3.4,3.2)]],ord("!"))
D("ampersand",[[(34,2),(9,50),(11,72),(21,70),(20,52),(4,26),(7,4),(20,3),(33,30)]],ord("&"));D("slash",[[(2,-4),(24,78)]],ord("/"));D("parenleft",[[(14,80),(3,42),(13,-6)]],ord("("));D("parenright",[[(3,80),(14,42),(4,-6)]],ord(")"))
for i in range(26):C.cmap.setdefault(97+i,chr(65+i))
C.save("NotesCaps",950,200,round(22*10.4))
