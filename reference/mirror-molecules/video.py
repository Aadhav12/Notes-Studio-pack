import sys,subprocess,os;from film import *;from scenes import SC
FPS=30
def timing(s,b):
    ch=sum(len(i["t"]) for i in s.items if i["k"]=="text");return b["t"],min(5.5,max(2.8,ch/95))
def frames(s,b):
    """yield (frame, newly inked pixels): only pixels written since the last frame are touched"""
    fin=final(b).reshape(-1,3);wA,wC,wT=b["w"];iA,iC,iT=(q for q in b["i"]);wash=np.clip(255*(1-wA[...,None])+wC*wA[...,None],0,255).astype(np.uint8).reshape(-1,3);ink=np.clip(255*(1-iA[...,None])+iC*iA[...,None],0,255).astype(np.uint8).reshape(-1,3)
    wt,it=wT.ravel(),iT.ravel();ev=[]
    for tt,other,alone in((wt,it,wash),(it,wt,ink)):
        ix=np.where(tt<1e8)[0];ix=ix[np.argsort(tt[ix],kind="stable")];ev.append((ix,tt[ix],np.where((other[ix]<=tt[ix])[:,None],fin[ix],alone[ix])))
    cv=np.full((H*W,3),255,np.uint8);ptr=[0,0];wr,hold=timing(s,b);n=int((wr+hold)*FPS)
    for k in range(n):
        t=k/FPS;c=0
        for e,(ix,tt,v) in enumerate(ev):
            j=np.searchsorted(tt,t,"right")
            if j>ptr[e]:cv[ix[ptr[e]:j]]=v[ptr[e]:j];c+=(j-ptr[e]) if e else 0;ptr[e]=j
        yield cv.reshape(H,W,3),c
    last=cv.reshape(H,W,3).copy()
    for k in range(1,11):yield cv2.addWeighted(last,1-k/10,np.full_like(last,255),k/10,0),0
if __name__=="__main__":
    os.makedirs("vid",exist_ok=True);todo=[int(a) for a in sys.argv[1:]] or range(1,len(SC)+1);
    for n in todo:
        s=SC[n-1];b=build(s,16.5);tmp=f"vid/tmp{n:02}.mp4";p=subprocess.Popen(["ffmpeg","-y","-loglevel","error","-f","rawvideo","-pix_fmt","bgr24","-s",f"{W}x{H}","-r",str(FPS),"-i","-","-c:v","libx264","-crf","17","-preset","veryfast","-pix_fmt","yuv420p","-colorspace","bt709","-color_primaries","bt709","-color_trc","bt709","-vf","scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int+bicubic,format=yuv420p",tmp],stdin=subprocess.PIPE);cnt=[]
        for fr,c in frames(s,b):p.stdin.write(fr.tobytes());cnt.append(c)
        p.stdin.close();assert p.wait()==0;os.replace(tmp,f"vid/s{n:02}.mp4");np.save(f"vid/n{n:02}.npy",np.array(cnt));print(n,len(cnt)/FPS,flush=True)
