from kit import *
SC=[]
def new(id,t=None,size=100):s=Scene(id,t,size);SC.append(s);return s
CARV_S="CC1=CC[C@@H](CC1=O)C(C)=C";assert cip(CARV_S)[0][1]=="S"
carv=mol2d(CARV_S)
def mirrorline(s,x,y0,y1,lab=True):
    y=y0
    while y<y1:s.line((x,y),(x,min(y+20,y1)),2.4,K,.2);y+=36
    if lab:s.lab("mirror",x,y1+40,32,K)
def tet(s,c,g,d=86,size=40,tint=False,fix=None):
    """hand-drawn tetrahedral centre. g=[(label,angle deg,kind,anchor)] kind 0 plain 1 wedge -1 hash"""
    if tint:s.blob(c[0],c[1],34)
    P=[]
    for l,a,kd,an in g:
        a=math.radians(a);u=np.array([math.cos(a),-math.sin(a)]);p=np.array(c)+u*24;e=np.array(c)+u*d;P.append((l,e[0]+u[0]*24,e[1]+u[1]*24,kd))
        if kd==0:s.line(p,e,2.8,K)
        elif kd>0:s.wedge(p,e,9)
        else:s.hash(p,e,9)
    s.atom("C",c[0],c[1],size)
    for (l,x,y,kd),(q,a,_,an) in zip(P,g):
        if an=="c":s.atom(l,x,y,size)
        else:s.lab(l,x+(-size*.28 if an=="l" else size*.28),y+size*.30,size,INK,an)
    return P
# 1 -------------------------------------------------------------
s=new("cover");s.text("MIRROR MOLECULES",96,64,1728,200,font=CAPS,color=K,tag="h1",lh=1.0)
s.text("How can two molecules made of the same atoms, joined in the same order, smell completely different?",100,280,1300,44,lh=1.25)
s.fig("Skeletal formulas of the two mirror-image forms of carvone, either side of a dashed mirror line, labelled spearmint and caraway")
P=s.mol(carv,520,660,86,mirror=True,size=48,star=[4]);mirrorline(s,960,460,880);P=s.mol(carv,1400,660,86,size=48,star=[4])
s.lab("smells of [[spearmint]]",520,950,46);s.lab("smells of [[caraway]]",1400,950,46)
# 2 -------------------------------------------------------------
s=new("hands","SOME MOLECULES HAVE A LEFT AND A RIGHT")
s.fig("A carbon atom bonded to H, F, Cl and Br, drawn next to its mirror image")
L=[("Br",90,0,"c"),("F",205,0,"c"),("H",-22,-1,"c"),("Cl",-65,1,"c")];Rr=[(l,180-a,k,n) for l,a,k,n in L]
tet(s,(320,440),L,120,50);mirrorline(s,560,230,650);tet(s,(800,440),Rr,120,50)
s.text("A molecule is [[chiral]] if it can’t be placed exactly on top of its mirror image.",1080,220,744,40)
s.text("Hands work the same way. Your left hand is the mirror image of your right, but it won’t fit a right-hand glove.",1080,400,744,40)
s.text("The two mirror-image versions are called [[enantiomers]].",1080,640,744,40)
s.fig("Arrow note: turn it any way you like, the four atoms never all line up")
s.arrow([(330,800),(340,760),(330,720),(326,620)]);s.arrow([(780,800),(774,760),(790,720),(796,620)])
s.lab("Turn either one any way you like:",560,850,38,K);s.lab("the four atoms never all line up with the other.",560,900,38,K)
# 3 -------------------------------------------------------------
s=new("four-groups","FOUR DIFFERENT GROUPS MAKE A CARBON CHIRAL",96)
s.text("Look at the groups around one carbon atom. If all four are different, it’s a [[chiral centre]].",96,170,1700,40)
s.fig("Butan-2-ol: the starred carbon is bonded to H, OH, CH3 and C2H5, four different groups")
tet(s,(480,500),[("OH",90,0,"l"),("CH~3~",205,0,"r"),("H",-25,-1,"c"),("C~2~H~5~",-68,1,"l")],120,48,tint=True);s.lab("*",514,492,56,K)
s.lab("butan-2-ol",480,800,46,K);s.lab("four different groups",480,862,40);s.lab("chiral",480,920,54,K)
s.fig("Propan-2-ol: the middle carbon is bonded to H, OH and two CH3 groups, which are tinted")
s.blob(1215,562,70,40);s.blob(1448,634,70,42)
tet(s,(1360,500),[("OH",90,0,"l"),("CH~3~",205,0,"r"),("H",-25,-1,"c"),("CH~3~",-68,1,"l")],120,48)
s.lab("propan-2-ol",1360,800,46,K);s.lab("two groups the same",1360,862,40);s.lab("not chiral",1360,920,54)
# 4 -------------------------------------------------------------
s=new("find","HOW TO FIND A CHIRAL CENTRE")
for i,(a,b) in enumerate([("Skip any carbon with a double or triple bond.","It has fewer than four groups."),("Skip every CH~3~ and CH~2~.","Their hydrogens are identical."),("Check what’s left for four different groups.","Follow each chain to its end, not just to the next atom.")]):
    y=200+i*112;s.text(str(i+1),96,y,60,60,color=K);s.text(a,170,y,900,40);s.text(b,170,y+48,900,34,color=K)
