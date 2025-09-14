
// Amazing Arun - 8-bit build (Fix 6): JS parse fix + stability
(function(){
  window.addEventListener('error', (e)=>{ try { console.log('[AmazingArunError]', e.message); } catch(_){} });

  // Panels
  const splash = document.getElementById('splash');
  const home = document.getElementById('home');
  const instructions = document.getElementById('instructions');
  const splashCanvas = document.getElementById('splashCanvas');
  const sctx = splashCanvas.getContext('2d');

  function showPanel(p){ [splash,home,instructions].forEach(x=>x.classList.remove('active')); p.classList.add('active'); }
  document.getElementById('btn-enter').addEventListener('click', ()=>showPanel(home));
  document.getElementById('btn-instructions').addEventListener('click', ()=>showPanel(instructions));
  document.getElementById('btn-back').addEventListener('click', ()=>showPanel(home));

  // Difficulty UI
  let DIFF = 'EASY';
  document.querySelectorAll('.diff').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      document.querySelectorAll('.diff').forEach(b=>b.classList.remove('selected'));
      btn.classList.add('selected');
      DIFF = btn.dataset.diff;
    });
  });

  // Splash draw
  const COLORS = { red:'#ce1126', blue:'#0066b3', gold:'#f9c20c', road1:'#6a7fa0', road2:'#7e93b5' };
  let st=0;
  function drawSplash(){
    st++;
    sctx.fillStyle = COLORS.red; sctx.fillRect(0,0,106,180);
    sctx.fillStyle = COLORS.blue; sctx.fillRect(106,0,108,180);
    sctx.fillStyle = COLORS.red; sctx.fillRect(214,0,106,180);
    sctx.fillStyle = COLORS.gold;
    const x=22,y=24,u=4;
    sctx.fillRect(x+6*u,y+0*u,2*u,2*u);
    sctx.fillRect(x+4*u,y+2*u,6*u,1*u);
    sctx.fillRect(x+4*u,y+3*u,1*u,10*u);
    sctx.fillRect(x+9*u,y+3*u,1*u,10*u);
    sctx.fillRect(x+5*u,y+7*u,4*u,2*u);
    sctx.fillRect(x+6*u,y+10*u,2*u,8*u);
    sctx.fillRect(x+4*u,y+18*u,6*u,1*u);
    sctx.fillStyle = COLORS.road2; sctx.fillRect(0,140,320,40);
    for(let i=0;i<16;i++){
      sctx.fillStyle = i%2?COLORS.road1:COLORS.road2;
      sctx.fillRect(i*20, 145, 20, 10);
    }
    const px = 70 + Math.sin(st*0.05)*4;
    const py = 120 + Math.sin(st*0.1)*2;
    drawScooter(sctx, px, py);
    sctx.fillStyle = '#0006'; sctx.font = '16px monospace'; sctx.fillText('AMAZING ARUN', 150+1, 40+1);
    sctx.fillStyle = COLORS.gold; sctx.fillText('AMAZING ARUN', 150, 40);
    requestAnimationFrame(drawSplash);
  }
  function drawScooter(ctx, px, py){
    ctx.fillStyle = '#222'; ctx.fillRect(px-18, py+6, 10, 10); ctx.fillRect(px+12, py+6, 10, 10);
    ctx.fillStyle = '#555'; ctx.fillRect(px-12, py, 28, 6);
    ctx.fillStyle = '#444'; ctx.fillRect(px+10, py-22, 3, 22); ctx.fillRect(px+4, py-22, 16, 3);
    ctx.fillStyle = '#ffcc99'; ctx.fillRect(px-2, py-22, 8, 10);
    ctx.fillStyle = '#204070'; ctx.fillRect(px-4, py-12, 12, 14);
    ctx.fillStyle = '#65a30d'; ctx.fillRect(px-6, py+2, 8, 8); ctx.fillRect(px+2, py+2, 8, 8);
    ctx.fillStyle = '#0066b3'; ctx.fillRect(px-4, py-26, 16, 6);
    ctx.fillStyle = '#ce1126'; ctx.fillRect(px+2, py-8, 8, 2);
  }
  drawSplash();

  // Game
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d', { alpha:false });
  const hud = document.getElementById('hud');
  const flagsEl = document.getElementById('flags');
  const scoreEl = document.getElementById('score');
  const overEl = document.getElementById('gameOver');
  const finalScoreEl = document.getElementById('finalScore');

  const W = 320, H = 180;
  // Two lanes: Distance (upper) and Foreground (lower)
  const LANES = [120, 164];
  let running=false, lane=1;

  function diff(){
    if(DIFF==='EASY')   return { base:1.0, min:0.8, max:2.0, spawn:[150,210] };
    if(DIFF==='HARD')   return { base:1.6, min:1.0, max:3.0, spawn:[100,150]  };
    return               { base:1.2, min:0.9, max:2.4, spawn:[130,190] };
  }

  let speed=1.2, targetSpeed=1.2;
  let distScroll=0, midScroll=0, fgScroll=0;

  let lives=3, score=0, invul=0;
  let airborne=false, yVel=0, yOffset=0, zFlash=0, punchTimer=0, loopTimer=0;
  let rampJump=false, usedV=false;

  const entities=[]; // hazards + hoodlums
  const effects=[];  // transient fx
  let spawnTimer=0;

  // timed hoodlum spawn (none for first 30s, then every 30s)
  let nextHoodlumTime=0;

  function updateFlags(){
    flagsEl.innerHTML='';
    for(let i=0;i<lives;i++){
      const f=document.createElement('div'); f.className='flag';
      const c=document.createElement('canvas'); c.width=28; c.height=18;
      const cx=c.getContext('2d');
      cx.fillStyle = '#ce1126'; cx.fillRect(0,0,9,18);
      cx.fillStyle = '#0066b3'; cx.fillRect(9,0,10,18);
      cx.fillStyle = '#ce1126'; cx.fillRect(19,0,9,18);
      f.style.backgroundImage='url('+c.toDataURL()+')'; f.style.backgroundSize='cover';
      flagsEl.appendChild(f);
    }
  }

  function reset(){
    const d=diff();
    lane=1; speed=d.base; targetSpeed=d.base;
    distScroll=midScroll=fgScroll=0;
    lives=3; score=0; invul=0;
    airborne=false; yVel=0; yOffset=0; zFlash=0; punchTimer=0; loopTimer=0; rampJump=false; usedV=false;
    entities.length=0; effects.length=0; spawnTimer=0;
    nextHoodlumTime = performance.now()/1000 + 30;
    updateFlags(); scoreEl.textContent='0';
  }

  function start(){
    document.querySelector('.menu').classList.add('hide');
    canvas.classList.remove('hide');
    hud.classList.remove('hide');
    overEl.classList.add('hide');
    reset(); running=true;
    requestAnimationFrame(loop);
  }
  function end(){ running=false; finalScoreEl.textContent=String(score); overEl.classList.remove('hide'); }

  document.getElementById('btn-start').addEventListener('click', start);
  document.getElementById('btn-restart').addEventListener('click', start);
  document.getElementById('btn-exit').addEventListener('click', ()=>{
    overEl.classList.add('hide'); canvas.classList.add('hide'); hud.classList.add('hide');
    document.querySelector('.menu').classList.remove('hide');
  });

  // Input
  const keys={};
  window.addEventListener('keydown', e=>{ keys[e.key.toLowerCase()]=true; });
  window.addEventListener('keyup', e=>{ keys[e.key.toLowerCase()]=false; });

  function handleInput(){
    const d=diff();
    if(keys['arrowup']) lane=Math.max(0,lane-1);
    if(keys['arrowdown']) lane=Math.min(1,lane+1);
    if(keys['arrowleft']) targetSpeed-=0.02;
    if(keys['arrowright']) targetSpeed+=0.02;
    if(keys['z'] && !airborne){ airborne=true; yVel=-3.0; zFlash=10; loopTimer=0; usedV=false; rampJump=false; }
    if(keys['x']){ punchTimer=12; }
    if(keys['c'] && airborne){ loopTimer=22; } // stronger loop
    if(airborne && keys['v']) usedV=true;
    targetSpeed = Math.max(d.min, Math.min(d.max, targetSpeed));
  }

  // Hazards spawn (sparse) with bigger/visible ramps
  function spawnObstacle(){
    const r=Math.random();
    let type;
    if(r<0.26) type='crack';
    else if(r<0.46) type='hole';
    else if(r<0.64) type='trash';
    else if(r<0.80) type='pedestrian';
    else type='ramp';
    const o={type, x:W+20, lane:Math.floor(Math.random()*2), w:12, h:8, passed:false};
    if(type==='crack'){ o.w=22; o.h=2; }
    if(type==='hole'){ o.w=24; o.h=7; }
    if(type==='trash'){ o.w=12; o.h=12; o.colorAlt = Math.random()<0.5; }
    if(type==='pedestrian'){ o.w=12; o.h=18; }
    if(type==='ramp'){ o.w=28; o.h=10; }
    entities.push(o);
  }

  function spawnHoodlum(){
    const h={type:'hoodlum', x:W+16, lane:Math.floor(Math.random()*2), w:16, h:16, defeated:false};
    entities.push(h);
  }

  function drawBackground(){
    ctx.fillStyle = '#9fd1ff'; ctx.fillRect(0,0,W,H);
    // parallax buildings
    for(let i=0;i<10;i++){
      const bx = - (distScroll % 32) + i*32;
      ctx.fillStyle = i%2 ? '#8fb7e8' : '#79a6df';
      ctx.fillRect(bx, 30, 26, 50 + (i%3)*6);
    }
    for(let i=0;i<10;i++){
      const bx = - (midScroll % 40) + i*40;
      ctx.fillStyle = i%2 ? '#6ea0d6' : '#598dcb';
      ctx.fillRect(bx, 48, 30, 60 + (i%3)*8);
    }
    for(let i=0;i<10;i++){
      const bx = - (fgScroll % 48) + i*48;
      ctx.fillStyle = i%2 ? '#4d81bf' : '#3f72b2';
      ctx.fillRect(bx, 66, 34, 70 + (i%3)*10);
    }
  }

  function drawGround(){
    const tileW=20;
    // Two lane strips + highlight
    for(let i=0;i<2;i++){
      const y = LANES[i];
      const hgt = 6 + i*2;
      if(i===lane){ ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(0, y-10, W, 16); }
      const scroll = i===0?distScroll:fgScroll;
      for(let k=0;k<Math.ceil(W/tileW)+2;k++){
        const x = - (scroll % tileW) + k*tileW;
        ctx.fillStyle = (k%2)?['#90a7c4','#5f7aa0'][i]:['#738cad','#4f6b92'][i];
        ctx.fillRect(x, y, tileW-2, hgt);
      }
    }
  }

  function drawEntity(o){
    const y = LANES[o.lane];
    if(o.type==='crack'){
      ctx.fillStyle = '#111'; ctx.fillRect(o.x, y-2, o.w, 2);
    }else if(o.type==='hole'){
      ctx.fillStyle = '#7b4f2a'; ctx.fillRect(o.x, y-7, o.w, 7);
      ctx.fillStyle = '#442d17'; ctx.fillRect(o.x+2, y-6, o.w-4, 2);
    }else if(o.type==='trash'){
      ctx.fillStyle = o.colorAlt? 'orange':'green';
      ctx.fillRect(o.x, y-12, o.w, 12);
    }else if(o.type==='pedestrian'){
      ctx.fillStyle = '#1e3a8a'; ctx.fillRect(o.x+3, y-16, 6, 14);
      ctx.fillStyle = '#f1c27d'; ctx.fillRect(o.x+4, y-20, 4, 4);
      ctx.fillStyle = '#8b5a2b'; ctx.fillRect(o.x-1, y-8, 2, 8);
    }else if(o.type==='hoodlum'){
      ctx.fillStyle = '#ce1126'; ctx.fillRect(o.x, y-14, o.w, 14);
      ctx.fillStyle = '#f1c27d'; ctx.fillRect(o.x+5, y-18, 6, 4);
    }else if(o.type==='ramp'){
      // Big, visible wooden wedge with yellow stripes and outline
      ctx.fillStyle = '#8b5a2b';
      ctx.beginPath();
      ctx.moveTo(o.x, y);
      ctx.lineTo(o.x+o.w, y);
      ctx.lineTo(o.x+o.w, y-o.h);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#3b2a18';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#f9c20c';
      for(let sx=o.x+2; sx<o.x+o.w-2; sx+=6){
        ctx.fillRect(sx, y-2, 3, 2);
        ctx.fillRect(sx+1, y-5, 3, 2);
      }
      ctx.fillStyle = 'rgba(0,0,0,.25)';
      ctx.fillRect(o.x, y+1, o.w, 2);
    }
  }

  function entitySpeed(o){
    const factor = [0.9, 1.15][o.lane];
    if(o.type==='hoodlum') return Math.max(0.6, speed*0.6);
    return speed * factor;
  }

  function collidePlayer(o){
    const px = 70, py = (LANES[lane]-10) + yOffset;
    const pb = {x1:px-8, y1:py-12, x2:px+8, y2:py+8};
    const ox1=o.x, oy1=LANES[o.lane]-o.h, ox2=o.x+o.w, oy2=LANES[o.lane];
    return !(pb.x2<ox1 || pb.x1>ox2 || pb.y2<oy1 || pb.y1>oy2);
  }

  function onHit(){ if(invul>0) return; lives--; updateFlags(); invul=60; if(lives<=0) end(); }

  function tryScorePassed(o){
    if(o.passed) return;
    const playerX = 70;
    if(o.x + o.w < playerX){
      if(o.type==='crack' || o.type==='hole'){ score += 1; }
      else if(o.type==='trash'){ score += 2; }
      else if(o.type==='pedestrian'){ score += 10; }
      o.passed=true;
    }
  }

  function loop(){
    if(!running) return;
    const now = performance.now()/1000;

    handleInput();
    const d=diff();
    speed += (targetSpeed - speed)*0.05;
    distScroll += speed*0.45; midScroll += speed*0.7; fgScroll += speed*1.0;

    // timed hoodlum spawn
    if(now >= nextHoodlumTime){
      spawnHoodlum();
      nextHoodlumTime += 30;
    }

    // background + lanes
    ctx.fillStyle = '#9fd1ff'; ctx.fillRect(0,0,W,H);
    drawBackground();
    drawGround();

    // hazard spawn
    spawnTimer -= speed;
    if(spawnTimer<=0){
      spawnObstacle();
      const [a,b]=d.spawn;
      spawnTimer = a + Math.random()*(b-a);
    }

    // update & draw entities
    for(let i=entities.length-1;i>=0;i--){
      const o = entities[i];
      o.x -= entitySpeed(o);

      if(o.type==='hoodlum'){
        if(punchTimer>0 && o.lane===lane && Math.abs(o.x-70)<16){
          score += 20;
          effects.push({type:'ex', x:o.x + o.w/2 - 3, y:LANES[o.lane]-22, t:18});
          entities.splice(i,1);
          continue;
        }
        if(collidePlayer(o) && !airborne && invul===0){
          onHit();
        }
      } else {
        if(collidePlayer(o) && invul===0 && !airborne && o.type!=='ramp'){
          onHit();
        }
        if(o.type==='ramp' && !airborne && o.lane===lane && o.x<78 && o.x>58){
          airborne=true; yVel=-3.2; usedV=false; rampJump=true;
        }
      }

      drawEntity(o);
      tryScorePassed(o);

      if(o.x < -48){
        entities.splice(i,1);
      }
    }

    // update effects
    for(let i=effects.length-1;i>=0;i--){
      const e = effects[i];
      if(e.type==='ex'){
        ctx.fillStyle='#fff';
        for(let p=0;p<5;p++){
          ctx.fillRect(e.x+p, e.y+p, 1, 1);
          ctx.fillRect(e.x+4-p, e.y+p, 1, 1);
        }
      }
      e.t--;
      if(e.t<=0) effects.splice(i,1);
    }

    // air physics
    if(airborne){
      yOffset += yVel;
      yVel += 0.18;
      if(yOffset >= 0){
        if(rampJump){
          score += (usedV ? 30 : 15);
        }
        yOffset = 0; airborne=false;
      }
    }

    // draw player
    drawPlayer(70, (LANES[lane]-10) + yOffset);

    // score top-right
    const txt = 'SCORE: ' + score;
    ctx.font = '8px monospace';
    ctx.fillStyle = '#000';
    ctx.fillText(txt, W-ctx.measureText(txt).width-5+1, 10+1);
    ctx.fillStyle = '#fff';
    ctx.fillText(txt, W-ctx.measureText(txt).width-5, 10);

    if(invul>0) invul--;
    if(zFlash>0) zFlash--;
    if(punchTimer>0) punchTimer--;
    if(loopTimer>0) loopTimer--;

    requestAnimationFrame(loop);
  }

  function drawLoopRing(px, py, r){
    ctx.fillStyle='#fff';
    for(let i=0;i<16;i++){
      const a = (i/16)*Math.PI*2;
      const x = Math.round(px + Math.cos(a)*r);
      const y = Math.round(py + Math.sin(a)*r);
      ctx.fillRect(x, y, 2, 2);
    }
  }

  function drawPlayer(px, py){
    ctx.fillStyle='#111'; ctx.fillRect(px-12, py+6, 8, 8); ctx.fillRect(px+8, py+6, 8, 8);
    ctx.fillStyle='#333'; ctx.fillRect(px-10, py, 24, 6);
    ctx.fillStyle='#444'; ctx.fillRect(px+8, py-18, 3, 18); ctx.fillRect(px+2, py-18, 14, 3);
    ctx.fillStyle='#ffcc99'; ctx.fillRect(px-2, py-18, 8, 8);
    ctx.fillStyle='#0066b3'; ctx.fillRect(px-4, py-10, 12, 12);
    ctx.fillStyle='#ce1126'; ctx.fillRect(px+2, py-8, 6, 2);
    ctx.fillStyle='#65a30d'; ctx.fillRect(px-6, py+2, 8, 6); ctx.fillRect(px+2, py+2, 8, 6);
    ctx.fillStyle='#ce1126'; ctx.fillRect(px-4, py-22, 16, 4);

    if(zFlash>0){ ctx.fillStyle='#fff'; ctx.fillRect(px-14, py+10, 4, 2); ctx.fillRect(px+18, py+10, 4, 2); }
    if(punchTimer>0){ ctx.fillStyle='#fff'; ctx.fillRect(px+14, py-10, 8, 2); ctx.fillRect(px+20, py-8, 4, 2); }
    if(loopTimer>0){
      const baseR = 12;
      const r = baseR + (loopTimer%4);
      drawLoopRing(px+4, py-8, r);
    }
  }

  // init flags
  updateFlags();
  scoreEl.textContent='0';
})();