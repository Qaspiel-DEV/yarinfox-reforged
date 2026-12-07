import sys,json,collections
sys.path.insert(0,'D:/AI/work/menucmp')
from spec import *
import numpy as np

def colhex(g,c,base=None):
    out=[]
    for r in range(g.shape[0]):
        if base is not None and tuple(g[r,c])==tuple(base[r,c]): out.append('transparent')
        else: out.append(hexs(g[r,c]))
    return out
def modecol(g,a,b):  # per-row most common colour across columns a..b (inclusive)
    return [hexs(c) for c in mode_col(g,a,b)]
def find_div(g):
    # divider column of a split hover: the column (in the right half) whose mid-rows are the dark border colour
    H,W=g.shape[:2]; mid=H//2
    best=None
    for c in range(W//2,W-6):
        v=tuple(g[mid-3,c]); 
        if v[0]<175 and abs(v[0]-v[2])<40: best=c; break
    return best
def build(tag,H,names):
    S={}
    bb={n:bbox(tag,n,H) for n in names}
    G=lambda n,st: grid(tag,n,st,bb[n])
    wide=['page','safety','tools']
    # caps from mail (simple, 24/32 wide)
    for st in ('hover','down'):
        gm=G('mail',st); W=gm.shape[1]
        bm=grid(tag,'mail','base',bb['mail'])
        S[f'L_{st}']=[colhex(gm,c,bm) for c in range(4)]
        S[f'R_{st}']=[colhex(gm,W-1-c,bm) for c in range(4)]   # R[0] = last column
        # face: mode over the wide buttons' middle columns
        faces=[]
        for n in wide:
            g=G(n,st); W2=g.shape[1]; faces.append(modecol(g,5,W2-6))
        # per row choose the colour agreed by most buttons
        S[f'F_{st}']=[collections.Counter(f[r] for f in faces).most_common(1)[0][0] for r in range(H)]
    # split data
    gh=G('home_main','hover'); d=find_div(gh); W=gh.shape[1]; dr=W-1-d
    S['split']={'W':W,'d':d,'dr':dr}
    for key,(n,st) in {'hover':('home_main','hover'),'maindown':('home_main','down'),'arrowdown':('home_arrow','down')}.items():
        g=G(n,st) if st=='hover' else grid(tag,n,st,bb['home_main'] if n=='home_main' else bb['home_arrow'])
        S['split'][key]={'D':[colhex(g,d-1+k) for k in range(4)],
                         'FL':modecol(g,5,d-3),'FR':modecol(g,d+3,W-6)}
        S['split'][key]['L']=[colhex(g,c) for c in range(4)]
        S['split'][key]['R']=[colhex(g,W-1-c) for c in range(4)]
    return S
if __name__=='__main__':
    sm=build('ieSm',24,['home_main','home_arrow','mail','print_main','print_arrow','page','safety','tools'])
    lg=build('ieLg',32,['home_main','home_arrow','mail','print_main','print_arrow','page','safety','tools'])
    json.dump({'small':sm,'large':lg},open('hl_spec.json','w'),indent=0)
    for nm,S in (('small',sm),('large',lg)):
        print(nm,S['split']['W'],S['split']['d'],S['split']['dr'])
        print(' F_hover',S['F_hover']); print(' F_down ',S['F_down'])
        for k in ('hover','maindown','arrowdown'):
            sp=S['split'][k]; print(' ',k,'D0',sp['D'][0][8:12],'FL',sp['FL'][8:11],'FR',sp['FR'][8:11])