s.fig("2-bromobutane, 2-hydroxypropanoic acid and 3-methylhexane as skeletal formulas, with the chiral centre starred and tinted in each")
for smi,x,n in (("CCC(C)Br",360,"2-bromobutane"),("CC(O)C(=O)O",900,"2-hydroxypropanoic acid"),("CCCC(C)CC",1480,"3-methylhexane")):
    m=mol2d(smi);c=[a for a,_ in Chem.FindMolChiralCenters(m,includeUnassigned=True,useLegacyImplementation=False)];assert len(c)==1
    s.mol(m,x,740,84,size=44,star=c);s.lab(n,x,950,40,K)
s.text("[[A sneaky one]]",1200,206,620,40);s.text("In 3-methylhexane no atom stands out, but the four groups are H, methyl, ethyl and propyl.",1200,262,620,38)
# 5 -------------------------------------------------------------
s=new("r-and-s","R AND S NAME THE TWO HANDS")
for i,a in enumerate(["Rank the four groups by atomic number. \n[[Br 35, Cl 17, F 9, H 1]]","Turn the molecule so the lowest, H, points [[away from you.]]","Trace 1 to 2 to 3. Clockwise is [[R]], anticlockwise is [[S]]."]):
    y=190+i*125;s.text(str(i+1),96,y,60,60,color=K);s.text(a,170,y+6,720,38)
s.text("From the Latin [[rectus]], right, and [[sinister]], left.",96,600,760,38)
s.text("The letters come from this ranking, not from how the molecule turns light. An R form can turn it either way.",96,720,760,38)
def rs(s,cx,cy,mir,name):
    sg=-1 if mir else 1;c=(cx,cy);pos=[("Br",90,"1"),("Cl",90-120*sg,"2"),("F",90+120*sg,"3")]
    g=[];d=130
    A=[90-120*sg*i for i in range(3)];s.arrow([(cx+196*math.cos(math.radians(a)),cy-196*math.sin(math.radians(a))) for a in np.linspace(90-28*sg,90-212*sg,10)],3)
    for l,a,n in pos:
        u=np.array([math.cos(math.radians(a)),-math.sin(math.radians(a))]);s.line(np.array(c)+u*26,np.array(c)+u*d*.74,2.8,K);e=np.array(c)+u*(d*.74+28);s.atom(l,e[0],e[1],48);g.append(([l],cx+u[0],cy+u[1],0))
        o=np.array(c)+u*(d*.74+28)+np.array([46*(1 if u[0]>=-.1 else -1),-30]);s.lab(n,o[0],o[1]+12,38,K)
    a=math.radians(90-60*sg);u=np.array([math.cos(a),-math.sin(a)]);s.hash(np.array(c)+u*26,np.array(c)+u*80,8);e=np.array(c)+u*104;s.atom("H",e[0],e[1],42);g.append((["H"],cx+u[0],cy+u[1],-1));s.atom("C",cx,cy,48)
    r=cip2d(c,g)[0][1];assert r==name,(r,name);s.lab(f"({name})",cx,cy+290,64,K)
