import json, collections
from PIL import Image
import numpy as np
def load(tag,name,st): return np.array(Image.open(f'ex_{tag}_{name}_{st}.png').convert('RGB')).astype(int)
def bbox(tag,name,H):
    b=load(tag,name,'base'); h=load(tag,name,'hover'); d=np.abs(h-b).sum(2)
    cy=d.shape[0]//2; band=d[cy-10:cy+10,:]; xs=np.nonzero((band>10).any(axis=0))[0]
    x0,x1=int(xs.min()),int(xs.max())
    col=d[:,x0+3]; ys=np.nonzero(col>10)[0]; ys=ys[(ys>cy-22)&(ys<cy+22)]
    return x0,x1,int(ys.min()),int(ys.max())
def grid(tag,name,st,bb):
    im=load(tag,name,st); x0,x1,y0,y1=bb; return im[y0:y1+1,x0:x1+1]
def mode_col(g,a,b):
    # per row most common value over columns a..b
    out=[]
    for r in range(g.shape[0]):
        vals=[tuple(g[r,c]) for c in range(a,b+1)]
        out.append(collections.Counter(vals).most_common(1)[0][0])
    return out
def hexs(c): return '%02X%02X%02X'%tuple(c)
if __name__=='__main__':
    for tag,names,H in (('ieSm',['home_main','home_arrow','mail','print_main','print_arrow','page','safety','tools','help'],24),('ieLg',['home_main','home_arrow','mail','print_main','print_arrow','page','safety','tools'],32)):
        for n in names:
            bb=bbox(tag,n,H); print(tag,n,bb,'w',bb[1]-bb[0]+1,'h',bb[3]-bb[2]+1)
