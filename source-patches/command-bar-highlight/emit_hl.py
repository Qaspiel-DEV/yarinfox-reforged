import json
S=json.load(open('hl_spec.json'))
def grad(col):
    stops=[];i=0
    while i<len(col):
        j=i
        while j+1<len(col) and col[j+1]==col[i]: j+=1
        c=col[i] if col[i]=='transparent' else '#'+col[i]; stops.append(f'{c} {i}px {j+1}px'); i=j+1
    # first stop written as "#X 0 1px" form fine
    return 'linear-gradient(to bottom,'+','.join(stops)+')'
out=[]
out.append('''/* Command bar button highlights (hover, pressed, menu open), drawn in CSS from the exact pixels of the IE8 shell's buttons (measured 7 Dec 2026).
   One frame is built from 1px-wide columns: the 4 left columns, the 4 right columns, a face column stretched across, and for a button
   with a separate arrow half (Home, Print, Feeds...) the divider columns 15px from the right edge. Nothing is stretched or tiled, so a frame
   is the same at any width (icon only, all text labels, selective text). The frame is a ::before of the button: its opacity is stepped
   (4 steps over 0.25s, both ways) as IE8 does; pressed and open frames appear and go at once. Small icons: 24px frame, large icons: 32px. */
:root {''')
for sz,key in (('s','small'),('l','large')):
    D=S[key]
    for st,nm in (('hover','h'),('down','d')):
        for k in range(4):
            out.append(f'  --hl{sz}-L{nm}{k}: {grad(D[f"L_{st}"][k])};')
            out.append(f'  --hl{sz}-R{nm}{k}: {grad(D[f"R_{st}"][k])};')
        out.append(f'  --hl{sz}-F{nm}: {grad(D[f"F_{st}"])};')
    for st,nm in (('hover','h'),('maindown','m'),('arrowdown','a')):
        for k in range(4):
            out.append(f'  --hl{sz}-D{nm}{k}: {grad(D["split"][st]["D"][k])};')
out.append('}\n')
dr=S['small']['split']['dr']; assert dr==S['large']['split']['dr']==15
def layers(sz,L,R,F,Dn=None):
    ls=[]
    for k in range(4):
        ls.append(f'var(--hl{sz}-L{L}{k}) {k}px 0 / 1px 100% no-repeat')
        ls.append(f'var(--hl{sz}-R{R}{k}) right {k}px top 0 / 1px 100% no-repeat')
    if Dn is None:
        ls.append(f'var(--hl{sz}-F{F}) 4px 0 / calc(100% - 8px) 100% no-repeat')
    else:
        for k in range(4):
            ls.append(f'var(--hl{sz}-D{Dn}{k}) right {dr+1-k}px top 0 / 1px 100% no-repeat')
        fl,fr=F
        ls.append(f'var(--hl{sz}-F{fl}) 4px 0 / calc(100% - {6+dr}px) 100% no-repeat')
        ls.append(f'var(--hl{sz}-F{fr}) right 4px top 0 / {dr-6}px 100% no-repeat')
    return ', '.join(ls)
P='html#main-window#main-window#main-window#main-window[data-rinfox-ie8]'
SPLIT='toolbarbutton.ie8cb[ie8cb-type="split"], #home-button, #print-button, #_a9c2ad37-e940-4892-8dce-cd73c6cbbc0c_-BAP'
ATT='toolbarbutton.ie8cb[ie8cb-type="attached"], #cBPageMenuButton, #cBSafetyMenuButton, #cBToolsMenuButton, #cBHelpMenuButton, #suggestedsites_bruni_com-BAP'
SIMPLE='toolbarbutton.ie8cb[ie8cb-type="simple"], #email-link-button, #tiptab_william_wong-BAP, toolbarbutton.unified-extensions-item-action:not(#_a9c2ad37-e940-4892-8dce-cd73c6cbbc0c_-BAP,#suggestedsites_bruni_com-BAP)'
def sel(lst,suffix='',pre=''):
    return ',\n'.join(f'{P}{pre} #TabsToolbar {s.strip()}{suffix}' for s in lst.split(', ') if s.strip())