s.fig("The two mirror images of CHBrClF with the groups numbered 1 to 3. Tracing 1 to 2 to 3 is clockwise for R and anticlockwise for S")
rs(s,1130,500,False,"R");rs(s,1590,500,True,"S");s.lab("clockwise",1130,850,38);s.lab("anticlockwise",1590,850,38)
s.lab("H points away from you in both drawings",1360,930,36,K)
# 6 -------------------------------------------------------------
s=new("twins","MIRROR TWINS SHARE ALMOST EVERY PROPERTY",98)
s.fig("Hand-ruled table lines, with the specific rotation row tinted")
s.wash([(92,716),(400,708),(800,714),(1140,706),(1146,760),(1140,806),(800,812),(400,808),(94,812),(86,764)])
s.line((96,318),(1136,318),2.8,K)
for y in(418,518,618,708):s.line((96,y),(1136,y),1.6,"#A9C6CC")
cols=[(96,380),(500,300),(830,310)]
for r,row in enumerate([("butan-2-ol","(R) form","(S) form"),("Boiling point","99–100 °C","99–100 °C"),("Density","0.80 g/cm^3^","0.80 g/cm^3^"),("Molar mass","74.12 g/mol","74.12 g/mol"),("Colour","none","none"),("Specific rotation","about –13°","about +13°")]):
    y=[254,342,442,542,638,734][r]
    for (x,w),t in zip(cols,row):s.text(t,x+6,y,w,40,color=K if r==0 or x==96 else INK)
s.text("Same atoms, same bonds and same distances give the same boiling point and density.",1210,250,614,40)
s.text("They also react identically with anything that isn’t chiral itself.",1210,470,614,40)
s.text("Only something [[handed]] can tell them apart: polarised light, another chiral molecule, or your nose.",1210,650,614,40)
s.text("Data: Avantor and Sigma-Aldrich product pages for (R)- and (S)-butan-2-ol.",96,960,1500,28,color="#3F5054")
# 7 -------------------------------------------------------------
s=new("light","POLARISED LIGHT TELLS THEM APART")
s.fig("A polarimeter: a lamp, a polarising filter, a sample tube and an analyser. Light leaves the filter vibrating vertically and leaves the sample turned by an angle alpha")
y=380
s.st([(150+46*math.cos(a),y+46*math.sin(a)) for a in np.linspace(-1.2,5.3,14)],2.8)
for a in np.linspace(0,2*math.pi,9)[:-1]:s.line((150+60*math.cos(a),y+60*math.sin(a)),(150+80*math.cos(a),y+80*math.sin(a)),2.4,K)
s.arrow([(250,y),(310,y-2),(350,y)],2.6)
def rays(x,angs,r=58,c=K):
    for a in angs:
        u=np.array([math.cos(math.radians(a)),-math.sin(math.radians(a))])
        s.arrow([np.array([x,y])-u*r*.05,np.array([x,y])+u*r],2.6,c,12);s.arrow([np.array([x,y])+u*r*.05,np.array([x,y])-u*r],2.6,c,12)
rays(430,[90,45,0,-45])
def disc(x,ang):
    s.st([(x+34*math.cos(a),y+100*math.sin(a)) for a in np.linspace(-1.6,4.9,16)],2.8)
    u=np.array([.34*math.cos(math.radians(ang)),-math.sin(math.radians(ang))]);s.line(np.array([x,y])-u*78,np.array([x,y])+u*78,2.8,K)
