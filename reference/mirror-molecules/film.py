from kit import *
SS=3
def cover(polys,pad=3):
    A=np.concatenate(polys);x0,y0=np.floor(A.min(0)-pad).astype(int);x1,y1=np.ceil(A.max(0)+pad).astype(int);return x0,y0,max(x1-x0,1),max(y1-y0,1)
def fillmask(polys):
    x0,y0,w,h=cover(polys);m=np.zeros((h*SS,w*SS),np.uint8);cv2.fillPoly(m,[np.round((p-[x0,y0])*SS*16).astype(np.int32) for p in polys],255,cv2.LINE_AA,4);return x0,y0,cv2.resize(m,(w,h),interpolation=cv2.INTER_AREA)
def strokemask(S,w):
    x0,y0,W_,H_=cover([S],int(w)+3);m=np.zeros((H_*4,W_*4),np.uint8);cv2.polylines(m,[np.round((S-[x0,y0])*4*16).astype(np.int32)],False,255,max(1,round(w*4)),cv2.LINE_AA,4);return x0,y0,cv2.resize(m,(W_,H_),interpolation=cv2.INTER_AREA)
hexc=lambda c:np.array([int(c[i:i+2],16) for i in(5,3,1)],np.float32)
def build(sc,wmax=11.5):
    """final ink + wash layers and the moment (s) each pixel is written"""
    wA=np.zeros((H,W),np.float32);wC=np.zeros((H,W,3),np.float32);wT=np.full((H,W),1e9,np.float32);iA=wA.copy();iC=wC.copy();iT=wT.copy();t=.25
    def put(A,C,TT,x0,y0,m,c,tm):
        h,w=m.shape;X0,Y0=max(x0,0),max(y0,0);X1,Y1=min(x0+w,W),min(y0+h,H)
        if X1<=X0 or Y1<=Y0:return
        m=m[Y0-y0:Y1-y0,X0-x0:X1-x0].astype(np.float32)/255;tm=tm[Y0-y0:Y1-y0,X0-x0:X1-x0];a=A[Y0:Y1,X0:X1];cc=C[Y0:Y1,X0:X1];o=m+a*(1-m);k=np.where(o>0,m/np.maximum(o,1e-6),0)[...,None];cc[:]=cc*(1-k)+hexc(c)*k;a[:]=o;q=TT[Y0:Y1,X0:X1];q[:]=np.where(m>.02,np.where(q>1e8,tm,np.where(m>.5,np.maximum(q,tm),q)),q)
    def near(P,tt,x0,y0,m):
        ys,xs=np.where(m>0);tm=np.zeros(m.shape,np.float32)
        if len(xs):tm[ys,xs]=tt[cKDTree(P).query(np.c_[xs+x0+.5,ys+y0+.5])[1]]
        return tm
    prev=None
    for it in sc.items:
        k=it["k"]
        if k in("text","glyph"):
            t+=.16 if k=="text" else .03;lx=None
            for fn,g,x,y,z,c in glyphs(it):
                sk=fn.skel(g);sc_=z/1000;fl=np.array([sc_,-sc_])
                if sk is None:t+=.012;continue
                if lx is not None and x<lx-50:t+=.08
                lx=x;P,tt,L=sk;d=min(.14,max(.018,L*sc_/ (2600 if z<60 else 1900)));x0,y0,m=fillmask([p*fl+[x,y] for p in fn.contours(g)]);put(iA,iC,iT,x0,y0,m,c,near(P*fl+[x,y],t+tt*d,x0,y0,m));t+=d+.006
        elif k=="stroke":
            S=samp(it["P"],it["close"]);L=np.hypot(*np.diff(S,axis=0).T).sum();d=min(.7,max(.03,L/1500));l=np.r_[0,np.cumsum(np.hypot(*np.diff(S,axis=0).T))]/max(L,1e-6);x0,y0,m=strokemask(S,it["w"]);put(iA,iC,iT,x0,y0,m,it["c"],near(S,t+l*d,x0,y0,m));t+=d+(.012 if L<30 else .035)
        elif k=="poly":
            P=np.array(it["P"]);x0,y0,m=fillmask([P]);a=P[[0,-1]].mean(0);b=P[[1,2]].mean(0);l=np.linspace(0,1,10);put(iA,iC,iT,x0,y0,m,it["c"],near(a+(b-a)*l[:,None],t+l*.12,x0,y0,m));t+=.15
        else:
            S=samp(it["P"],True);x0,y0,m=fillmask([S]);h,w=m.shape;d=min(.55,max(.07,(w*h)**.5/900));yy,xx=np.mgrid[0:h,0:w];tm=t+(xx/w*.86+.14*(yy/h))*d;put(wA,wC,wT,x0,y0,m,it["c"],tm.astype(np.float32));t+=d+.03
    k=min(1,wmax/t);wT[wT<1e8]*=k;iT[iT<1e8]*=k;return dict(w=(wA,wC,wT),i=(iA,iC,iT),t=t*k)
def final(b,bg=255.):
    wA,wC,_=b["w"];iA,iC,_=b["i"];x=bg*(1-wA[...,None])+wC*wA[...,None];return np.clip(x*(1-iA[...,None])+iC*iA[...,None],0,255).astype(np.uint8)
if __name__=="__main__":
    import sys;from scenes import SC
    pick=sys.argv[1:]
    for n,s in enumerate(SC):
        if pick and str(n+1) not in pick:continue
        b=build(s,99);cv2.imwrite(f"f{n+1:02}.png",final(b));ch=sum(len(i["t"]) for i in s.items if i["k"]=="text");print(n+1,s.id,"writing %.1fs"%b["t"],ch,"chars")