# selectors need the commandbar scope; use #TabsToolbar descendants
def S_(lst,suffix='',pre=''):
    items=[x.strip() for x in lst.split(', ')]
    return ',\n'.join(f'{P}{pre} #TabsToolbar {it}{suffix}' for it in items)
ALL=', '.join([SPLIT,ATT,SIMPLE])
NOTDIS=':not([disabled="true"]):not([ie8feeds="none"])'
# 1. frame box, rest state (invisible), art = hover
out.append(S_(ALL,'::before')+' {\n  content: "" !important; display: block !important; position: absolute !important; left: 0 !important; right: auto !important; width: auto !important; top: var(--hl-top, 0px) !important; bottom: auto !important; height: 24px !important;\n  inset-inline: 0 !important; z-index: -1 !important; margin: 0 !important; padding: 0 !important; border: 0 !important; border-radius: 0 !important; box-shadow: none !important; transform: none !important;\n  pointer-events: none !important; box-sizing: border-box !important; background-color: transparent !important; background-repeat: no-repeat !important;\n  opacity: 0 !important; transition: opacity 0.25s steps(4, end) -0.014s !important;\n}')
out.append(S_(ALL,'',' ')+'' if False else '')
out.append(P+' :is(#home-button, #print-button, #email-link-button, #_a9c2ad37-e940-4892-8dce-cd73c6cbbc0c_-BAP, #suggestedsites_bruni_com-BAP, #tiptab_william_wong-BAP, #cBPageMenuButton, #cBSafetyMenuButton, #cBToolsMenuButton, #cBHelpMenuButton) { position: relative !important; isolation: isolate !important; }')
for typ,lst,split in (('split',SPLIT,True),('att',ATT,False),('simple',SIMPLE,False)):
    for large in (False,True):
        sz='l' if large else 's'; pre=':is([commandbarlarge])' if large else ':not([commandbarlarge])'
        H=32 if large else 24
        hov_bg = layers(sz,'h','h',('h','h'),'h') if split else layers(sz,'h','h','h')
        out.append(S_(lst,'::before',pre)+f' {{ height: {H}px !important; background: {hov_bg} !important; }}')
        if split:
            out.append(S_(lst,f'{NOTDIS}:active::before',pre)+f' {{ background: {layers(sz,"d","d",("d","d"),"m")} !important; }}')
            out.append(S_(lst,f'{NOTDIS}:is([open="true"], [ie8-arrowpress])::before',pre)+f' {{ background: {layers(sz,"h","d",("h","d"),"a")} !important; }}')
        else:
            out.append(S_(lst,f'{NOTDIS}:is(:active, [open="true"])::before',pre)+f' {{ background: {layers(sz,"d","d","d")} !important; }}')