disc(570,90);rays(700,[90])
s.wash([(800,y-58),(960,y-62),(1180,y-58),(1200,y),(1180,y+60),(960,y+58),(800,y+60),(782,y)])
s.line((800,y-62),(1180,y-62),2.8);s.line((800,y+62),(1180,y+62),2.8);s.st([(800+24*math.cos(a),y+62*math.sin(a)) for a in np.linspace(-1.6,4.8,14)],2.8);s.st([(1180+24*math.cos(a),y+62*math.sin(a)) for a in np.linspace(-1.57,1.57,9)],2.8)
for x in(1330,):
    k=y-76
    while k<y+76:s.line((x,k),(x,k+12),2,"#8FB4BC",.1);k+=24
rays(1330,[62],64);s.st([(1330+52*math.cos(math.radians(a)),y-52*math.sin(math.radians(a))) for a in np.linspace(88,65,5)],2.4);s.lab("α",1356,y-74,44,K)
disc(1490,62);s.arrow([(1560,y),(1610,y-2),(1660,y)],2.6)
s.st([(1700,y),(1735,y-34),(1780,y-40),(1812,y-26)],2.8);s.st([(1700,y),(1735,y+32),(1780,y+36),(1812,y+24)],2.8);s.blob(1768,y,14,24,K);s.st([(1768+22*math.cos(a),y+32*math.sin(a)) for a in np.linspace(0,6.6,12)],2.6)
for t,x in(("lamp",150),("polariser",570),("sample tube",990),("analyser",1490)):s.lab(t,x,y+160,36,K)
s.text("A chiral sample turns the light through an angle α. Its mirror twin turns it by exactly the same angle the other way.",96,640,820,40)
s.text("[[(+)]] means clockwise and [[(–)]] means anticlockwise, as you look towards the lamp.",96,850,820,40)
s.fig("Specific rotation equals the measured angle alpha divided by path length l times concentration c")
s.lab("[α]  =",1080,762,62);s.lab("α",1330,716,62);s.line((1230,740),(1430,740),3,INK);s.lab("l × c",1330,806,56)
s.text("[α] specific rotation\nα angle measured, in degrees\nl tube length, in dm\nc concentration, in g/cm^3^",1474,652,380,28,lh=1.45,color=K)
# 8 -------------------------------------------------------------
s=new("racemic","MANY REACTIONS MAKE BOTH HANDS EQUALLY")
s.fig("Ethanal drawn as a flat molecule lying in a tinted plane. Cyanide attacks the carbon from above and from below")
s.wash([(130,610),(290,500),(640,496),(800,500),(740,560),(640,622),(400,624)])
c=(430,560)
s.line((c[0]+26,c[1]-5),(c[0]+120,c[1]-5),2.8,K);s.line((c[0]+26,c[1]+5),(c[0]+120,c[1]+5),2.8,K);s.atom("O",c[0]+148,c[1],46)
s.line((c[0]-24,c[1]-10),(c[0]-80,c[1]-32),2.8,K);s.atom("H",c[0]-104,c[1]-40,44);s.line((c[0]-24,c[1]+10),(c[0]-84,c[1]+32),2.8,K);s.lab("CH~3~",c[0]-92,c[1]+60,44,INK,"r")
s.atom("C",c[0],c[1],46)
s.lab("NC^–^",390,352,48);s.arrow([(404,372),(440,420),(446,470),(436,524)],3);s.lab("NC^–^",390,800,48);s.arrow([(404,752),(440,706),(446,650),(436,600)],3)
s.lab("from above",560,352,34,K,"l");s.lab("from below",560,796,34,K,"l")
s.fig("The two products, the R and S forms of 2-hydroxypropanenitrile, each 50 percent")
s.arrow([(830,480),(890,440),(960,420)],2.8);s.arrow([(830,640),(890,680),(960,700)],2.8)
nit=mol2d("C[C@@H](O)C#N");assert cip("C[C@@H](O)C#N")[0][1]=="R"
s.mol(nit,1130,400,72,size=42);s.mol(nit,1130,720,72,size=42,mirror=True)
s.lab("(R)  50%",1130,566,42,K);s.lab("(S)  50%",1130,886,42,K)
s.text("The C=O carbon is flat, so cyanide can reach it from either side. Both sides are equally likely.",1360,220,464,38)
s.text("A 50:50 mix is called a [[racemic mixture]].",1360,500,464,38)
s.text("It doesn’t turn polarised light at all, because the two rotations cancel.",1360,640,464,38)
s.text("HCN adding to ethanal gives 2-hydroxypropanenitrile.",96,950,1000,32,color=K)
# 9 -------------------------------------------------------------
s=new("smell","YOUR NOSE CAN TELL THEM APART")
s.fig("R-carvone, which smells of spearmint, and its mirror image S-carvone, which smells of caraway")
s.mol(carv,380,430,80,mirror=True,size=46,star=[4]);mirrorline(s,700,220,640,False);s.mol(carv,1020,430,80,size=46,star=[4])
s.lab("(R)-(–)-carvone",380,710,42,K);s.lab("(S)-(+)-carvone",1020,710,42,K);s.lab("[α] = –61°",380,768,38);s.lab("[α] = +61°",1020,768,38)
s.fig("Sketch of a spearmint leaf")
s.wash([(230,900),(290,852),(380,840),(470,868),(510,910),(440,950),(340,956),(262,934)])
s.st([(226,904),(290,852),(380,838),(470,866),(514,912)],2.6);s.st([(226,904),(270,938),(340,958),(440,952),(514,912)],2.6);s.st([(190,900),(300,906),(420,904),(508,911)],2.4,K)
for x in(290,345,400,450):s.st([(x,905),(x+22,888),(x+34,866 if x<440 else 876)],2,K);s.st([(x,905),(x+24,922),(x+38,942 if x<440 else 930)],2,K)
s.lab("spearmint",380,1010,40,K)
s.fig("Sketch of caraway seeds")
for x,y,a in((930,880,.3),(1030,900,-.4),(1120,872,.7),(980,940,-.1),(1090,944,.25)):
    def q(u,v):return(x+u*math.cos(a)-v*math.sin(a),y+u*math.sin(a)+v*math.cos(a))
    s.wash([q(-40,6),q(-15,-12),q(15,-12),q(40,4),q(15,11),q(-15,12)])
    s.st([q(-42,8),q(-18,-13),q(16,-13),q(42,4)],2.4);s.st([q(-42,8),q(-14,13),q(18,12),q(42,4)],2.4);s.st([q(-34,5),q(-10,-1),q(12,-2),q(34,3)],1.8,K)
