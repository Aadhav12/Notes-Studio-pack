import numpy as np,wave,glob
from scipy.signal import butter,sosfilt
from scipy.ndimage import gaussian_filter1d as gf
SR=48000;c=np.concatenate([np.load(f) for f in sorted(glob.glob("vid/n*.npy"))]).astype(float);n=int(len(c)*SR/30);rng=np.random.default_rng(1)
e=np.clip(c/900,0,1)**.5;e=np.interp(np.arange(n)/SR,np.arange(len(c))/30,gf(e,.6))
w=rng.standard_normal(n);hi=sosfilt(butter(2,[1800,6500],"band",fs=SR,output="sos"),w);lo=sosfilt(butter(2,[300,900],"band",fs=SR,output="sos"),rng.standard_normal(n))
m=sosfilt(butter(2,14,"low",fs=SR,output="sos"),rng.standard_normal(n));m=.55+.45*m/np.abs(m).max()*1.6
x=(hi/hi.std()+.5*lo/lo.std())*e*np.clip(m,.1,1.3);x=x/np.abs(x).max()*10**(-17/20)
wave_=wave.open("pen.wav","wb");wave_.setnchannels(1);wave_.setsampwidth(2);wave_.setframerate(SR);wave_.writeframes((x*32767).astype(np.int16).tobytes());wave_.close();print(n/SR,"s rms dB",20*np.log10(x.std()))