# vertical offset of the frame inside the button box: Home, Feeds, Read Mail and Print boxes sit 1px lower than the menu buttons'
out.append(P+':not([commandbarlarge]) :is(#commandBar, #TabsToolbar > .toolbar-items):not([commandbaritem="text"]) :is(#home-button, #print-button, #email-link-button, #_a9c2ad37-e940-4892-8dce-cd73c6cbbc0c_-BAP, #cBHelpMenuButton) { --hl-top: -1px; }')
# the buttons never show the system's own frame (it would paint over the fade at the first moment of fading out)
out.append(S_(ALL,'')+' { appearance: none !important; -moz-default-appearance: none !important; background: none !important; border-color: transparent !important; box-shadow: none !important; outline: 0 !important; --nocturne-toolbar-item-background: transparent !important; --nocturne-toolbar-item-hover-background: transparent !important; --nocturne-toolbar-item-active-background: transparent !important; --nocturne-toolbar-item-pressed-background: transparent !important; --nocturne-toolbar-item-hover-overlay: transparent !important; --toolbarbutton-hover-background: transparent !important; --toolbarbutton-active-background: transparent !important; }')
# "Show all text labels": widths and offsets as in IE8 (icon + 4px + text; Read Mail = text + 33, split buttons = text + 54; large icons add 8)
TXT=P+' :is(#commandBar, #TabsToolbar > .toolbar-items)[commandbaritem="text"] '
out.append(TXT+'#email-link-button { padding-inline: 4px 9px !important; }')
out.append(TXT+':is(#home-button, #print-button, #_a9c2ad37-e940-4892-8dce-cd73c6cbbc0c_-BAP) { padding-inline: 8px 1px !important; }')
out.append(TXT+':is(#home-button, #print-button, #_a9c2ad37-e940-4892-8dce-cd73c6cbbc0c_-BAP)::after { margin-left: 13px !important; }')
out.append(P+':not([commandbarlarge]) :is(#commandBar, #TabsToolbar > .toolbar-items)[commandbaritem="text"] :is(#home-button, #print-button, #email-link-button, #_a9c2ad37-e940-4892-8dce-cd73c6cbbc0c_-BAP) > .toolbarbutton-text { position: relative !important; top: -1px !important; }')
# large icons: IE8's buttons are 32px high with the content centred in them; ours are 28px boxes, so the content is lowered 2px to sit where it does in IE8
LG=P+'[commandbarlarge] #TabsToolbar :is(#home-button, #print-button, #email-link-button, #_a9c2ad37-e940-4892-8dce-cd73c6cbbc0c_-BAP, #cBPageMenuButton, #cBSafetyMenuButton, #cBToolsMenuButton, #cBHelpMenuButton)'
out.append(LG+' > :is(.toolbarbutton-icon, .toolbarbutton-badge-stack, .toolbarbutton-text), '+LG+'::after { position: relative !important; top: 2px !important; }')
out.append(P+'[commandbarlarge] :is(#commandBar, #TabsToolbar > .toolbar-items)[commandbaritem="text"] :is(#home-button, #print-button, #email-link-button, #_a9c2ad37-e940-4892-8dce-cd73c6cbbc0c_-BAP) > .toolbarbutton-text { top: 1px !important; }')
# "No text labels": the menu buttons are an icon and an arrow, 33px wide (41px with large icons), as in IE8
ICO=P+' :is(#commandBar, #TabsToolbar > .toolbar-items)[commandbaritem="icons"] :is(#cBPageMenuButton, #cBSafetyMenuButton, #cBToolsMenuButton)'
out.append(ICO+' { width: 33px !important; min-width: 33px !important; max-width: 33px !important; padding-inline: 4px 0 !important; }')
out.append(ICO+'::after { margin-left: 2px !important; }')
out.append(P+':not([commandbarlarge]) :is(#commandBar, #TabsToolbar > .toolbar-items)[commandbaritem="icons"] :is(#cBPageMenuButton, #cBSafetyMenuButton, #cBToolsMenuButton)::after { position: relative !important; top: -1px !important; }')
out.append(P+' :is(#commandBar, #TabsToolbar > .toolbar-items)[commandbaritem="icons"] #cBSafetyMenuButton { padding-inline: 5px 0 !important; }')
out.append(P+' :is(#commandBar, #TabsToolbar > .toolbar-items)[commandbaritem="icons"] #cBSafetyMenuButton::after { margin-left: 1px !important; }')
out.append(P+'[commandbarlarge] :is(#commandBar, #TabsToolbar > .toolbar-items)[commandbaritem="icons"] :is(#cBPageMenuButton, #cBSafetyMenuButton, #cBToolsMenuButton) { width: 41px !important; min-width: 41px !important; max-width: 41px !important; }')
out.append(P+':not([commandbarlarge]) :is(#commandBar, #TabsToolbar > .toolbar-items)[commandbaritem="icons"] :is(#cBPageMenuButton, #cBSafetyMenuButton, #cBToolsMenuButton, #cBHelpMenuButton) { --hl-top: -1px; }')
# the added commands sit 1px off the original buttons' row (1px low with small icons, 1px high with large ones); IE8 has them all on one row
out.append(P+':not([commandbarlarge]) #TabsToolbar toolbarbutton.ie8cb { top: -1px !important; }')
out.append(P+'[commandbarlarge] #TabsToolbar toolbarbutton.ie8cb { top: 1px !important; }')
# with no text labels the arrow of a menu button stays put when the button is pressed (it moves with the label otherwise)
out.append(P+' :is(#commandBar, #TabsToolbar > .toolbar-items)[commandbaritem="icons"][commandbaritem="icons"][commandbaritem="icons"] :is(#cBPageMenuButton, #cBSafetyMenuButton, #cBToolsMenuButton, #cBHelpMenuButton):is(:active, [open="true"])::after { transform: none !important; }')
# the menus open just under the frame: IE8 leaves one row between a button's frame and its menu. The buttons' boxes are 2px (small icons) or 4px (large icons) shorter than their frames or sit 1px high, so the menus are moved down to match
GA='#ie8home-popup, #ie8print-popup, #ie8feeds-popup, #cBHelpMenuPopUp'
GB='#cBPageMenuPopUp, #cBSafetyMenuPopUp, #cBToolsMenuPopUp'
CONT=':is(#commandBar, #TabsToolbar > .toolbar-items)'
TXTH=f':has({CONT}[commandbaritem="text"])'; ICOH=f':has({CONT}[commandbaritem="icons"])'
def pop(group,sel,px):
    return (','+chr(10)).join(f'{P}{sel} {x.strip()}' for x in group.split(','))+f' {{ margin-top: {px}px !important; }}'