s.lab("caraway",1020,1010,40,K)
s.text("Smell receptors are proteins, and proteins are chiral.",1300,230,524,40)
s.text("Each form of carvone fits them differently, the way a glove fits one hand and not the other.",1300,390,524,40)
s.text("So two liquids with the same boiling point and density smell like two different plants.",1300,640,524,40)
# 10 ------------------------------------------------------------
s=new("meso","TWO CENTRES CAN CANCEL OUT")
s.text("Tartaric acid has two chiral centres, so you’d expect 2 × 2 = 4 versions. There are only [[three]].",96,170,1700,40)
def fis(s,cx,cy,top,bot,d=92):
    y1,y2=cy-58,cy+58;res=[]
    s.line((cx,y1+26),(cx,y2-26),2.8,K);s.line((cx,y1-26),(cx,y1-70),2.8,K);s.line((cx,y2+26),(cx,y2+70),2.8,K)
    s.lab("COOH",cx-15,y1-84,42,INK,"l");s.lab("COOH",cx-15,y2+112,42,INK,"l")
    for y,r in((y1,top),(y2,bot)):
        for sg in(-1,1):
            s.wedge((cx+sg*24,y),(cx+sg*d,y),8);oh=(sg>0)==r;t=("OH" if sg>0 else "HO") if oh else "H";s.lab(t,cx+sg*(d+12),y+13,42,INK,"l" if sg>0 else "r")
        s.atom("C",cx,y,44)
    # verify
    m=Chem.RWMol();[m.AddAtom(Chem.Atom(e)) for e in "CCCCOOOOOOHH"];xy={0:(0,1),1:(0,-1),2:(0,2.5),3:(0,-2.5),4:(1.5*(1 if top else -1),1),10:(-1.5*(1 if top else -1),1),5:(1.5*(1 if bot else -1),-1),11:(-1.5*(1 if bot else -1),-1),6:(-1,3.2),7:(1,3.2),8:(-1,-3.2),9:(1,-3.2)}
    for i,j,o in((0,1,1),(0,2,1),(1,3,1),(0,4,1),(0,10,1),(1,5,1),(1,11,1),(2,6,2),(2,7,1),(3,8,2),(3,9,1)):m.AddBond(i,j,Chem.BondType.DOUBLE if o==2 else Chem.BondType.SINGLE)
    for i,j in((0,4),(0,10),(1,5),(1,11)):m.GetBondBetweenAtoms(i,j).SetBondDir(Chem.BondDir.BEGINWEDGE)
    cf=Chem.Conformer(12);[cf.SetAtomPosition(i,(*p,0)) for i,p in xy.items()];mm=m.GetMol();mm.AddConformer(cf);Chem.SanitizeMol(mm);Chem.AssignChiralTypesFromBondDirs(mm);return "".join(c for _,c in Chem.FindMolChiralCenters(mm,useLegacyImplementation=False))
