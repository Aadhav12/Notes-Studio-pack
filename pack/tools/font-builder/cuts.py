import re,os
s=open('build.py').read()
a=s.index("# ================= body hand");b=s.index("# ================= tall heading")
head,hand,caps=s[:a],s[a:b],s[b:]
hand=hand.replace('F=Font("Notes Hand",16.5,3.6,4.7)','F=Font("Notes Hand",16.5,3.6,W);F.base=4.7');caps=caps.replace('C=Font("Notes Caps",10.4,4.6,4.9)','C=Font("Notes Caps",10.4,4.6,W);C.base=4.9')
head=head.replace("norm(g,sx,sy,w or s.pw)","norm(g,sx,sy,s.wt(w))").replace("strokes(lines,w or s.pw)","strokes(lines,s.wt(w))").replace("    def ink(s,gn","    def wt(s,w):return s.pw if not w else min(w*s.pw/s.base,s.pw*1.25)\n    def ink(s,gn",1)
# every traced letter becomes its centre line, redrawn with a round pen of one width
i=head.index("    if target:");j=head.index("    b=(cv2.GaussianBlur(b.astype",i)
head=head[:i]+'''    if target:b=mono(b,target*U)
'''+head[j:]
head=head.replace("def norm(g","""def mono(b,w):
    k=np.array([[1,1,1],[1,10,1],[1,1,1]],np.uint8);b=(cv2.GaussianBlur(b.astype(np.float32),(0,0),4)>.5).astype(np.uint8);W0=sw(b) or w
    sk=skeletonize(b>0).astype(np.uint8);n=lambda q:cv2.filter2D(q,-1,k,borderType=cv2.BORDER_CONSTANT)*q
    # drop little side spurs left by uneven ink
    J=((n(sk)>=13)).astype(np.uint8);E=n(sk)==11
    br=sk*(1-cv2.dilate(J,np.ones((3,3),np.uint8)));c,lab,st,_=cv2.connectedComponentsWithStats(br,connectivity=8)
    if J.any():
        for q in range(1,c):
            if st[q,4]<W0*.8 and (E&(lab==q)).any():sk[lab==q]=0
    d=cv2.distanceTransform(1-sk,cv2.DIST_L2,5);line=np.exp(-d**2/(2*2.5**2));return (d<=w/2).astype(np.uint8)
def norm(g""",1)
x=lambda v:v+'''
for c,l,w in X:
    if ord(c) not in T.cmap:T.draw("x%04X"%ord(c),l,ord(c),w=w)
accents(T)
'''
import unicodedata
def accents(T):
    M={0x301:[[(1,0),(8,8)]],0x300:[[(1,8),(8,0)]],0x302:[[(1,0),(7,7),(13,0)]],0x303:[[(1,2),(5,6),(11,2),(16,6)]],0x308:[[(1,3),(1.4,3.2)],[(11,3),(11.4,3.2)]],0x30A:[[(6,9),(1,5),(5,0),(10,4),(6,9)]],0x30C:[[(1,7),(7,0),(13,7)]],0x327:[[(6,8),(5,3),(9,0),(5,-5),(1,-3)]]}
    for m,l in M.items():T.draw('mk%04X'%m,l,None,w=5.6 if m==0x308 else None)
    T.draw('dotlessi',[[(3,25),(3,9),(6,1.5),(10,2)]] if T.n=='Notes Hand' else [[(3,75),(3.5,2)]],0x131)
    if T.n=='Notes Hand':T.draw('eszett',[[(4,-1),(4,26),(9,37),(17,36),(18,29),(11,22),(19,15),(20,5),(12,0)]],0xDF)
    else:T.draw('eszett',[[(4,0),(4,54),(12,75),(23,72),(24,58),(14,44),(26,28),(26,8),(14,1)]],0xDF)
    h=1 if T.n=='Notes Hand' else 2
    T.draw('iquest',[[(18,-1*h),(10,-8*h),(1,-1*h),(8,10*h),(10,18*h)],[(10.4,25*h),(10,25.2*h)]],0xBF);T.draw('iexcl',[[(3,-8*h),(4,16*h)],[(4,24*h),(4.3,24.2*h)]],0xA1)
    T.draw('lowquotes',[[(5,4),(2,-7)],[(13,4),(10,-7)]],0x201E);T.draw('euro',[[(25,33*h),(15,37*h),(7,25*h),(7,11*h),(15,0),(25,4*h)],[(1,22*h),(19,23*h)],[(1,14*h),(18,15*h)]],0x20AC)
    for c in 'äöüÄÖÜáéíóúÁÉÍÓÚñÑàèìòùâêîôûçÇÀÈÊËëïåÅøãõčšžăěřÿý':
        d=unicodedata.normalize('NFD',c)
        if len(d)!=2 or ord(c) in T.cmap:continue
        b=T.cmap.get(0x131 if d[0]=='i' and T.n=='Notes Hand' else ord(d[0]));mk='mk%04X'%ord(d[1])
        if not b or mk not in T.g:continue
        B,adv=T.g[b];K=T.g[mk][0];bx=[p[0] for p in B.coordinates];by=[p[1] for p in B.coordinates];kx=[p[0] for p in K.coordinates];ky=[p[1] for p in K.coordinates]
        dx=(min(bx)+max(bx))/2-(min(kx)+max(kx))/2;dy=(min(by)-max(ky)+60) if d[1]==chr(0x327) else max(by)+(70 if T.n=='Notes Hand' else 45)-min(ky)
        pen=TTGlyphPen({b:B,mk:K});pen.addComponent(b,(1,0,0,1,0,0));pen.addComponent(mk,(1,0,0,1,round(dx),round(dy)));T.g['u%04X'%ord(c)]=(pen.glyph(),adv);T.cmap[ord(c)]='u%04X'%ord(c)