for grp,(d,t_,i_) in ((GA,(2,1,2)),(GB,(1,1,2))):
    out.append(pop(grp,':not([commandbarlarge]):not('+TXTH[0:]+'):not('+ICOH+')',d))
    out.append(pop(grp,':not([commandbarlarge])'+TXTH,t_))
    out.append(pop(grp,':not([commandbarlarge])'+ICOH,i_))
    out.append(pop(grp,'[commandbarlarge]',5))
out.append(P+' menupopup[id^="ie8cb-popup-"][id^="ie8cb-popup-"][id^="ie8cb-popup-"] { margin-top: 4px !important; }')
out.append(P+' #ie8cb-popup-zoom#ie8cb-popup-zoom#ie8cb-popup-zoom { margin-top: 5px !important; }')
# the Print menu opens 3-4px higher than the others with small icons (its position is corrected after it is filled), so it gets that much more room
out.append(P+':not([commandbarlarge]) #ie8print-popup#ie8print-popup#ie8print-popup#ie8print-popup { margin-top: 5px !important; }')
# all text labels: Page, Safety and Tools keep the layout they have in the other modes (the arrow lost its 4px of space, so it sat off-centre in a frame 4px too narrow)
out.append(TXT+':is(#cBPageMenuButton, #cBSafetyMenuButton, #cBToolsMenuButton)::after { margin-left: 5px !important; margin-top: 0 !important; }')
out.append(TXT+':is(#cBPageMenuButton, #cBSafetyMenuButton, #cBToolsMenuButton) { padding-right: 6px !important; }')
# states
out.append(S_(ALL,f'{NOTDIS}:hover::before')+' { opacity: 1 !important; transition: opacity 0.25s steps(4, end) -0.015s !important; }')
out.append(S_(ALL,f'{NOTDIS}:is(:active, [open="true"], [ie8-arrowpress])::before')+' { opacity: 1 !important; transition: none !important; }')
out.append(S_(ALL,f'[disabled="true"]::before')+' { opacity: 0 !important; transition: none !important; }')
# pressed content: the icon, label (and the arrow of a one-piece menu button) move 1px right and down in a pressed button; in a split button only the icon half does
CONTENT=' > :is(.toolbarbutton-icon, .toolbarbutton-badge-stack, .toolbarbutton-text)'
out.append(S_(ATT+', '+SIMPLE,f'{NOTDIS}:is(:active, [open="true"])'+CONTENT)+' { transform: translate(1px, 1px) !important; }')
out.append(S_(ATT,f'{NOTDIS}:is(:active, [open="true"])::after')+' { transform: translate(1px, 1px) !important; }')
out.append(S_(SPLIT,f'{NOTDIS}:active:not([open="true"]):not([ie8-arrowpress])'+CONTENT)+' { transform: translate(1px, 1px) !important; }')
out.append(S_(SPLIT,f'{NOTDIS}:is([open="true"], [ie8-arrowpress])'+CONTENT)+' { transform: none !important; }')
open('_ie8hl.css','w',encoding='utf-8').write('\n'.join(x for x in out if x))
print(len('\n'.join(out)))