for cx,t,b,nm,rot,mp,al in((340,True,False,"(R,R)","+12°","170–172 °C","The R,R form of tartaric acid"),(900,False,True,"(S,S)","–12°","172–174 °C","The S,S form of tartaric acid, the mirror image of R,R"),(1500,True,True,"(R,S)  meso","0°","165–166 °C","The meso form of tartaric acid, with a mirror plane between its two halves")):
    s.fig(al)
    if "meso" in nm:
        s.wash([(1330,432),(1500,424),(1680,432),(1690,500),(1680,548),(1500,552),(1330,546),(1318,490)])
    r=fis(s,cx,490,t,b);assert (r in("RS","SR")) if "meso" in nm else r==nm[1]+nm[3],(nm,r)
    if "meso" in nm:
        x=1310
        while x<1480:s.line((x,490),(x+14,490),2.4,K,.2);x+=26
        x=1520
        while x<1700:s.line((x,490),(x+14,490),2.4,K,.2);x+=26
        s.lab("mirror plane",1716,502,30,K,"l") if False else None
    s.lab(nm,cx,770,46,K);s.lab("rotation "+rot,cx,826,36);s.lab("melts at "+mp,cx,872,36)
s.fig("Dashed mirror line between the R,R and S,S forms");mirrorline(s,620,300,700,False)
s.text("The top half of the [[meso]] form mirrors the bottom half, so their rotations cancel. It has chiral centres, but the whole molecule isn’t chiral.",96,920,1728,36)
# 11 ------------------------------------------------------------
s=new("history","PASTEUR SORTED THEM BY HAND IN 1848")
s.fig("Two crystals of sodium ammonium tartrate that are mirror images of each other")
def cry(cx,cy,sg):
    q=lambda x,y:(cx+sg*x,cy+y)
    s.wash([q(-76,-70),q(-72,-74),q(-18,-91),q(34,-107),q(40,-104),q(70,-78),q(100,-50),q(100,0),q(100,58),q(70,84),q(40,107),q(34,107),q(-18,94),q(-72,82),q(-76,78),q(-76,0)])
    O=[q(-80,-76),q(36,-112),q(104,-52),q(104,62),q(40,112),q(-80,84)]
    for a,b in zip(O,O[1:]+O[:1]):s.line(a,b,2.8)
    I=[q(-44,-40),q(34,-62),q(40,66),q(-40,50)]
    for a,b in zip(I,I[1:]+I[:1]):s.line(a,b,2.2,K)
    for a,b in((O[0],I[0]),(O[1],I[1]),(O[4],I[2]),(O[5],I[3])):s.line(a,b,2.2,K)
    s.line(q(104,-10),q(52,-40),2.2);s.line(I[1],q(104,-10),2.2,K)
