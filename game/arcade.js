// Neon Escape arcade cabinet. The runner keeps its own state and input.
(() => {
    'use strict';
    const button = document.getElementById('bossPlay');
    const menu = document.getElementById('menuOverlay');
    menu.style.justifyContent = 'safe center';
    const cast = [
        ['TAYLOR','#fff2c6','#ff307d','GOLD PLATING'],
        ['PEGGY','#ff86d1','#ffeabd','WIRE MANE'],
        ['CLOVER','#fa7387','#fa2544','LASER SIGHT'],
        ['BLUEBELL','#ffcb34','#52ffff','SIGNAL LOCK'],
        ['ACORN','#ff916c','#ffb426','SOLAR CORE'],
        ['TWINKLE','#bc82ff','#69edff','PRISM OPTICS']
    ];
    const screen = document.createElement('canvas');
    screen.tabIndex = 0;
    screen.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:9999;image-rendering:pixelated;touch-action:none;background:#080719;cursor:pointer;outline:none';
    document.body.append(screen);
    const c = screen.getContext('2d');
    const ink='#090920', gold='#ffda55', cyan='#64fff3', pink='#ff466e', white='#fff7df';
    let w,h,mode='intro',hero=0,time=0,last=0,hp,boss,round,elapsed,pose,paused,result,raf;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    function resize(){
        const ratio=innerWidth/innerHeight;
        w=screen.width=Math.round(Math.max(268,224*ratio));
        h=screen.height=Math.round(w/ratio);
    }
    resize();
    window.addEventListener('resize',resize);
    function rect(x,y,a,b,color){
        c.fillStyle=color;
        c.fillRect(Math.round(x),Math.round(y),Math.round(a),Math.round(b));
    }
    function label(str,x,y,size,color=white){
        c.font='900 '+size+'px monospace';
        c.textAlign='center';
        c.fillStyle=ink;
        c.fillText(str,x,y+2);
        c.fillStyle=color;
        c.fillText(str,x,y);
    }
    function backdrop(){
        for(let i=0;i<18;i++) rect(0,i*h/18,w,h/18+1,'hsl('+(242+i*4)+' 60% '+(10+i*1.7)+'%)');
        for(let i=0;i<60;i++) rect((i*79)%w,(i*i*17)%Math.floor(h*.66),1,1,white);
        for(let i=-28;i<29;i+=2){
            const r=Math.sqrt(841-i*i);
            rect(w/2-r,h*.47+i,2*r,i>3?1:2,i<0?gold:pink);
        }
        for(let i=0;i<w;i+=14){
            const y=h*.67-((i*13)%41);
            rect(i,y,13,h-y,ink);
            for(let j=4;j<24;j+=6) rect(i+3,y+j,5,2,'#593077');
        }
        rect(0,h*.68,w,h*.32,'#170e39');
        for(let i=0;i<8;i++)rect(0,h*.68+i*i*h*.006,w,1,i?'#63319b':cyan);
    }
    // Low-resolution sprite tiles. A and B use each fighter's palette.
    const pony=[
        '          #   #  ',
        '       ###A###A# ',
        '     ##BBBBBAAA# ',
        '    #BBB#AAAAAA# ',
        '   #BB##AA##CC## ',
        '    ##BAAA####AA#',
        '   #BB#AAA#AAAAA#',
        '    ##AAAAA##### ',
        ' ##  #AA##A#     ',
        '#BB##AAA##A#     ',
        'B##AAA#CC#A#     ',
        'B #AAA####A#     ',
        'B #AA#AAA#A#     ',
        '  #A# ###AA#     ',
        '  #A#   #AA#     ',
        '  #BB#  #BB#     ',
        '  ####  ####     '
    ];
    const suit=[
        '     #######   ',
        '    #DDDDDDD#  ',
        '   #DDFFFFFD#  ',
        '   #DF#FFF#F#  ',
        '   #CCCC#CCCC  ',
        '   #F##FFF##F  ',
        '    #FF###FF#  ',
        '  ###FFFFFF### ',
        ' #DDD#WWW#DDDD#',
        '#DADDWBRBWDDAD#',
        '#DDDADWRWDADDD#',
        '#DDDDAWRWADDDD#',
        '#FF#DDWRWDD#FF#',
        ' ##DDDDWDDDD## ',
        '   #DDD#DDD#   ',
        '   #DDD#DDD#   ',
        '  ######DDDD#  ',
        '  ##### #####  '
    ];
    function sprite(x,y,s,id){
        const man=id===-1;
        const palette={'#':ink,A:man?'#6578aa':cast[id][1],B:man?pink:cast[id][2],C:cyan,D:'#394570',W:white,R:pink,F:'#ffb686'};
        c.save();
        c.translate(Math.round(x-8*s),Math.round(y));
        c.scale(s,s);
        const tiles=man?suit:pony;
        tiles.forEach((row,j)=>[...row].forEach((key,i)=>{
            if(key!==' ')rect(i,j-tiles.length,1,1,palette[key]);
        }));
        if(!man){
            if(id===0)rect(5,-6,4,1,gold);
            if(id===1||id>=4)for(let i=0;i<5;i++)rect(3+i,-16-(i%3),1,4,id===5?[cyan,pink,gold,white,pink][i]:palette.B);
            if(id===2)rect(11,-13,4,2,'#ff1845');
            if(id===3){rect(5,-19,1,6,white);rect(4,-20,3,2,cyan);}
            if(id===4)rect(7,-7,2,2,gold);
            if(id===5)rect(11,-14,3,3,white);
        }
        c.restore();
    }
    function intro(){
        const cols=w>=380?6:3,rows=6/cols;
        const cell=Math.min(84,Math.floor((w-10)/cols));
        const scale=Math.min(4,Math.floor((h-108)/rows/21),Math.floor((cell-6)/18));
        const focus=reduced?hero:Math.floor(time/950)%6;
        const top=h*.50-rows*(scale*20+16)/2+6;
        label('M Y B O R G   P O N I E S',w/2,top-33,10,cyan);
        label('NEON ESCAPE',w/2,top-9,25,gold);
        cast.forEach(([name,color],i)=>{
            const x=Math.floor(w/2+(i%cols-(cols-1)/2)*cell);
            const y=top+Math.floor(i/cols)*(scale*20+16);
            const active=i===focus;
            rect(x-cell/2+2,y,cell-4,scale*20+13,active?gold:color);
            rect(x-cell/2+4,y+2,cell-8,scale*20+9,active?'#642355':'#21133f');
            for(let k=0;k<scale*20;k+=4)rect(x-cell/2+4,y+2+k,cell-8,1,'#ffffff13');
            sprite(x,y+20*scale,scale,i);
            label(name,x,y+20*scale+9,9,active?gold:white);
        });
        const footer=top+rows*(scale*20+16);
        label(cast[focus][0]+' / '+cast[focus][3],w/2,footer+13,10,cyan);
        label('▶  TAP OR PRESS ENTER',w/2,footer+32,12,gold);
    }
    const pattern=['jump','slide','slide','jump','slide','jump','jump','slide'];
    function start(){
        mode='fight';
        hp=3; boss=5; round=0; elapsed=-1250;
        pose=null; result=null; paused=false;
        screen.setAttribute('aria-label','Mr. Ledger. Jump briefcases with up or space. Slide contracts with down. P pauses. Escape exits.');
    }
    function update(dt){
        if(paused||mode!=='fight')return;
        elapsed+=dt;
        const action=pattern[round%pattern.length];
        const travel=1550-Math.min(round,6)*85;
        const t=elapsed/travel;
        if(t>=1&&!result){
            result=pose===action?'RETURN!':'OUCH!';
            if(result==='RETURN!')boss--;
            else hp--;
        }
        if(elapsed>travel+650){
            if(!boss||!hp)mode='end';
            else {round++; elapsed=0; result=null; pose=null;}
        }
    }
    function fight(){
        const floor=Math.floor(h*.68),a=Math.round(w*.17),b=w-a;
        const scale=Math.min(5,Math.floor(w/75),Math.floor((floor-50)/21));
        const action=pattern[round%pattern.length];
        const travel=1550-Math.min(round,6)*85;
        const t=elapsed/travel;
        const ready=t>=.5&&t<1;
        const hit=result==='RETURN!';
        label(cast[hero][0],a,17,11,cyan);
        label('MR. LEDGER',b,17,11,pink);
        for(let i=0;i<5;i++){
            if(i<3)rect(a-27+18*i,23,16,5,i<hp?cyan:'#493662');
            rect(b-40+i*16,23,14,5,i<boss?pink:'#493662');
        }
        label('EXIT',24,43,9);
        label(paused?'RESUME':'PAUSE',w-27,43,9);
        const motion=Math.max(0,Math.min(1,(elapsed-travel)/450));
        const casting=pose&&(!result||motion<.65);
        const jump=casting&&pose==='jump'?scale*8:0;
        c.save();
        c.translate(a,floor-jump);
        if(casting&&pose==='slide')c.scale(1.2,.48);
        sprite(0,0,scale,hero);
        c.restore();
        sprite(b+(hit&&motion>.8?5:0),floor,scale+1,-1);
        if(elapsed>=0&&mode==='fight'&&(!result||hit)){
            const x=result?a+(b-a)*motion:b-(b-a)*t;
            const y=floor-(action==='jump'?4:13)*scale;
            if(action==='jump'){
                rect(x-5,y-8,10,5,gold);rect(x-11,y-5,22,13,ink);
                rect(x-10,y-4,20,10,'#bf5638');rect(x-10,y,20,2,gold);
            }else{
                rect(x-8,y-10,16,20,white);
                for(let i=-6;i<4;i+=3)rect(x-5,y+i,10,1,ink);
                rect(x+1,y+5,5,2,pink);
            }
        }
        const cue=elapsed<0?'GET READY':result|| (pose?'LOCKED':ready?action.toUpperCase()+' NOW!':action==='jump'?'BRIEFCASE · JUMP':'CONTRACT · SLIDE');
        label(cue,w/2,floor+18,13,ready?gold:white);
        const width=Math.min(220,w-30);
        rect((w-width)/2,floor+25,width,4,'#553871');
        rect(w/2,floor+25,width/2,4,ready?gold:'#997c33');
        rect((w-width)/2+Math.min(1,Math.max(0,t))*width-2,floor+23,4,8,white);
        for(let i=0;i<2;i++){
            const x=w*(.25+i*.5);
            rect(x-w*.22,floor+36,w*.44,h-floor-42,i?pink:cyan);
            rect(x-w*.22+2,floor+38,w*.44-4,h-floor-46,ink);
            label(i?'↓ SLIDE':'↑ JUMP',x,(floor+30+h)/2+4,12,i?pink:cyan);
        }
        if(paused||mode==='end'||mode==='rules'){
            rect(0,0,w,h,'#06061ae8');
            const y=h/2;
            label(paused?'PAUSED':mode==='rules'?'HOSTILE TAKEOVER':boss?'DEAL GONE BAD':'LEDGER DEFEATED!',w/2,y-49,18,gold);
            if(mode==='rules'){
                label(cast[hero][0]+' VS MR. LEDGER',w/2,y-25,11,cyan);
                label('Jump cases. Slide under contracts.',w/2,y-3,10);
                label('Act on NOW to send them back!',w/2,y+12,10);
                label('5 returns to win · 3 lives',w/2,y+28,10,pink);
            }
            label(paused?'TAP TO RESUME':mode==='rules'?'TAP OR ENTER TO FIGHT':'TAP OR ENTER TO REMATCH',w/2,y+54,11,cyan);
            label('EXIT',24,43,9);
        }
    }
    function frame(now){
        const dt=Math.min(50,now-last);
        last=now;
        if(!paused)time+=dt;
        update(dt);
        backdrop();
        if(mode==='intro')intro();else fight();
        raf=requestAnimationFrame(frame);
    }
    function show(){
        menu.inert=true;
        screen.hidden=false;
        screen.focus();
        last=performance.now();
        frame(last);
    }
    function close(){
        cancelAnimationFrame(raf);
        screen.hidden=true;
        menu.inert=false;
        mode='menu';
        paused=false;
        if(button.disabled)menu.querySelector('.char-option').scrollIntoView({block:'nearest'});
        else button.focus();
    }
    function input(key){
        if(mode==='intro'||key==='exit')return close();
        if(mode==="rules"){start();return;}
        if(mode==='end'){start();return;}
        if(key==='pause'||paused){paused=!paused;return;}
        const t=elapsed/(1550-Math.min(round,6)*85);
        if(t>=.5&&t<1&&!pose)pose=key;
    }
    screen.addEventListener('pointerdown',e=>{
        e.preventDefault();
        const x=e.clientX*w/innerWidth,y=e.clientY*h/innerHeight;
        input(x<54&&y<60?'exit':x>w-55&&y<60?'pause':x<w/2?'jump':'slide');
    });
    window.addEventListener('keydown',e=>{
        if(screen.hidden)return;
        const key={Escape:'exit',KeyP:'pause',ArrowDown:'slide',ArrowUp:'jump',Space:'jump',Enter:'jump'}[e.code];
        if(!key)return;
        e.preventDefault();e.stopImmediatePropagation();
        if(!e.repeat)input(key);
    },true);
    document.addEventListener('visibilitychange',()=>{
        if(document.hidden&&mode==='fight')paused=true;
    });
    menu.querySelectorAll('[data-char]').forEach(item=>item.addEventListener('click',()=>{
        hero=cast.findIndex(row=>row[0]===item.dataset.char.toUpperCase());
        button.disabled=false;
    }));
    button.addEventListener('click',()=>{
        mode='rules';
        hp=3;boss=5;round=0;elapsed=-1250;pose=result=null;
        show();
    });
    screen.setAttribute('aria-label','Myborg Ponies arcade intro. Press Enter to choose a pony.');
    show();
})();