low=[('#',[[(9,36),(5,2)],[(20,37),(16,3)],[(2,26),(25,27)],[(1,12),(24,13)]],None),('_',[[(1,-4),(24,-4)]],None),('|',[[(3,42),(3,-8)]],None),('~',[[(2,14),(8,19),(15,14),(22,19)]],None),('\\',[[(2,41),(18,-4)]],None),
('{',[[(13,42),(8,38),(8,24),(3,19),(8,14),(8,0),(13,-5)]],None),('}',[[(3,42),(8,38),(8,24),(13,19),(8,14),(8,0),(3,-5)]],None),
('$',[[(21,32),(12,35),(4,29),(12,20),(21,12),(13,3),(3,7)],[(12,41),(12,-3)]],None),('@',[[(22,24),(16,26),(11,18),(15,11),(21,15),(22,24)],[(22,24),(23,12),(30,14),(31,27),(20,36),(6,30),(3,14),(12,1),(27,1)]],None),
('^',[[(3,27),(10,38),(17,27)]],None),('`',[[(3,39),(8,32)]],None),('\u2026',[[(3,3),(3.4,3.2)],[(13,3),(13.4,3.2)],[(23,3),(23.4,3.2)]],5.6),('\u2022',[[(4,17),(4.4,17.2)]],9),('\u00b1',[[(2,24),(22,24)],[(12,34),(12,14)],[(2,5),(22,5)]],None),('\u00f7',[[(2,16),(22,16)],[(12,27),(12.3,27.2)],[(12,5),(12.3,5.2)]],None),('\u2265',[[(3,28),(22,19)],[(22,19),(3,10)],[(3,4),(22,4)]],None),('\u2190',[[(34,14),(3,14)],[(11,22),(3,14),(11,6)]],None)]
up=lambda L:[(c,[[(x0*1.05,y*1.95+2) for x0,y in q] for q in l],w) for c,l,w in L]
more=[('=',[[(2,45),(26,46)],[(2,30),(26,31)]],None),('%',[[(9,74),(3,64),(8,52),(15,62),(9,74)],[(33,76),(6,0)],[(30,25),(24,14),(30,2),(37,12),(30,25)]],None),('"',[[(3,76),(2.5,60)],[(12,76),(11.5,60)]],None),('\u201c',[[(5,76),(2.5,60)],[(14,76),(11.5,60)]],None),('\u201d',[[(5,76),(2.5,60)],[(14,76),(11.5,60)]],None),('\u2018',[[(6,76),(3,60)]],None),(';',[[(5,4),(2,-12)],[(5.4,44),(5.8,44.2)]],None),('[',[[(13,80),(3,80)],[(3,80),(3,-6)],[(3,-6),(13,-6)]],None),(']',[[(2,80),(12,80)],[(12,80),(12,-6)],[(12,-6),(2,-6)]],None),('*',[[(10,74),(10,52)],[(2,69),(18,57)],[(18,69),(2,57)]],None),('<',[[(24,56),(3,38)],[(3,38),(24,20)]],None),('>',[[(3,56),(24,38)],[(24,38),(3,20)]],None),('\u00b0',[[(8,76),(2,70),(7,62),(14,68),(10,75),(7,76)]],None),('\u00d7',[[(2,50),(22,26)],[(22,50),(2,26)]],None),('\u2212',[[(2,38),(24,38)]],None),('\u2014',[[(2,34),(46,35)]],None),('\u2192',[[(2,38),(40,38)],[(30,49),(40,38),(30,27)]],None),('\u2190',[[(40,38),(2,38)],[(12,49),(2,38),(12,27)]],None),('\u03b1',[[(27,50),(20,18),(10,3),(3,16),(4,38),(12,50),(20,36),(23,12),(31,3)]],None),('\u2026',[[(3,3),(3.4,3.2)],[(14,3),(14.4,3.2)],[(25,3),(25.4,3.2)]],None),('\u00b1',[[(2,44),(26,44)],[(14,58),(14,30)],[(2,16),(26,16)]],None),('_',[[(1,-6),(28,-6)]],None),('|',[[(3,82),(3,-10)]],None)]
more+=up([q for q in low if q[0] in '#$@~^{}`\\' and q[0]]);dec=list
exec(head)
os.makedirs('cuts',exist_ok=True)
for wn,stem in ((300,62),(400,78),(600,92),(700,116)):
    c=re.sub(r'F\.save\("NotesHand",(.*)',lambda m:x("T=F;X=HX")+f'F.save("cuts/NotesHand-{wn}",{m[1]}',hand);exec(c,dict(globals(),W=stem/16.5,HX=dec(low)))
for wn,stem in ((100,27),(200,35.5),(300,46),(400,58),(500,71),(600,81)):
    c=re.sub(r'C\.save\("NotesCaps",(.*)',lambda m:x("T=C;X=CX")+f'C.save("cuts/NotesCaps-{wn}",{m[1]}',caps);exec(c,dict(globals(),W=stem/10.4,CX=dec(more)))