cry(330,370,1);mirrorline(s,540,230,500,False);cry(750,370,-1)
s.text("One salt of tartaric acid grew as two crystal shapes, each the mirror image of the other. Louis Pasteur picked them apart with [[tweezers]].",1010,220,814,40)
s.text("Dissolved in water, one pile turned light clockwise and the other turned it anticlockwise.",1010,430,814,40)
s.fig("Timeline from 1848 to 2021");s.line((96,650),(1824,650),3,K,1.5)
for x,yr,t in((96,"1848","Pasteur separates two mirror-image forms for the first time."),(540,"1874","Van’t Hoff and Le Bel explain why: carbon’s four bonds point to the corners of a tetrahedron."),(984,"2001","Knowles, Noyori and Sharpless win the Nobel Prize for catalysts that favour one hand."),(1428,"2021","List and MacMillan win it for doing the same job with small organic molecules.")):
    s.fig("Marker for "+yr);s.blob(x+16,650,15,15,K);s.text(yr,x,680,300,60,color=K);s.text(t,x,764,384,34)
# 12 ------------------------------------------------------------
s=new("count","EACH CENTRE CAN DOUBLE THE COUNT")
s.text("With n chiral centres there are at most",96,180,760,40)
s.fig("Two to the power n");s.lab("2^n^ stereoisomers",100,330,84,K,"l")
s.text("“At most”, because a meso form like tartaric acid’s brings the number down.",96,390,760,38)
s.fig("Dots showing 2, 4, 8 and 16 stereoisomers for 1, 2, 3 and 4 chiral centres")
for n in range(1,5):
    cx=1060+(n-1)*200;k=2**n
    for i in range(k):s.blob(cx-24+48*(i%2),676-46*(i//2),15,15,"#7DB9C4")
    s.lab(str(k),cx,676-46*((k-1)//2)-40,48,INK);s.lab(str(n),cx,770,44,K)
s.line((960,712),(1760,712),2.8,K);s.lab("chiral centres",1360,824,36,K)
s.fig("Skeletal formula of the open chain of glucose with its four chiral centres starred")
g=mol2d("OCC(O)C(O)C(O)C(O)C=O");c=[a for a,_ in Chem.FindMolChiralCenters(g,includeUnassigned=True,useLegacyImplementation=False)];assert len(c)==4
s.mol(g,470,690,66,size=38,star=c,rot=90);s.lab("glucose, open chain",470,868,38,K)
s.text("Glucose is one of 2^4^ = 16. Cholesterol has 8 centres, so 2^8^ = 256 are possible, and your body makes just [[one]].",96,930,1728,40)
# 13 ------------------------------------------------------------
s=new("recap","WHAT TO REMEMBER")
for i,(a,b) in enumerate([("Chiral","can’t be placed on top of its mirror image"),("Chiral centre","a carbon with four different groups"),("Enantiomers","mirror twins that turn light opposite ways"),("Racemic","a 50:50 mix with no overall rotation"),("Meso","has chiral centres, but isn’t chiral")]):
    y=190+i*122;s.text(a,96,y,720,46,color=K);s.text(b,96,y+54,740,37)
s.fig("Hand-drawn dividing line");s.line((880,200),(880,900),2,"#A9C6CC",1)
s.text("TRY IT",960,180,700,70,font=CAPS,color=K,tag="h3",lh=1.0);s.text("Which of these is chiral?",960,264,800,40)
s.fig("Skeletal formulas of three molecules: A butan-1-ol, B 2-chlorobutane, C 3-methylpentane")
for smi,x,l,ch in(("CCCCO",1090,"A",0),("CCC(C)Cl",1390,"B",1),("CCC(C)CC",1690,"C",0)):
    m=mol2d(smi);assert len(Chem.FindMolChiralCenters(m,includeUnassigned=True,useLegacyImplementation=False))==ch
    s.mol(m,x,470,62 if l!="A" else 58,size=38);s.lab(l,x,640,50,K)
s.text("Only [[B]], 2-chlorobutane. Its second carbon holds H, CH~3~, C~2~H~5~ and Cl.",960,720,860,38)
s.text("A has no carbon with four different groups. In C, two of the groups are both ethyl.",960,830,860,38)
