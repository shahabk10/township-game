/* TOWNSHIP — The $1.5 Million Challenge
   Copyright (c) 2026 Nexora AI. All rights reserved. See LICENSE. */
"use strict";
/* ================= DATA ================= */
var GRID=11, BUDGET=1500; /* money in $k — 11x11 plots, $1.5 million */
var BUILDINGS={
  road:      {name:"Road",        cat:"basic", cost:3,   fx:"Connects town",        power:0,  water:0},
  house:     {name:"House",       cat:"homes", cost:40,  fx:"+12 people",           pop:12, happy:2, power:4, water:4},
  villa:     {name:"Villa",       cat:"homes", cost:70,  fx:"+8 people, luxury",    pop:8,  happy:7, power:6, water:6},
  apartment: {name:"Apartments",  cat:"homes", cost:90,  fx:"+60 people",           pop:60, happy:0, power:14,water:14},
  shop:      {name:"Shop",        cat:"work",  cost:50,  fx:"+15 jobs, income",     jobs:15,income:9, happy:2, power:6, water:3},
  restaurant:{name:"Restaurant",  cat:"work",  cost:45,  fx:"+12 jobs, tasty!",     jobs:12,income:7, happy:5, power:6, water:5},
  office:    {name:"Office",      cat:"work",  cost:110, fx:"+80 jobs",             jobs:80,income:16,happy:0, power:16,water:8},
  factory:   {name:"Factory",     cat:"work",  cost:130, fx:"+70 jobs, pollution",  jobs:70,income:20,happy:-4,power:22,water:12,pollution:1},
  mall:      {name:"Mall",        cat:"work",  cost:160, fx:"+60 jobs, shopping",   jobs:60,income:26,happy:8, power:20,water:10},
  bank:      {name:"Bank",        cat:"work",  cost:90,  fx:"+30 jobs, income",     jobs:30,income:18,happy:1, power:8, water:4},
  school:    {name:"School",      cat:"care",  cost:80,  fx:"Education for kids",   jobs:18,service:"school",  happy:5, power:8, water:6},
  hospital:  {name:"Hospital",    cat:"care",  cost:150, fx:"Health care",          jobs:45,service:"hospital",happy:6, power:18,water:14},
  police:    {name:"Police",      cat:"care",  cost:60,  fx:"Safety & order",       jobs:14,service:"police",  happy:4, power:5, water:3},
  fire:      {name:"Fire Station",cat:"care",  cost:60,  fx:"Fire protection",      jobs:14,service:"fire",    happy:4, power:5, water:6},
  park:      {name:"Park",        cat:"fun",   cost:25,  fx:"Green & happy",        green:1,happy:8, power:0, water:2},
  cinema:    {name:"Cinema",      cat:"fun",   cost:85,  fx:"Movies, +20 jobs",     jobs:20,income:10,happy:9, power:10,water:4},
  stadium:   {name:"Stadium",     cat:"fun",   cost:180, fx:"Big matches!",         jobs:35,income:15,happy:14,power:16,water:8},
  hall:      {name:"Community Hall",cat:"fun", cost:70,  fx:"Events & gatherings",  jobs:8, happy:9, power:6, water:4},
  solar:     {name:"Solar Plant", cat:"power", cost:100, fx:"+130 power, clean",    power:-130,water:0,green:0.4},
  water:     {name:"Water Tower", cat:"power", cost:60,  fx:"+130 water",           power:2, water:-130},
  fountain:  {name:"Fountain",    cat:"fun",   cost:15,  fx:"Pretty plaza",         green:0.5,happy:5,power:1,water:2}
};
/* Short tab labels so all six categories fit one row on a phone — full names stay in aria-label/title. */
var CATS=[["basic","Roads","Roads"],["homes","Homes","Homes"],["work","Jobs","Shops & Jobs"],
          ["care","Services","Services"],["fun","Fun","Fun & Green"],["power","Power","Power & Water"]];
var ORDER=["road","house","villa","apartment","shop","restaurant","office","factory","mall","bank",
           "school","hospital","police","fire","park","cinema","stadium","hall","fountain","solar","water"];

/* ================= STATE ================= */
var mode="ai", difficulty="normal", buildSeconds=300;
var players=[], current=0, phase="menu"; /* menu|build|ai|results|view */
var selected="house", tool="build", activeCat="homes";
var timeLeft=300, paused=false, lastTickSec=-1, finishArmed=false;
var hoverTile=null, undoStack=[], soundOn=true, aiTimer=null, aiPlan=[], aiStep=0;
/* settings (in-memory; changed from the Settings panel) */
var musicOn=true, musicVol=0.55, sfxOn=true, sfxVol=0.8, vibrateOn=true, graphicsQuality="high";
var particles=[], floaters=[], citizens=[], cars=[], clouds=[], birds=[];
var buildAnim={}; /* key -> start time */
var decor={}; /* key -> tree/rock seed for empty tiles */
(function(){for(var y=0;y<GRID;y++)for(var x=0;x<GRID;x++){var r=Math.random();
  if(r<0.16)decor[x+","+y]={t:"tree",s:0.7+Math.random()*0.6,o:Math.random()};
  else if(r<0.20)decor[x+","+y]={t:"rock",s:0.6+Math.random()*0.5,o:Math.random()};}})();
for(var i=0;i<7;i++)clouds.push({x:Math.random(),y:0.04+Math.random()*0.2,s:0.6+Math.random()*0.9,v:0.004+Math.random()*0.006});
for(var j=0;j<5;j++)birds.push({x:Math.random(),y:0.08+Math.random()*0.18,v:0.02+Math.random()*0.02,p:Math.random()*6});

function newPlayer(name,label,color){return{name:name,label:label,color:color,grid:{},budget:BUDGET,spent:0};}
function key(x,y){return x+","+y;}
function money(k){return "$"+String(Math.round(k)).replace(/\B(?=(\d{3})+(?!\d))/g,",")+"k";}
function $(id){return document.getElementById(id);}

/* ================= MAYOR RECORD =================
   Counts every finished game for Player 1: games played, won, lost,
   drawn, win rate, high score, win streak, XP + Mayor rank,
   achievements, today's challenge and recent matches.
   The record is saved on this device and restored on launch. */
var record=null, matchCounted=false, beatBestShown=false, lastMatchInfo=null;
function freshRecord(){
  return{games:0,wins:0,losses:0,draws:0,high:0,bestTown:"",streak:0,bestStreak:0,
         xp:0,ach:{},recent:[],challengeDone:false,challengeDate:""};
}
var RECORD_KEY="nexora-township-mayor-record-v1";
function todayKey(){
  var d=new Date();
  return d.getFullYear()+"-"+(d.getMonth()+1)+"-"+d.getDate();
}
function loadRecord(){
  var r=freshRecord();
  try{
    var raw=window.localStorage.getItem(RECORD_KEY);
    if(!raw)return r;
    var saved=JSON.parse(raw);
    if(!saved||typeof saved!=="object")return r;
    ["games","wins","losses","draws","high","streak","bestStreak","xp"].forEach(function(k){
      var v=parseInt(saved[k],10);
      if(isFinite(v)&&v>0)r[k]=v;
    });
    if(typeof saved.bestTown==="string")r.bestTown=saved.bestTown.slice(0,40);
    if(saved.ach&&typeof saved.ach==="object")r.ach=saved.ach;
    if(Array.isArray(saved.recent))r.recent=saved.recent.slice(0,6).filter(function(m){
      return m&&typeof m==="object"&&isFinite(m.score)&&isFinite(m.rival);
    });
    /* today's challenge bonus can be earned again on a new day */
    if(saved.challengeDone&&saved.challengeDate===todayKey()){
      r.challengeDone=true;r.challengeDate=saved.challengeDate;
    }
  }catch(e){}
  return r;
}
function saveRecord(){
  try{window.localStorage.setItem(RECORD_KEY,JSON.stringify(record));}catch(e){}
}
record=loadRecord();
var RANKS=[[0,"Rookie Mayor"],[150,"Town Planner"],[400,"City Mayor"],
           [800,"Master Mayor"],[1400,"Grand Mayor"],[2200,"Legendary Mayor"]];
function rankInfo(xp){
  var i=0;
  for(var k=0;k<RANKS.length;k++)if(xp>=RANKS[k][0])i=k;
  var cur=RANKS[i][0],next=i+1<RANKS.length?RANKS[i+1][0]:null;
  return{level:i+1,name:RANKS[i][1],next:next,
         pct:next?Math.round((xp-cur)/(next-cur)*100):100,
         toNext:next?next-xp:0};
}
function svcCount(m){return["school","hospital","police","fire"]
  .filter(function(x){return m.services[x];}).length;}
var CHALLENGES=[
  {id:"happy", name:"Happy Town Day", desc:"Reach 90% happiness in a game (+40 XP)",
   check:function(c){return c.m.pop>0&&c.m.happiness>=90;}},
  {id:"pop", name:"Population Boom", desc:"House 250+ people in one town (+40 XP)",
   check:function(c){return c.m.pop>=250;}},
  {id:"svc", name:"Full Service Day", desc:"Build school, hospital, police & fire (+40 XP)",
   check:function(c){return svcCount(c.m)===4;}},
  {id:"green", name:"Green Day", desc:"Reach 4 green spaces — parks & fountains (+40 XP)",
   check:function(c){return c.m.green>=4;}},
  {id:"score", name:"Score Rush", desc:"Score 800+ points in one game (+40 XP)",
   check:function(c){return c.score>=800;}},
  {id:"balanced", name:"Balanced Town", desc:"150+ people with jobs matched to residents (+40 XP)",
   check:function(c){return c.m.pop>=150&&c.m.jobs>=c.m.pop*0.45&&c.m.jobs<=c.m.pop*0.85;}},
  {id:"spend", name:"Big Builder", desc:"Spend $1,425k or more of your budget (+40 XP)",
   check:function(c){return c.spent>=1425;}}
];
function todaysChallenge(){
  var now=new Date(),start=new Date(now.getFullYear(),0,0);
  var day=Math.floor((now-start)/86400000);
  return CHALLENGES[day%CHALLENGES.length];
}
var ACHIEVEMENTS=[
  {id:"firstWin", name:"First Victory", desc:"Win your first game",
   check:function(c){return c.win;}},
  {id:"roboSlayer", name:"Robo Slayer", desc:"Beat Mayor Robo on Hard",
   check:function(c){return c.win&&mode==="ai"&&difficulty==="hard";}},
  {id:"metropolis", name:"Metropolis", desc:"House 250+ people",
   check:function(c){return c.m.pop>=250;}},
  {id:"happyTown", name:"Happy Town", desc:"Reach 90% happiness",
   check:function(c){return c.m.pop>0&&c.m.happiness>=90;}},
  {id:"greenMayor", name:"Green Mayor", desc:"4+ green spaces",
   check:function(c){return c.m.green>=4;}},
  {id:"fullService", name:"Full Service", desc:"All 4 essential services",
   check:function(c){return svcCount(c.m)===4;}},
  {id:"scoreMaster", name:"Score Master", desc:"Score 850+ in one game",
   check:function(c){return c.score>=850;}},
  {id:"hatTrick", name:"Hat-Trick", desc:"Win 3 games in a row",
   check:function(c){return record.streak>=3;}}
];
function starsFor(score){return score>=850?3:score>=650?2:score>=450?1:0;}
function recordMatch(winner,a,b){
  if(matchCounted)return lastMatchInfo;
  matchCounted=true;
  var win=winner===0,draw=winner<0;
  var prevHigh=record.high,prevLevel=rankInfo(record.xp).level;
  record.games++;
  if(win){record.wins++;record.streak++;}
  else if(draw){record.draws++;record.streak=0;}
  else{record.losses++;record.streak=0;}
  if(record.streak>record.bestStreak)record.bestStreak=record.streak;
  var isHigh=a.total>prevHigh&&a.total>0;
  if(isHigh){record.high=a.total;record.bestTown=players[0].name;}
  var ctx={win:win,draw:draw,score:a.total,m:a.m,spent:players[0].spent};
  var ch=todaysChallenge(),chDone=false;
  if(!record.challengeDone&&ch.check(ctx)){record.challengeDone=true;record.challengeDate=todayKey();chDone=true;}
  var unlocked=[];
  ACHIEVEMENTS.forEach(function(ac){
    if(!record.ach[ac.id]&&ac.check(ctx)){record.ach[ac.id]=1;unlocked.push(ac.name);}
  });
  var xp=Math.round(a.total/8)+(win?50:draw?20:0)+(chDone?40:0)+unlocked.length*25;
  record.xp+=xp;
  record.recent.unshift({res:win?"W":draw?"D":"L",score:a.total,rival:b.total,
    rivalName:players[1].name,
    modeLabel:mode==="ai"?"vs Mayor Robo ("+difficulty+")":"2 Players"});
  if(record.recent.length>6)record.recent.length=6;
  lastMatchInfo={isHigh:isHigh,firstHigh:isHigh&&prevHigh===0,xp:xp,
    unlocked:unlocked,challenge:chDone?ch.name:null,
    stars:starsFor(a.total),levelUp:rankInfo(record.xp).level>prevLevel};
  saveRecord();
  refreshRecordUI();
  return lastMatchInfo;
}
function refreshRecordUI(){
  var r=rankInfo(record.xp);
  $("rsGames").textContent=record.games;
  $("rsWins").textContent=record.wins;
  $("rsHigh").textContent=record.high;
  $("rsStreak").textContent=record.streak;
  $("rsRank").textContent="★ "+r.name+" · Lv "+r.level;
  $("rsXpFill").style.width=r.pct+"%";
  $("recGames").textContent=record.games;
  $("recWins").textContent=record.wins;
  $("recLosses").textContent=record.losses;
  $("recDraws").textContent=record.draws;
  $("recHigh").textContent=record.high;
  $("recWinPct").textContent=record.games?Math.round(record.wins/record.games*100)+"%":"—";
  $("recRank").textContent="★ "+r.name+" · Lv "+r.level;
  $("recXpText").textContent=record.xp+" XP";
  $("recXpFill").style.width=r.pct+"%";
  $("recRankMeta").innerHTML=
    (r.next?"<b>"+r.toNext+" XP</b> to "+RANKS[r.level][1]+" · ":"Top rank reached · ")+
    "Streak <b>"+record.streak+"</b> · Best streak <b>"+record.bestStreak+"</b>"+
    (record.bestTown?"<br>Best town: <b>"+escapeHtml(record.bestTown)+"</b> ("+record.high+" pts)":"");
  var ch=todaysChallenge();
  $("recChallenge").innerHTML='<div class="chIcon">★</div><div><b>Today\'s Challenge: '+
    escapeHtml(ch.name)+'</b><span>'+escapeHtml(ch.desc)+'</span></div>'+
    (record.challengeDone?'<span class="chDone">✓ DONE</span>':"");
  $("achGrid").innerHTML=ACHIEVEMENTS.map(function(ac){
    var on=!!record.ach[ac.id];
    return '<div class="ach'+(on?" on":"")+'"><div class="achIcon">★</div><div><b>'+
      escapeHtml(ac.name)+'</b><span>'+escapeHtml(ac.desc)+'</span></div></div>';
  }).join("");
  $("recentList").innerHTML=record.recent.length?record.recent.slice(0,4).map(function(m){
    return '<div class="recentRow"><span class="resPill '+m.res+'">'+m.res+'</span>'+
      '<span class="rMain">'+escapeHtml(m.modeLabel)+' · vs '+escapeHtml(m.rivalName)+'</span>'+
      '<span class="rScore">'+m.score+" – "+m.rival+'</span></div>';
  }).join(""):'<div class="recentEmpty">No games yet — play your first town, Mayor!</div>';
}
function openRecord(){sndCoin();refreshRecordUI();$("record").classList.add("show");}
function closeRecord(){sndClick();$("record").classList.remove("show");}



/* ================= SOUND ================= */
var AC=null,musicGain=null,sfxGain=null;
function ensureAudio(){
  try{
    if(!AC){
      AC=new (window.AudioContext||window.webkitAudioContext)();
      musicGain=AC.createGain();musicGain.gain.value=0;musicGain.connect(AC.destination);
      sfxGain=AC.createGain();sfxGain.gain.value=1;sfxGain.connect(AC.destination);
    }
    if(AC.state==="suspended")AC.resume();
    return true;
  }catch(e){return false;}
}
function buzz(pattern){
  if(vibrateOn&&navigator.vibrate){try{navigator.vibrate(pattern);}catch(e){}}
}
function beep(freq,dur,type,vol,when){
  if(!soundOn||!sfxOn)return;
  try{
    if(!ensureAudio())return;
    var t=AC.currentTime+(when||0),o=AC.createOscillator(),g=AC.createGain();
    o.type=type||"sine";o.frequency.value=freq;
    g.gain.setValueAtTime((vol||0.12)*sfxVol,t);g.gain.exponentialRampToValueAtTime(0.001,t+dur);
    o.connect(g);g.connect(sfxGain);o.start(t);o.stop(t+dur);
  }catch(e){}
}
function sndPlace(){beep(180,0.12,"triangle",0.16);beep(520,0.14,"sine",0.1,0.05);beep(880,0.12,"sine",0.07,0.1);}
function sndCoin(){beep(1320,0.09,"square",0.05);beep(1760,0.14,"square",0.05,0.07);}
function sndError(){beep(160,0.18,"sawtooth",0.08);}
function sndClick(){beep(700,0.05,"sine",0.06);}
function sndWin(){[523,659,784,1047,784,1047].forEach(function(f,i){beep(f,0.28,"triangle",0.14,i*0.16);});buzz([60,40,90]);}
function sndTick(){beep(1050,0.05,"square",0.05);}
function sndLogo(){ /* Nexora opening chime */
  [659,784,988,1319].forEach(function(f,i){beep(f,0.5,"sine",0.11,i*0.13);});
  beep(330,0.9,"triangle",0.07,0);
}

/* ---- Background music: an original light town theme composed for Nexora,
        generated live with WebAudio (no copyrighted track, no audio file). ---- */
var musicStarted=false,musicTimer=null,musicStep=0,nextNoteTime=0,lastDuck=-1;
var MUSIC_BARS=[ /* bass, chord tones, melody (MIDI notes, 0 = rest), 8 steps a bar */
  {bass:48,chord:[60,64,67],mel:[72,0,76,0,79,0,76,0]},   /* C  */
  {bass:43,chord:[59,62,67],mel:[74,0,71,0,74,0,79,0]},   /* G  */
  {bass:45,chord:[57,60,64],mel:[76,0,72,0,69,0,72,0]},   /* Am */
  {bass:41,chord:[53,57,60],mel:[69,0,72,0,77,0,72,0]},   /* F  */
  {bass:48,chord:[60,64,67],mel:[79,0,76,0,72,0,76,0]},   /* C  */
  {bass:43,chord:[59,62,67],mel:[74,0,79,0,74,0,71,0]},   /* G  */
  {bass:45,chord:[57,60,64],mel:[72,0,76,0,81,0,76,0]},   /* Am */
  {bass:41,chord:[53,57,60],mel:[77,0,74,0,71,0,74,0]}    /* F  */
];
var STEP_DUR=60/92/2; /* 92 bpm, eighth notes */
function midiHz(m){return 440*Math.pow(2,(m-69)/12);}
function musicNote(midi,when,dur,type,vol){
  var o=AC.createOscillator(),g=AC.createGain();
  o.type=type;o.frequency.value=midiHz(midi);
  g.gain.setValueAtTime(0.0001,when);
  g.gain.exponentialRampToValueAtTime(vol,when+0.03);
  g.gain.exponentialRampToValueAtTime(0.0001,when+dur);
  o.connect(g);g.connect(musicGain);o.start(when);o.stop(when+dur+0.05);
}
function scheduleMusic(){
  while(nextNoteTime<AC.currentTime+0.3){
    var bar=MUSIC_BARS[Math.floor(musicStep/8)%MUSIC_BARS.length],s=musicStep%8,t=nextNoteTime;
    if(bar.mel[s])musicNote(bar.mel[s],t,STEP_DUR*1.9,"triangle",0.15);       /* melody */
    musicNote(bar.chord[s%3]+12,t,STEP_DUR*1.4,"sine",0.045);                /* gentle arpeggio */
    if(s===0||s===4)musicNote(bar.bass,t,STEP_DUR*3.6,"sine",0.13);          /* soft bass */
    if(s===2||s===6)musicNote(bar.chord[0]+24,t,STEP_DUR*0.9,"sine",0.02);   /* sparkle */
    nextNoteTime+=STEP_DUR;musicStep++;
  }
}
function applyMusicVolume(){
  if(!AC||!musicGain)return;
  var duck=(phase==="build"||phase==="ai")?0.62:1; /* a touch quieter while building */
  var target=(musicStarted&&musicOn&&soundOn)?musicVol*0.55*duck:0;
  musicGain.gain.setTargetAtTime(target,AC.currentTime,0.35);
  lastDuck=duck;
}
function startMusic(){
  try{
    if(!ensureAudio()||!AC||!musicGain)return;
    if(musicStarted){applyMusicVolume();return;}
    musicStarted=true;musicStep=0;nextNoteTime=AC.currentTime+0.08;
    scheduleMusic();
    musicTimer=setInterval(function(){try{scheduleMusic();}catch(e){}},110);
    applyMusicVolume();
  }catch(e){}
}

/* ================= SCORING ================= */
function metrics(p){
  var m={pop:0,jobs:0,income:0,powerUse:0,powerGen:0,waterUse:0,waterGen:0,green:0,happyPts:0,
         services:{},types:{},buildings:0,roads:0,pollutionNearHomes:0,connected:0,connectable:0};
  var tiles=Object.keys(p.grid);
  tiles.forEach(function(k){
    var t=p.grid[k],b=BUILDINGS[t],xy=k.split(","),x=+xy[0],y=+xy[1];
    m.types[t]=1;
    if(t==="road"){m.roads++;return;}
    m.buildings++;
    m.pop+=b.pop||0;m.jobs+=b.jobs||0;m.income+=b.income||0;
    m.happyPts+=b.happy||0;m.green+=b.green||0;
    if(b.power>0)m.powerUse+=b.power;else m.powerGen-=b.power||0;
    if(b.water>0)m.waterUse+=b.water;else m.waterGen-=b.water||0;
    if(b.service)m.services[b.service]=(m.services[b.service]||0)+1;
    m.connectable++;
    var nearRoad=[[1,0],[-1,0],[0,1],[0,-1]].some(function(d){return p.grid[key(x+d[0],y+d[1])]==="road";});
    if(nearRoad)m.connected++;
    if(b.pollution){
      [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]].forEach(function(d){
        var n=p.grid[key(x+d[0],y+d[1])];
        if(n==="house"||n==="villa"||n==="apartment"||n==="school"||n==="hospital")m.pollutionNearHomes++;
      });
    }
  });
  m.typeCount=Object.keys(m.types).length;
  /* happiness 0-100 */
  var h=42+m.happyPts;
  if(m.pop>0){
    var emp=m.jobs/Math.max(1,m.pop*0.55);
    if(emp<0.5)h-=14;else if(emp<0.8)h-=6;else if(emp>1.6)h-=4;
    if(!m.services.school)h-=7;
    if(!m.services.hospital)h-=7;
    if(!m.services.police)h-=4;
    if(!m.services.fire)h-=4;
    if(m.powerGen<m.powerUse)h-=12;
    if(m.waterGen<m.waterUse)h-=12;
    if(m.green===0)h-=8;
  }
  h-=m.pollutionNearHomes*5;
  m.happiness=m.pop===0?50:Math.max(2,Math.min(100,Math.round(h)));
  return m;
}
function scoreTown(p){
  var m=metrics(p),parts={};
  parts["Housing"]=Math.round(Math.min(m.pop,320)/320*180);
  if(m.pop===0)parts["Jobs"]=0;
  else{var ideal=m.pop*0.55,ratio=m.jobs/ideal;
    var fit=ratio<=1?ratio:Math.max(0,1-(ratio-1)*0.55);
    parts["Jobs"]=Math.round(fit*170);}
  parts["Happiness"]=m.pop===0?0:Math.round(m.happiness/100*160);
  var svc=0;
  [["school",40],["hospital",40],["police",30],["fire",30]].forEach(function(s){
    var n=m.services[s[0]]||0; if(n>0)svc+=s[1]; if(n>1)svc+=Math.round(s[1]*0.15);
  });
  parts["Services"]=Math.min(140,svc);
  var pw=m.powerUse===0?0:Math.min(1,m.powerGen/m.powerUse);
  var wt=m.waterUse===0?0:Math.min(1,m.waterGen/m.waterUse);
  parts["Power & Water"]=Math.round((pw+wt)/2*100);
  var greenPts=Math.min(1,m.green/5)*60;
  var roadPts=m.connectable===0?0:(m.connected/m.connectable)*60;
  parts["Green & Roads"]=Math.round(greenPts+roadPts);
  var spendRatio=p.spent/BUDGET;
  var spendPts=spendRatio<0.55?spendRatio/0.55*40:(spendRatio<=1?40:0);
  parts["Economy"]=Math.round(Math.min(1,m.income/90)*50+spendPts+Math.min(1,m.typeCount/16)*40);
  var total=0;Object.keys(parts).forEach(function(k){total+=parts[k];});
  return{total:total,parts:parts,m:m};
}
function advisorTip(p){
  var m=metrics(p);
  if(m.buildings===0)return "<b>Mayor tip:</b> Start with a <b>road</b> through the middle, then homes beside it. Use <b>+ / −</b> to zoom, <b>⟳</b> to rotate, drag to move.";
  if(m.pop===0)return "<b>Mayor tip:</b> Nobody lives here yet — build <b>houses or apartments</b>.";
  if(m.powerGen<m.powerUse)return "<b>Mayor tip:</b> Not enough <b>power</b>! Add a Solar Plant or lights go out.";
  if(m.waterGen<m.waterUse)return "<b>Mayor tip:</b> Not enough <b>water</b>! Build a Water Tower.";
  if(m.jobs<m.pop*0.35)return "<b>Mayor tip:</b> People need work — add <b>shops, offices or a mall</b>.";
  if(!m.services.school)return "<b>Mayor tip:</b> Kids need a <b>school</b>. Judges love practical towns.";
  if(!m.services.hospital)return "<b>Mayor tip:</b> A town without a <b>hospital</b> loses big points.";
  if(!m.services.police)return "<b>Mayor tip:</b> Add a <b>police station</b> for safety points.";
  if(!m.services.fire)return "<b>Mayor tip:</b> Add a <b>fire station</b> before something burns.";
  if(m.green<2)return "<b>Mayor tip:</b> Plant <b>parks</b> — green towns make happy citizens.";
  if(m.connectable>0&&m.connected/m.connectable<0.7)return "<b>Mayor tip:</b> Connect buildings with <b>roads</b> next to them.";
  if(m.pollutionNearHomes>0)return "<b>Mayor tip:</b> Factory smoke near homes hurts happiness. Demolish or move it.";
  if(p.budget>320)return "<b>Mayor tip:</b> You still have <b>"+money(p.budget)+"</b> — spend it wisely, judges reward a complete town.";
  return "<b>Mayor tip:</b> Looking practical! Add variety — cinema, bank, stadium — for bonus points.";
}
function judgeNotes(p){
  var s=scoreTown(p),m=s.m,notes=[];
  if(m.pop>=200)notes.push("a thriving population of "+m.pop);
  else if(m.pop>0)notes.push("only "+m.pop+" residents");
  if(m.pop>0&&m.jobs>=m.pop*0.45&&m.jobs<=m.pop*0.85)notes.push("jobs nicely matched to residents");
  else if(m.pop>0&&m.jobs<m.pop*0.3)notes.push("too few jobs — people would leave");
  else if(m.pop>0&&m.jobs>m.pop*1.1)notes.push("more jobs than people to fill them");
  var svcCount=["school","hospital","police","fire"].filter(function(x){return m.services[x];}).length;
  if(svcCount===4)notes.push("all four essential services");
  else if(svcCount<=1)notes.push("missing essential services");
  if(m.powerGen>=m.powerUse&&m.waterGen>=m.waterUse&&m.buildings>3)notes.push("power and water fully covered");
  if(m.green>=3)notes.push("lovely green spaces");
  if(m.happiness>=75&&m.pop>0)notes.push("very happy citizens ("+m.happiness+"%)");
  return notes;
}
/* ================= CANVAS / ISO ================= */
var canvas=$("game"),ctx=canvas.getContext("2d");
var W=0,H=0,DPR=1,tileW=64,tileH=32,baseTileW=64,nowMs=0;
/* ---- camera: zoom, pan (drag) and rotation of the whole town ---- */
var BOARD_C=(GRID-1)/2, ZOOM_MIN=0.45, ZOOM_MAX=3;
var viewZoom=1,targetZoom=1,panX=0,panY=0,tPanX=0,tPanY=0,rotAngle=0,targetRot=0,shownZoomPct=-1;
function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function clampPan(){
  var mx=W*0.85,my=H*0.85;
  panX=clamp(panX,-mx,mx);panY=clamp(panY,-my,my);
  tPanX=clamp(tPanX,-mx,mx);tPanY=clamp(tPanY,-my,my);
}
function baseCenter(){return{x:W/2,y:H*0.44+baseTileW*0.15};}
function viewCenter(){var b=baseCenter();return{x:b.x+panX,y:b.y+panY};}
function applyView(){tileW=baseTileW*viewZoom;tileH=tileW/2;}
function updateView(dt){
  var k=dt>0?1-Math.exp(-dt*9):1;
  viewZoom+=(targetZoom-viewZoom)*k;
  panX+=(tPanX-panX)*k;panY+=(tPanY-panY)*k;
  rotAngle+=(targetRot-rotAngle)*k;
  if(Math.abs(targetZoom-viewZoom)<0.001)viewZoom=targetZoom;
  if(Math.abs(tPanX-panX)<0.2)panX=tPanX;
  if(Math.abs(tPanY-panY)<0.2)panY=tPanY;
  if(Math.abs(targetRot-rotAngle)<0.001)rotAngle=targetRot;
  applyView();
  var pct=Math.round(viewZoom*100);
  if(pct!==shownZoomPct){shownZoomPct=pct;var el=$("zoomLabel");if(el)el.textContent=pct+"%";}
}
function zoomAt(px,py,factor,immediate){
  var b=baseCenter();
  if(immediate){
    var nz=clamp(viewZoom*factor,ZOOM_MIN,ZOOM_MAX),ratio=nz/viewZoom;
    panX=(px-b.x)-(px-b.x-panX)*ratio;
    panY=(py-b.y)-(py-b.y-panY)*ratio;
    viewZoom=targetZoom=nz;tPanX=panX;tPanY=panY;
  }else{
    var nz2=clamp(targetZoom*factor,ZOOM_MIN,ZOOM_MAX),ratio2=nz2/targetZoom;
    tPanX=(px-b.x)-(px-b.x-tPanX)*ratio2;
    tPanY=(py-b.y)-(py-b.y-tPanY)*ratio2;
    targetZoom=nz2;
  }
  clampPan();applyView();
}
function rotateView(dir){ /* dir +1 = clockwise, -1 = anti-clockwise, 90° a tap */
  targetRot+=dir*Math.PI/2;
}
function resetView(immediate){
  targetZoom=1;tPanX=0;tPanY=0;
  targetRot=Math.round(targetRot/(Math.PI*2))*Math.PI*2;
  if(immediate){viewZoom=1;panX=0;panY=0;rotAngle=targetRot;applyView();}
}
function resize(){
  var r=canvas.parentElement.getBoundingClientRect();
  DPR=Math.min(graphicsQuality==="high"?2.5:1.25,window.devicePixelRatio||1);
  W=r.width;H=r.height;
  canvas.width=Math.round(W*DPR);canvas.height=Math.round(H*DPR);
  ctx.setTransform(DPR,0,0,DPR,0,0);
  baseTileW=Math.min(W*0.96/GRID,(H*0.86)/(GRID*0.5+1.15));
  clampPan();applyView();
}
window.addEventListener("resize",resize);
function iso(x,y){
  var dx=x-BOARD_C,dy=y-BOARD_C;
  var cos=Math.cos(rotAngle),sin=Math.sin(rotAngle);
  var rx=BOARD_C+dx*cos-dy*sin,ry=BOARD_C+dx*sin+dy*cos;
  var c=viewCenter();
  return{x:c.x+(rx-ry)*tileW/2,y:c.y+((rx+ry)-2*BOARD_C)*tileH/2};
}
function screenToTile(px,py){
  var c=viewCenter();
  var a=(px-c.x)/(tileW/2),b=(py-c.y)/(tileH/2)+2*BOARD_C;
  var rx=(a+b)/2,ry=(b-a)/2;
  var dx=rx-BOARD_C,dy=ry-BOARD_C;
  var cos=Math.cos(-rotAngle),sin=Math.sin(-rotAngle);
  var gx=BOARD_C+dx*cos-dy*sin,gy=BOARD_C+dx*sin+dy*cos;
  var tx=Math.round(gx),ty=Math.round(gy);
  if(tx<0||ty<0||tx>=GRID||ty>=GRID)return null;
  if(Math.abs(gx-tx)>0.62||Math.abs(gy-ty)>0.62)return null;
  return{x:tx,y:ty};
}
function poly(c,pts,fill,stroke){
  c.beginPath();c.moveTo(pts[0][0],pts[0][1]);
  for(var i=1;i<pts.length;i++)c.lineTo(pts[i][0],pts[i][1]);
  c.closePath();if(fill){c.fillStyle=fill;c.fill();}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=1;c.stroke();}
}
function shade(hex,amt){
  var n=parseInt(hex.slice(1),16),r=(n>>16)+amt,g=((n>>8)&255)+amt,b=(n&255)+amt;
  r=Math.max(0,Math.min(255,r));g=Math.max(0,Math.min(255,g));b=Math.max(0,Math.min(255,b));
  return "rgb("+r+","+g+","+b+")";
}
/* iso box: centre cx,cy (tile centre), half-width hw (in x-units of tileW/2), height h px */
function box(c,cx,cy,hw,h,color,roofColor){
  var tw=tileW/2,th=tileH/2;
  var top=[cx,cy-hw*th-h],right=[cx+hw*tw,cy-h],bot=[cx,cy+hw*th-h],left=[cx-hw*tw,cy-h];
  var rB=[cx+hw*tw,cy],bB=[cx,cy+hw*th],lB=[cx-hw*tw,cy];
  poly(c,[left,bot,bB,lB],shade(color,-28));
  poly(c,[bot,right,rB,bB],shade(color,-52));
  poly(c,[top,right,bot,left],roofColor||shade(color,26));
  return{top:top,right:right,bot:bot,left:left,h:h,hw:hw};
}
/* windows on the two visible faces of a box */
function windows(c,cx,cy,hw,h,cols,rows,color,lit){
  var tw=tileW/2,th=tileH/2;
  for(var f=0;f<2;f++){
    for(var i=0;i<cols;i++)for(var j=0;j<rows;j++){
      var u=(i+0.5)/cols,v=(j+0.5)/rows;
      var wx,wy;
      if(f===0){wx=cx-hw*tw+u*hw*tw;wy=cy-h+v*h+u*hw*th;}
      else{wx=cx+u*hw*tw;wy=cy+hw*th-h+v*h-u*hw*th;}
      var s=tileW*0.045;
      var isLit=lit&&((i*7+j*13+f*3)%4===0);
      poly(c,[[wx-s,wy-s*0.5],[wx,wy-s],[wx+s,wy-s*0.5],[wx,wy+s*0.6]],isLit?"#ffe082":(color||"#b3e5fc"));
    }
  }
}
function tree(c,cx,cy,s,t){
  var sway=Math.sin(t/900+cx*0.05)*tileW*0.012;
  c.strokeStyle="#6d4c41";c.lineWidth=Math.max(2,tileW*0.05*s);c.lineCap="round";
  c.beginPath();c.moveTo(cx,cy);c.lineTo(cx+sway,cy-tileW*0.22*s);c.stroke();
  var cols=["#2e9e4f","#37b75c","#43c96b"];
  for(var i=0;i<3;i++){
    c.fillStyle=cols[i];c.beginPath();
    c.arc(cx+sway+(i-1)*tileW*0.09*s,cy-tileW*(0.3+i*0.09)*s,tileW*0.16*s,0,7);c.fill();
  }
  c.fillStyle="rgba(255,255,255,.25)";c.beginPath();
  c.arc(cx+sway-tileW*0.06*s,cy-tileW*0.42*s,tileW*0.07*s,0,7);c.fill();
}
function roofPrism(c,cx,cy,hw,h,rh,color){
  var tw=tileW/2,th=tileH/2;
  var l=[cx-hw*tw,cy-h],r=[cx+hw*tw,cy-h],b=[cx,cy+hw*th-h],t=[cx,cy-hw*th-h];
  var peakB=[cx,cy-h-rh],peakT=[cx,cy-hw*th-h-rh*0.55];
  poly(c,[l,b,peakB],shade(color,-24));
  poly(c,[b,r,peakB],shade(color,-48));
  poly(c,[t,peakT,peakB,l],shade(color,8));
  poly(c,[peakT,r,peakB],shade(color,-14));
}
function sign(c,cx,cy,w,h,color,text){
  c.fillStyle=color;
  var x=cx-w/2,y=cy-h/2,r=Math.min(4,h/2);
  c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);
  c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();c.fill();
  if(text){c.fillStyle="#fff";c.font="800 "+Math.max(7,h*0.72)+"px 'Baloo 2',sans-serif";
    c.textAlign="center";c.textBaseline="middle";c.fillText(text,cx,cy+0.5);}
}
function cross(c,cx,cy,s,color){
  c.fillStyle=color;
  c.fillRect(cx-s*0.32,cy-s,s*0.64,s*2);
  c.fillRect(cx-s,cy-s*0.32,s*2,s*0.64);
}
function star(c,cx,cy,s,color){
  c.fillStyle=color;c.beginPath();
  for(var i=0;i<10;i++){var a=-Math.PI/2+i*Math.PI/5,r=i%2?s*0.45:s;
    var px=cx+Math.cos(a)*r,py=cy+Math.sin(a)*r;
    if(i===0)c.moveTo(px,py);else c.lineTo(px,py);}
  c.closePath();c.fill();
}

/* ---- individual buildings: cx,cy = tile centre, u = tileW ---- */
function drawBuilding(c,type,cx,cy,t,scale){
  var u=tileW*(scale||1),saveTW=tileW,saveTH=tileH;
  tileW=u;tileH=u/2;
  var bob=0;
  c.save();
  /* soft shadow */
  c.fillStyle="rgba(30,90,40,.18)";c.beginPath();
  c.ellipse(cx,cy+u*0.1,u*0.42,u*0.17,0,0,7);c.fill();
  switch(type){
    case "house":{
      box(c,cx,cy,0.62,u*0.42,"#fff3e0");
      windows(c,cx,cy,0.62,u*0.42,2,1);
      roofPrism(c,cx,cy,0.72,u*0.42,u*0.3,"#e05252");
      c.fillStyle="#8d5a3b";c.fillRect(cx-u*0.05,cy-u*0.02,u*0.1,u*0.2);
      tree(c,cx-u*0.34,cy+u*0.14,0.55,t);
      break;}
    case "villa":{
      box(c,cx,cy,0.7,u*0.5,"#fce4ec");
      windows(c,cx,cy,0.7,u*0.5,3,2,"#a8dcff");
      roofPrism(c,cx,cy,0.8,u*0.5,u*0.26,"#7b1fa2");
      c.fillStyle="#4fc3f7";c.beginPath();c.ellipse(cx+u*0.3,cy+u*0.2,u*0.17,u*0.07,0,0,7);c.fill();
      c.strokeStyle="#fff";c.lineWidth=2;c.stroke();
      tree(c,cx-u*0.36,cy+u*0.1,0.6,t);
      break;}
    case "apartment":{
      box(c,cx,cy,0.66,u*1.25,"#90caf9","#5b8fc9");
      windows(c,cx,cy,0.66,u*1.25,3,6,"#e3f2fd",true);
      box(c,cx,cy-u*1.25,0.3,u*0.12,"#5b8fc9");
      break;}
    case "shop":{
      box(c,cx,cy,0.68,u*0.55,"#ffe082");
      /* glass front */
      poly(c,[[cx-u*0.3,cy-u*0.28],[cx,cy-u*0.13],[cx,cy+u*0.14],[cx-u*0.3,cy-u*0.01]],"#81d4fa");
      poly(c,[[cx,cy-u*0.13],[cx+u*0.3,cy-u*0.28],[cx+u*0.3,cy-u*0.01],[cx,cy+u*0.14]],"#4fc3f7");
      /* striped awning */
      for(var i=0;i<4;i++){var ax=cx-u*0.34+i*u*0.17;
        poly(c,[[ax,cy-u*0.34-Math.abs(i-1.5)*u*0.02],[ax+u*0.17,cy-u*0.34-Math.abs(i-0.5)*u*0.02],
                [ax+u*0.2,cy-u*0.24-Math.abs(i-0.5)*u*0.02],[ax+u*0.03,cy-u*0.24-Math.abs(i-1.5)*u*0.02]],
             i%2?"#fff":"#e53935");}
      sign(c,cx,cy-u*0.62,u*0.52,u*0.17,"#e53935","SHOP");
      break;}
    case "restaurant":{
      box(c,cx,cy,0.64,u*0.5,"#ffccbc");
      windows(c,cx,cy,0.64,u*0.5,2,1,"#ffe0b2");
      roofPrism(c,cx,cy,0.74,u*0.5,u*0.24,"#d84315");
      /* umbrella + table */
      c.strokeStyle="#6d4c41";c.lineWidth=2.5;
      c.beginPath();c.moveTo(cx+u*0.32,cy+u*0.22);c.lineTo(cx+u*0.32,cy-u*0.08);c.stroke();
      c.fillStyle="#fb8c00";c.beginPath();c.arc(cx+u*0.32,cy-u*0.08,u*0.17,Math.PI,0);c.fill();
      c.fillStyle="#fff";c.beginPath();c.ellipse(cx+u*0.32,cy+u*0.16,u*0.11,u*0.045,0,0,7);c.fill();
      sign(c,cx-u*0.05,cy-u*0.86,u*0.62,u*0.16,"#d84315","FOOD");
      break;}
    case "office":{
      box(c,cx,cy,0.62,u*1.55,"#b0bec5","#78909c");
      windows(c,cx,cy,0.62,u*1.55,3,8,"#cfefff",true);
      sign(c,cx,cy-u*1.66,u*0.5,u*0.15,"#37474f","WORK");
      c.strokeStyle="#546e7a";c.lineWidth=2;
      c.beginPath();c.moveTo(cx,cy-u*1.72);c.lineTo(cx,cy-u*1.95);c.stroke();
      c.fillStyle="#ef5350";c.beginPath();c.arc(cx,cy-u*1.97,u*0.035+Math.sin(t/300)*1,0,7);c.fill();
      break;}
    case "factory":{
      box(c,cx-u*0.08,cy,0.6,u*0.55,"#cfd8dc","#90a4ae");
      windows(c,cx-u*0.08,cy,0.6,u*0.55,3,2,"#ffe082");
      /* chimneys + smoke */
      [[0.24,-0.55],[0.38,-0.68]].forEach(function(ch,idx){
        var chx=cx+u*ch[0],chy=cy+u*ch[1];
        c.fillStyle="#b0563a";c.fillRect(chx-u*0.055,chy,u*0.11,u*0.62);
        c.fillStyle="#eceff1";c.fillRect(chx-u*0.055,chy,u*0.11,u*0.07);
        for(var s2=0;s2<3;s2++){
          var ph=((t/1400)+s2/3+idx*0.37)%1;
          c.fillStyle="rgba(240,244,248,"+(0.75*(1-ph))+")";
          c.beginPath();c.arc(chx+ph*u*0.22,chy-ph*u*0.5,u*(0.05+ph*0.09),0,7);c.fill();
        }
      });
      sign(c,cx-u*0.14,cy-u*0.68,u*0.55,u*0.15,"#546e7a","FACTORY");
      break;}
    case "mall":{
      box(c,cx,cy,0.82,u*0.72,"#ce93d8","#8e5aa8");
      poly(c,[[cx-u*0.4,cy-u*0.42],[cx,cy-u*0.22],[cx,cy+u*0.16],[cx-u*0.4,cy-u*0.04]],"#b3e5fc");
      poly(c,[[cx,cy-u*0.22],[cx+u*0.4,cy-u*0.42],[cx+u*0.4,cy-u*0.04],[cx,cy+u*0.16]],"#81d4fa");
      windows(c,cx,cy,0.82,u*0.72,4,1,"#f3e5f5",true);
      sign(c,cx,cy-u*0.95,u*0.6,u*0.2,"#7b1fa2","MALL");
      break;}
    case "bank":{
      box(c,cx,cy,0.7,u*0.62,"#fff8e1","#d7b96a");
      for(var ci=0;ci<4;ci++){
        var px=cx-u*0.3+ci*u*0.2,py=cy+u*0.16-Math.abs(ci-1.5)*u*0.045;
        c.fillStyle="#f5e6bd";c.fillRect(px-u*0.035,py-u*0.52,u*0.07,u*0.52);
        c.fillStyle="#d7b96a";c.fillRect(px-u*0.05,py-u*0.56,u*0.1,u*0.05);
      }
      roofPrism(c,cx,cy,0.8,u*0.62,u*0.22,"#b8860b");
      c.fillStyle="#f9a825";c.beginPath();c.arc(cx,cy-u*0.98,u*0.11,0,7);c.fill();
      c.fillStyle="#fff8e1";c.font="800 "+u*0.15+"px 'Baloo 2'";c.textAlign="center";c.textBaseline="middle";
      c.fillText("$",cx,cy-u*0.97);
      break;}
    case "school":{
      box(c,cx,cy,0.72,u*0.58,"#ffecb3");
      windows(c,cx,cy,0.72,u*0.58,3,2,"#a8dcff");
      roofPrism(c,cx,cy,0.82,u*0.58,u*0.3,"#2e7d32");
      /* clock + flag */
      c.fillStyle="#fff";c.beginPath();c.arc(cx,cy-u*0.72,u*0.09,0,7);c.fill();
      c.strokeStyle="#37474f";c.lineWidth=2;c.stroke();
      c.beginPath();c.moveTo(cx,cy-u*0.72);c.lineTo(cx,cy-u*0.79);
      c.moveTo(cx,cy-u*0.72);c.lineTo(cx+u*0.045,cy-u*0.7);c.stroke();
      c.strokeStyle="#546e7a";c.beginPath();c.moveTo(cx+u*0.3,cy-u*0.62);c.lineTo(cx+u*0.3,cy-u*1.05);c.stroke();
      var wav=Math.sin(t/220)*u*0.02;
      poly(c,[[cx+u*0.3,cy-u*1.05],[cx+u*0.52,cy-u*0.99+wav],[cx+u*0.3,cy-u*0.92]],"#43a047");
      sign(c,cx,cy-u*0.36,u*0.58,u*0.15,"#2e7d32","SCHOOL");
      break;}
    case "hospital":{
      box(c,cx,cy,0.7,u*0.95,"#ffffff","#cfd8dc");
      windows(c,cx,cy,0.7,u*0.95,3,4,"#b3e5fc",true);
      box(c,cx,cy-u*0.95,0.34,u*0.3,"#ffffff","#eceff1");
      cross(c,cx,cy-u*1.28,u*0.13,"#e53935");
      cross(c,cx-u*0.2,cy-u*0.45,u*0.08,"#e53935");
      sign(c,cx+u*0.14,cy-u*0.62,u*0.56,u*0.15,"#c62828","HOSPITAL");
      break;}
    case "police":{
      box(c,cx,cy,0.66,u*0.6,"#bbdefb");
      windows(c,cx,cy,0.66,u*0.6,3,2,"#e3f2fd",true);
      box(c,cx,cy-u*0.6,0.7,u*0.1,"#1565c0","#0d47a1");
      star(c,cx,cy-u*0.88,u*0.13,"#ffd34d");
      sign(c,cx,cy-u*0.34,u*0.58,u*0.15,"#1565c0","POLICE");
      break;}
    case "fire":{
      box(c,cx,cy,0.7,u*0.62,"#ffcdd2");
      /* big garage door */
      poly(c,[[cx-u*0.34,cy-u*0.4],[cx+u*0.02,cy-u*0.22],[cx+u*0.02,cy+u*0.18],[cx-u*0.34,cy]],"#e53935");
      c.strokeStyle="rgba(255,255,255,.7)";c.lineWidth=2;
      for(var gi=1;gi<4;gi++){c.beginPath();
        c.moveTo(cx-u*0.34,cy-u*0.4+gi*u*0.1);c.lineTo(cx+u*0.02,cy-u*0.22+gi*u*0.1);c.stroke();}
      windows(c,cx,cy,0.7,u*0.62,2,1,"#fff3e0");
      box(c,cx+u*0.3,cy-u*0.1,0.16,u*0.85,"#ef9a9a","#c62828");
      sign(c,cx-u*0.05,cy-u*0.8,u*0.5,u*0.15,"#c62828","FIRE");
      break;}
    case "park":{
      /* lawn disc + path */
      c.fillStyle="#57b84e";c.beginPath();c.ellipse(cx,cy+u*0.06,u*0.46,u*0.22,0,0,7);c.fill();
      c.fillStyle="#f2e2b8";c.beginPath();c.ellipse(cx,cy+u*0.08,u*0.3,u*0.1,0,0,7);c.fill();
      tree(c,cx-u*0.26,cy-u*0.02,0.95,t);
      tree(c,cx+u*0.28,cy+u*0.02,0.75,t+400);
      tree(c,cx+u*0.02,cy-u*0.16,0.6,t+800);
      /* bench + flowers */
      c.fillStyle="#8d5a3b";c.fillRect(cx-u*0.1,cy+u*0.14,u*0.2,u*0.045);
      ["#ef5350","#ffd34d","#ec407a","#ab47bc"].forEach(function(fc,fi){
        c.fillStyle=fc;c.beginPath();
        c.arc(cx-u*0.3+fi*u*0.19,cy+u*0.24-(fi%2)*u*0.05,u*0.035,0,7);c.fill();});
      break;}
    case "cinema":{
      box(c,cx,cy,0.72,u*0.7,"#5e35b1","#4527a0");
      poly(c,[[cx-u*0.36,cy-u*0.34],[cx,cy-u*0.16],[cx,cy+u*0.16],[cx-u*0.36,cy-u*0.02]],"#311b92");
      poly(c,[[cx,cy-u*0.16],[cx+u*0.36,cy-u*0.34],[cx+u*0.36,cy-u*0.02],[cx,cy+u*0.16]],"#4527a0");
      sign(c,cx,cy-u*0.88,u*0.72,u*0.22,"#ffd34d","CINEMA");
      for(var li=0;li<7;li++){
        var lx=cx-u*0.33+li*u*0.11,glow=(Math.floor(t/280)+li)%2===0;
        c.fillStyle=glow?"#fff59d":"#fb8c00";c.beginPath();c.arc(lx,cy-u*0.72,u*0.028,0,7);c.fill();
      }
      star(c,cx-u*0.18,cy-u*0.2,u*0.07,"#ffd34d");
      break;}
    case "stadium":{
      c.fillStyle="#78909c";c.beginPath();c.ellipse(cx,cy-u*0.12,u*0.5,u*0.27,0,0,7);c.fill();
      c.fillStyle="#90a4ae";c.beginPath();c.ellipse(cx,cy-u*0.2,u*0.5,u*0.27,0,0,7);c.fill();
      c.fillStyle="#43a047";c.beginPath();c.ellipse(cx,cy-u*0.2,u*0.38,u*0.19,0,0,7);c.fill();
      c.strokeStyle="#fff";c.lineWidth=2;c.beginPath();c.ellipse(cx,cy-u*0.2,u*0.14,u*0.07,0,0,7);c.stroke();
      c.beginPath();c.moveTo(cx,cy-u*0.39);c.lineTo(cx,cy-u*0.01);c.stroke();
      /* floodlights */
      [[-0.44,-0.3],[0.44,-0.3]].forEach(function(fl){
        var fx=cx+u*fl[0],fy=cy+u*fl[1];
        c.strokeStyle="#546e7a";c.lineWidth=3;
        c.beginPath();c.moveTo(fx,fy+u*0.2);c.lineTo(fx,fy-u*0.34);c.stroke();
        c.fillStyle="#fff59d";c.fillRect(fx-u*0.07,fy-u*0.44,u*0.14,u*0.1);
      });
      sign(c,cx,cy+u*0.22,u*0.66,u*0.16,"#2e7d32","STADIUM");
      break;}
    case "hall":{
      box(c,cx,cy,0.68,u*0.55,"#d7ccc8");
      windows(c,cx,cy,0.68,u*0.55,3,1,"#ffe0b2",true);
      /* dome */
      c.fillStyle="#00897b";c.beginPath();c.arc(cx,cy-u*0.62,u*0.3,Math.PI,0);c.fill();
      c.fillStyle="#26a69a";c.beginPath();c.arc(cx-u*0.09,cy-u*0.74,u*0.13,Math.PI,0);c.fill();
      c.strokeStyle="#00695c";c.lineWidth=2.5;
      c.beginPath();c.moveTo(cx,cy-u*0.92);c.lineTo(cx,cy-u*1.08);c.stroke();
      c.fillStyle="#ffd34d";c.beginPath();c.arc(cx,cy-u*1.11,u*0.04,0,7);c.fill();
      sign(c,cx,cy-u*0.3,u*0.72,u*0.15,"#00695c","COMMUNITY");
      break;}
    case "solar":{
      c.fillStyle="#a5d6a7";c.beginPath();c.ellipse(cx,cy+u*0.08,u*0.46,u*0.2,0,0,7);c.fill();
      [[-0.24,-0.06],[0.02,-0.16],[0.26,-0.04],[-0.1,0.1],[0.16,0.12]].forEach(function(pn){
        var px=cx+u*pn[0],py=cy+u*pn[1];
        c.strokeStyle="#78909c";c.lineWidth=2.5;
        c.beginPath();c.moveTo(px,py+u*0.1);c.lineTo(px,py);c.stroke();
        poly(c,[[px-u*0.16,py-u*0.02],[px,py-u*0.14],[px+u*0.16,py-u*0.02],[px,py+u*0.06]],"#1565c0");
        poly(c,[[px-u*0.16,py-u*0.02],[px,py-u*0.14],[px,py+u*0.06]],"#42a5f5");
        c.strokeStyle="rgba(255,255,255,.55)";c.lineWidth=1;
        c.beginPath();c.moveTo(px-u*0.08,py-u*0.08);c.lineTo(px-u*0.08,py+u*0.03);
        c.moveTo(px+u*0.08,py-u*0.08);c.lineTo(px+u*0.08,py+u*0.03);c.stroke();
      });
      break;}
    case "water":{
      c.strokeStyle="#78909c";c.lineWidth=Math.max(2.5,u*0.045);c.lineCap="round";
      [[-0.2,0.14],[0.2,0.14],[0,0.24]].forEach(function(lg){
        c.beginPath();c.moveTo(cx+u*lg[0]*0.55,cy-u*0.52);c.lineTo(cx+u*lg[0],cy+u*lg[1]);c.stroke();});
      c.beginPath();c.moveTo(cx-u*0.17,cy-u*0.18);c.lineTo(cx+u*0.17,cy-u*0.18);c.stroke();
      c.fillStyle="#4fc3f7";c.beginPath();c.ellipse(cx,cy-u*0.72,u*0.3,u*0.24,0,0,7);c.fill();
      c.fillStyle="#81d4fa";c.beginPath();c.ellipse(cx-u*0.09,cy-u*0.82,u*0.15,u*0.1,-0.5,0,7);c.fill();
      poly(c,[[cx-u*0.3,cy-u*0.86],[cx,cy-u*1.12],[cx+u*0.3,cy-u*0.86]],"#0288d1");
      c.fillStyle="#fff";c.font="800 "+u*0.13+"px 'Baloo 2'";c.textAlign="center";c.textBaseline="middle";
      c.fillText("WATER",cx,cy-u*0.7);
      break;}
    case "fountain":{
      c.fillStyle="#b0bec5";c.beginPath();c.ellipse(cx,cy+u*0.08,u*0.4,u*0.18,0,0,7);c.fill();
      c.fillStyle="#4fc3f7";c.beginPath();c.ellipse(cx,cy+u*0.05,u*0.34,u*0.14,0,0,7);c.fill();
      c.fillStyle="#90a4ae";c.fillRect(cx-u*0.04,cy-u*0.3,u*0.08,u*0.34);
      c.fillStyle="#b0bec5";c.beginPath();c.ellipse(cx,cy-u*0.3,u*0.16,u*0.07,0,0,7);c.fill();
      c.strokeStyle="rgba(129,212,250,.9)";c.lineWidth=2.2;c.lineCap="round";
      for(var wi=-2;wi<=2;wi++){
        var ph2=(t/600+Math.abs(wi)*0.15)%1;
        c.beginPath();c.moveTo(cx,cy-u*0.44);
        c.quadraticCurveTo(cx+wi*u*0.09,cy-u*0.62,cx+wi*u*0.15,cy-u*0.02+ph2*u*0.04);c.stroke();
      }
      tree(c,cx-u*0.38,cy+u*0.12,0.5,t);tree(c,cx+u*0.38,cy+u*0.12,0.5,t+300);
      break;}
    default:{
      box(c,cx,cy,0.65,u*0.6,"#b0bec5");
      windows(c,cx,cy,0.65,u*0.6,2,2);
    }
  }
  c.restore();
  tileW=saveTW;tileH=saveTH;
}
/* ================= SCENE ================= */
function currentPlayer(){return players[current];}
function drawScene(t){
  nowMs=t;
  /* sky */
  var sky=ctx.createLinearGradient(0,0,0,H);
  sky.addColorStop(0,"#3fa9f5");sky.addColorStop(0.55,"#8fd4fb");sky.addColorStop(1,"#d8f3ff");
  ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
  /* sun */
  var sunX=W*0.88,sunY=H*0.13;
  var glow=ctx.createRadialGradient(sunX,sunY,4,sunX,sunY,90);
  glow.addColorStop(0,"rgba(255,236,160,.95)");glow.addColorStop(1,"rgba(255,236,160,0)");
  ctx.fillStyle=glow;ctx.beginPath();ctx.arc(sunX,sunY,90,0,7);ctx.fill();
  ctx.fillStyle="#ffd93b";ctx.beginPath();ctx.arc(sunX,sunY,26,0,7);ctx.fill();
  ctx.fillStyle="#ffec8b";ctx.beginPath();ctx.arc(sunX-6,sunY-6,17,0,7);ctx.fill();
  /* clouds */
  clouds.forEach(function(cl){
    cl.x+=cl.v/60;if(cl.x>1.25)cl.x=-0.25;
    var cx=cl.x*W,cy=cl.y*H,s=cl.s;
    ctx.fillStyle="rgba(255,255,255,.92)";
    [[0,0,34],[30,4,26],[-30,5,24],[8,-11,24]].forEach(function(p){
      ctx.beginPath();ctx.ellipse(cx+p[0]*s,cy+p[1]*s,p[2]*s,p[2]*0.55*s,0,0,7);ctx.fill();});
  });
  /* birds */
  ctx.strokeStyle="rgba(30,70,100,.65)";ctx.lineWidth=2;ctx.lineCap="round";
  birds.forEach(function(b){
    b.x+=b.v/60;if(b.x>1.1){b.x=-0.1;b.y=0.06+Math.random()*0.2;}
    var bx=b.x*W,by=b.y*H+Math.sin(t/400+b.p)*4,fl=Math.sin(t/130+b.p)*5;
    ctx.beginPath();ctx.moveTo(bx-8,by+fl);ctx.quadraticCurveTo(bx-3,by-3,bx,by);
    ctx.quadraticCurveTo(bx+3,by-3,bx+8,by+fl);ctx.stroke();
  });
  /* distant hills (fixed to the screen, not the camera) */
  var horizon=H*0.44;
  ctx.fillStyle="#7cc46a";
  ctx.beginPath();ctx.moveTo(0,H);
  for(var hx=0;hx<=W;hx+=W/8)ctx.lineTo(hx,horizon-Math.abs(Math.sin(hx*0.004+2))*H*0.1);
  ctx.lineTo(W,H);ctx.closePath();ctx.fill();
  ctx.fillStyle="#8fd07c";
  ctx.beginPath();ctx.moveTo(0,H);
  for(var hx2=0;hx2<=W;hx2+=W/7)ctx.lineTo(hx2,horizon+H*0.05-Math.abs(Math.cos(hx2*0.005))*H*0.07);
  ctx.lineTo(W,H);ctx.closePath();ctx.fill();

  var p=currentPlayer();
  /* land slab sides — whichever edges face the viewer as the town rotates */
  var tw=tileW/2,th=tileH/2,depth=tileH*0.85;
  var corners=[iso(-0.5,-0.5),iso(GRID-0.5,-0.5),iso(GRID-0.5,GRID-0.5),iso(-0.5,GRID-0.5)];
  var slabCols=["#7d5130","#74492a","#8a5a36","#835732"];
  var vc=viewCenter();
  for(var ei=0;ei<4;ei++){
    var ea=corners[ei],eb=corners[(ei+1)%4];
    if((ea.y+eb.y)/2<=vc.y+1)continue; /* back edge — hidden behind the land */
    poly(ctx,[[ea.x,ea.y],[eb.x,eb.y],[eb.x,eb.y+depth],[ea.x,ea.y+depth]],slabCols[ei]);
    poly(ctx,[[ea.x,ea.y],[eb.x,eb.y],[eb.x,eb.y+depth*0.4],[ea.x,ea.y+depth*0.4]],"rgba(255,220,180,.16)");
  }

  /* floating-island rock underside + waterfall */
  var cL=corners[0],cR=corners[0],cB=corners[0];
  corners.forEach(function(cn){if(cn.x<cL.x)cL=cn;if(cn.x>cR.x)cR=cn;if(cn.y>cB.y)cB=cn;});
  var apexY=cB.y+depth*2.5;
  var rock=ctx.createLinearGradient(0,cB.y,0,apexY);
  rock.addColorStop(0,"#8a5a36");rock.addColorStop(0.45,"#6e4525");rock.addColorStop(1,"#4a2d16");
  poly(ctx,[[cL.x,cL.y+depth*0.55],[cB.x,cB.y+depth*0.55],[cR.x,cR.y+depth*0.55],[vc.x,apexY]],rock);
  ctx.strokeStyle="rgba(255,220,180,.18)";ctx.lineWidth=Math.max(1.5,tileW*0.02);
  [0.32,0.55,0.76].forEach(function(fr){
    var yy=cB.y+depth*0.55+(apexY-cB.y-depth*0.55)*fr,half=(cR.x-cL.x)/2*(1-fr)*0.92;
    ctx.beginPath();ctx.moveTo(vc.x-half,yy-depth*0.28*(1-fr));
    ctx.quadraticCurveTo(vc.x,yy+depth*0.22,vc.x+half,yy-depth*0.28*(1-fr));ctx.stroke();
  });
  var wfX=vc.x+tileW*1.9,wfY=cB.y-tileH*0.9,wfW=Math.max(10,tileW*0.34);
  var wf=ctx.createLinearGradient(0,wfY,0,apexY);
  wf.addColorStop(0,"rgba(200,240,255,.95)");wf.addColorStop(1,"rgba(120,200,245,.12)");
  ctx.fillStyle=wf;
  ctx.beginPath();ctx.moveTo(wfX-wfW/2,wfY);
  ctx.quadraticCurveTo(wfX-wfW*0.2,(wfY+apexY)/2,wfX-wfW*0.32,apexY);
  ctx.lineTo(wfX+wfW*0.32,apexY);
  ctx.quadraticCurveTo(wfX+wfW*0.2,(wfY+apexY)/2,wfX+wfW/2,wfY);
  ctx.closePath();ctx.fill();
  ctx.strokeStyle="rgba(255,255,255,.75)";ctx.lineWidth=2;ctx.setLineDash([7,9]);
  ctx.lineDashOffset=-(t/28)%16;
  ctx.beginPath();ctx.moveTo(wfX,wfY+4);ctx.lineTo(wfX,apexY-4);ctx.stroke();
  ctx.setLineDash([]);

  /* tiles */
  for(var y=0;y<GRID;y++)for(var x=0;x<GRID;x++){
    var c=iso(x,y),type=p?p.grid[key(x,y)]:null;
    var q1=iso(x-0.5,y-0.5),q2=iso(x+0.5,y-0.5),q3=iso(x+0.5,y+0.5),q4=iso(x-0.5,y+0.5);
    var pts=[[q1.x,q1.y],[q2.x,q2.y],[q3.x,q3.y],[q4.x,q4.y]];
    if(type==="road"){
      poly(ctx,pts,"#4a5560");
      poly(ctx,pts,null,"rgba(255,255,255,.14)");
      /* centre dashes toward road neighbours */
      ctx.strokeStyle="#ffd93b";ctx.lineWidth=Math.max(2,tileW*0.035);ctx.setLineDash([tileW*0.09,tileW*0.07]);
      [[1,0],[-1,0],[0,1],[0,-1]].forEach(function(d){
        if(p.grid[key(x+d[0],y+d[1])]==="road"){
          var n=iso(x+d[0],y+d[1]);
          ctx.beginPath();ctx.moveTo(c.x,c.y);ctx.lineTo((c.x+n.x)/2,(c.y+n.y)/2);ctx.stroke();
        }});
      ctx.setLineDash([]);
      /* pavements */
      ctx.strokeStyle="rgba(255,255,255,.35)";ctx.lineWidth=2;
      poly(ctx,pts.map(function(pt){return[c.x+(pt[0]-c.x)*0.86,c.y+(pt[1]-c.y)*0.86];}),null,"rgba(255,255,255,.22)");
    }else{
      var even=(x+y)%2===0;
      poly(ctx,pts,even?"#79c95e":"#6fbf57");
      poly(ctx,pts,null,"rgba(255,255,255,.13)");
      if(!type&&decor[key(x,y)]){
        var d=decor[key(x,y)];
        if(d.t==="tree")tree(ctx,c.x+tileW*0.18,c.y+tileH*0.3,d.s*0.8,t+d.o*1000);
        else{ctx.fillStyle="#b8c4cc";ctx.beginPath();
          ctx.ellipse(c.x-tileW*0.15,c.y+tileH*0.25,tileW*0.11*d.s,tileW*0.07*d.s,0,0,7);ctx.fill();
          ctx.fillStyle="#d3dde3";ctx.beginPath();
          ctx.ellipse(c.x-tileW*0.18,c.y+tileH*0.2,tileW*0.06*d.s,tileW*0.04*d.s,0,0,7);ctx.fill();}
      }
    }
    /* hover / ghost */
    if(hoverTile&&hoverTile.x===x&&hoverTile.y===y&&(phase==="build")){
      var ok=canPlace(x,y);
      poly(ctx,pts,ok?"rgba(255,235,120,.45)":"rgba(239,83,80,.45)");
      poly(ctx,pts,null,ok?"#ffb300":"#e53935");
      if(ok&&tool==="build"&&!type){
        ctx.save();ctx.globalAlpha=0.55;
        if(selected!=="road")drawBuilding(ctx,selected,c.x,c.y,t);
        ctx.restore();
      }
    }
  }

  /* buildings sorted by depth, with build-in animation */
  if(p){
    var items=Object.keys(p.grid).filter(function(k){return p.grid[k]!=="road";})
      .map(function(k){var xy=k.split(",");return{x:+xy[0],y:+xy[1],type:p.grid[k],k:k};})
      .sort(function(a,b){return iso(a.x,a.y).y-iso(b.x,b.y).y;});
    items.forEach(function(it){
      var c=iso(it.x,it.y),sc=1;
      var st=buildAnim[it.k];
      if(st){var pr=(t-st)/450;
        if(pr>=1)delete buildAnim[it.k];
        else sc=0.2+0.8*(1-Math.pow(1-pr,3))*(1+Math.sin(pr*Math.PI)*0.08);}
      drawBuilding(ctx,it.type,c.x,c.y,t,sc);
    });
  }

  updateCitizens(t);
  drawCitizens(t);
  updateCars(t);
  drawCars(t);

  /* particles */
  particles=particles.filter(function(pt){return t-pt.born<pt.life;});
  particles.forEach(function(pt){
    var pr=(t-pt.born)/pt.life;
    ctx.fillStyle="rgba("+pt.rgb+","+(0.85*(1-pr))+")";
    ctx.beginPath();ctx.arc(pt.x+pt.vx*pr*60,pt.y+pt.vy*pr*60-pr*pr*30,pt.r*(1-pr*0.5),0,7);ctx.fill();
  });
  /* floaters */
  floaters=floaters.filter(function(f){return t-f.born<1300;});
  floaters.forEach(function(f){
    var pr=(t-f.born)/1300;
    ctx.save();ctx.globalAlpha=1-pr;
    ctx.font="800 "+Math.max(14,tileW*0.3)+"px 'Baloo 2',sans-serif";
    ctx.textAlign="center";
    ctx.lineWidth=4;ctx.strokeStyle="rgba(20,60,30,.55)";
    ctx.strokeText(f.text,f.x,f.y-pr*46);
    ctx.fillStyle=f.color;ctx.fillText(f.text,f.x,f.y-pr*46);
    ctx.restore();
  });
}
function burst(x,y,rgb,n){
  n=Math.round((n||14)*(graphicsQuality==="high"?1:0.45));
  for(var i=0;i<n;i++)particles.push({x:x,y:y,vx:(Math.random()-0.5)*2.4,vy:-Math.random()*1.4,
    r:3+Math.random()*5,rgb:rgb,born:nowMs,life:550+Math.random()*450});
}

/* ---- citizens & cars ---- */
var SHIRTS=["#e53935","#1e88e5","#43a047","#fb8c00","#8e24aa","#00acc1","#ec407a","#fdd835"];
var SKINS=["#ffcc9e","#e8a97e","#b97a56","#7c4a2d","#ffd9b3"];
function roadTiles(p){return Object.keys(p.grid).filter(function(k){return p.grid[k]==="road";})
  .map(function(k){var a=k.split(",");return{x:+a[0],y:+a[1]};});}
function syncCitizens(){
  var p=currentPlayer();if(!p)return;
  var m=metrics(p),want=Math.min(26,Math.round(m.pop/7));
  while(citizens.length<want)citizens.push({
    x:Math.random()*(GRID-1),y:Math.random()*(GRID-1),
    tx:Math.random()*(GRID-1),ty:Math.random()*(GRID-1),
    sp:0.008+Math.random()*0.012,shirt:SHIRTS[(Math.random()*SHIRTS.length)|0],
    skin:SKINS[(Math.random()*SKINS.length)|0],ph:Math.random()*6,kid:Math.random()<0.25});
  citizens.length=Math.min(citizens.length,want);
  var roads=roadTiles(p),wantCars=Math.min(6,Math.floor(roads.length/3));
  while(cars.length<wantCars&&roads.length){
    var r=roads[(Math.random()*roads.length)|0];
    cars.push({x:r.x,y:r.y,tx:r.x,ty:r.y,sp:0.03+Math.random()*0.02,
      color:SHIRTS[(Math.random()*SHIRTS.length)|0],dir:1});
  }
  cars.length=Math.min(cars.length,wantCars);
}
function updateCitizens(t){
  var p=currentPlayer();if(!p)return;
  var roads=roadTiles(p);
  citizens.forEach(function(cz){
    var dx=cz.tx-cz.x,dy=cz.ty-cz.y,d=Math.hypot(dx,dy);
    if(d<0.08){
      if(roads.length&&Math.random()<0.75){var r=roads[(Math.random()*roads.length)|0];
        cz.tx=r.x+(Math.random()-0.5)*0.5;cz.ty=r.y+(Math.random()-0.5)*0.5;}
      else{cz.tx=Math.random()*(GRID-1);cz.ty=Math.random()*(GRID-1);}
    }else{cz.x+=dx/d*cz.sp;cz.y+=dy/d*cz.sp;cz.moving=true;}
  });
}
function drawCitizens(t){
  var sorted=citizens.slice().sort(function(a,b){return iso(a.x,a.y).y-iso(b.x,b.y).y;});
  sorted.forEach(function(cz){
    var c=iso(cz.x,cz.y),s=tileW*(cz.kid?0.16:0.21);
    var step=Math.sin(t/110+cz.ph)*s*0.32;
    ctx.fillStyle="rgba(30,90,40,.25)";ctx.beginPath();
    ctx.ellipse(c.x,c.y+s*0.12,s*0.5,s*0.2,0,0,7);ctx.fill();
    /* legs */
    ctx.strokeStyle="#37474f";ctx.lineWidth=Math.max(2,s*0.24);ctx.lineCap="round";
    ctx.beginPath();ctx.moveTo(c.x,c.y-s*0.55);ctx.lineTo(c.x+step,c.y);
    ctx.moveTo(c.x,c.y-s*0.55);ctx.lineTo(c.x-step,c.y);ctx.stroke();
    /* body */
    ctx.fillStyle=cz.shirt;
    ctx.beginPath();ctx.ellipse(c.x,c.y-s*0.95,s*0.42,s*0.52,0,0,7);ctx.fill();
    /* arms */
    ctx.strokeStyle=cz.shirt;ctx.lineWidth=Math.max(2,s*0.2);
    ctx.beginPath();ctx.moveTo(c.x-s*0.35,c.y-s*1.05);ctx.lineTo(c.x-s*0.5,c.y-s*0.62+step*0.6);
    ctx.moveTo(c.x+s*0.35,c.y-s*1.05);ctx.lineTo(c.x+s*0.5,c.y-s*0.62-step*0.6);ctx.stroke();
    /* head + hair */
    ctx.fillStyle=cz.skin;ctx.beginPath();ctx.arc(c.x,c.y-s*1.72,s*0.4,0,7);ctx.fill();
    ctx.fillStyle="#3e2723";ctx.beginPath();ctx.arc(c.x,c.y-s*1.86,s*0.4,Math.PI*1.02,Math.PI*1.98);ctx.fill();
    ctx.fillStyle="#263238";
    ctx.beginPath();ctx.arc(c.x-s*0.14,c.y-s*1.7,s*0.05,0,7);ctx.fill();
    ctx.beginPath();ctx.arc(c.x+s*0.14,c.y-s*1.7,s*0.05,0,7);ctx.fill();
  });
}
function updateCars(t){
  var p=currentPlayer();if(!p)return;
  var roads=roadTiles(p);if(!roads.length)return;
  cars.forEach(function(car){
    var dx=car.tx-car.x,dy=car.ty-car.y,d=Math.hypot(dx,dy);
    if(d<0.06){
      var opts=roads.filter(function(r){return Math.abs(r.x-Math.round(car.x))+Math.abs(r.y-Math.round(car.y))===1;});
      var nxt=opts.length?opts[(Math.random()*opts.length)|0]:roads[(Math.random()*roads.length)|0];
      car.dir=(nxt.x-car.x)-(nxt.y-car.y)>=0?1:-1;
      car.tx=nxt.x;car.ty=nxt.y;
    }else{car.x+=dx/d*car.sp;car.y+=dy/d*car.sp;}
  });
}
function drawCars(t){
  cars.forEach(function(car){
    var c=iso(car.x,car.y),u=tileW*0.34,d=car.dir;
    ctx.fillStyle="rgba(0,0,0,.25)";ctx.beginPath();
    ctx.ellipse(c.x,c.y+u*0.16,u*0.95,u*0.3,0,0,7);ctx.fill();
    /* body */
    ctx.fillStyle=car.color;
    ctx.beginPath();
    ctx.moveTo(c.x-u,c.y);ctx.quadraticCurveTo(c.x-u,c.y-u*0.42,c.x-u*0.55,c.y-u*0.45);
    ctx.lineTo(c.x+u*0.6*d,c.y-u*0.45);ctx.quadraticCurveTo(c.x+u,c.y-u*0.4,c.x+u,c.y);
    ctx.quadraticCurveTo(c.x+u,c.y+u*0.22,c.x+u*0.7,c.y+u*0.22);
    ctx.lineTo(c.x-u*0.7,c.y+u*0.22);ctx.quadraticCurveTo(c.x-u,c.y+u*0.22,c.x-u,c.y);
    ctx.closePath();ctx.fill();
    /* cabin */
    ctx.fillStyle="#b3e5fc";
    ctx.beginPath();
    ctx.moveTo(c.x-u*0.45,c.y-u*0.45);ctx.quadraticCurveTo(c.x-u*0.3,c.y-u*0.85,c.x,c.y-u*0.85);
    ctx.quadraticCurveTo(c.x+u*0.35,c.y-u*0.85,c.x+u*0.5,c.y-u*0.45);ctx.closePath();ctx.fill();
    /* wheels */
    ctx.fillStyle="#263238";
    [-0.6,0.6].forEach(function(wx){ctx.beginPath();ctx.arc(c.x+u*wx,c.y+u*0.22,u*0.2,0,7);ctx.fill();
      ctx.fillStyle="#eceff1";ctx.beginPath();ctx.arc(c.x+u*wx,c.y+u*0.22,u*0.09,0,7);ctx.fill();
      ctx.fillStyle="#263238";});
    ctx.fillStyle="#fff59d";ctx.beginPath();ctx.arc(c.x+u*0.95*d,c.y-u*0.14,u*0.09,0,7);ctx.fill();
  });
}
/* ================= UI ================= */
var ICONS={
  soundOn:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="#fff"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/><path d="M19 6a8.5 8.5 0 0 1 0 12"/></svg>',
  soundOff:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="#fff"/><path d="M16 9l6 6M22 9l-6 6"/></svg>',
  pause:'<svg width="20" height="20" viewBox="0 0 24 24"><rect x="5" y="4" width="5" height="16" rx="1.5" fill="#fff"/><rect x="14" y="4" width="5" height="16" rx="1.5" fill="#fff"/></svg>',
  gear:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><circle cx="12" cy="12" r="3.1"/><path d="M12 3.4v2.6M12 18v2.6M3.4 12h2.6M18 12h2.6M5.9 5.9l1.9 1.9M16.2 16.2l1.9 1.9M18.1 5.9l-1.9 1.9M7.8 16.2l-1.9 1.9"/></svg>',
  hammer:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M14 4l6 6-3 3-6-6z" fill="currentColor"/><path d="M11 9L4 16a2.1 2.1 0 1 0 3 3l7-7"/></svg>',
  undo:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M8 5L4 9l4 4"/><path d="M4 9h9a6 6 0 0 1 0 12h-3"/></svg>'
};
function avatarSVG(color,robot){
  if(robot)return '<svg viewBox="0 0 48 48" width="100%" height="100%"><rect width="48" height="48" fill="#cfd8dc"/>'
    +'<rect x="11" y="13" width="26" height="22" rx="6" fill="#78909c"/>'
    +'<circle cx="19" cy="23" r="3.2" fill="#7dff9a"/><circle cx="29" cy="23" r="3.2" fill="#7dff9a"/>'
    +'<rect x="19" y="29.5" width="10" height="3" rx="1.5" fill="#eceff1"/>'
    +'<path d="M24 13V6" stroke="#78909c" stroke-width="3"/><circle cx="24" cy="5" r="3" fill="#ef5350"/>'
    +'<path d="M8 48c1-8 8-12 16-12s15 4 16 12z" fill="'+color+'"/></svg>';
  return '<svg viewBox="0 0 48 48" width="100%" height="100%"><rect width="48" height="48" fill="#ffe9b8"/>'
    +'<circle cx="24" cy="20" r="10" fill="#ffcc9e"/>'
    +'<path d="M13 19a11 11 0 0 1 22 0l-2-6a13 13 0 0 0-18 0z" fill="#3e2723"/>'
    +'<rect x="12" y="8" width="24" height="5" rx="2.5" fill="#ffb300"/>'
    +'<rect x="16" y="2.5" width="16" height="7" rx="3" fill="#ffb300"/>'
    +'<circle cx="20" cy="21" r="1.6" fill="#263238"/><circle cx="28" cy="21" r="1.6" fill="#263238"/>'
    +'<path d="M20 26q4 3.4 8 0" stroke="#b0563a" stroke-width="2" fill="none" stroke-linecap="round"/>'
    +'<path d="M6 48c1.5-9 9-13 18-13s16.5 4 18 13z" fill="'+color+'"/>'
    +'<path d="M21 36h6l-3 5z" fill="#fff"/></svg>';
}
var toastTimer=null;
function toast(msg){
  var el=$("toast");el.textContent=msg;el.classList.add("show");
  clearTimeout(toastTimer);toastTimer=setTimeout(function(){el.classList.remove("show");},1900);
}
var CAT_ICONS={
  basic:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 21L10 3M18 21L14 3M12 18v-2.4M12 12.6V10M12 7.2V5"/></svg>',
  homes:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11l8-7 8 7M6.5 9.5V20h11V9.5M10 20v-5h4v5"/></svg>',
  work:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="3.5" y="8" width="17" height="11" rx="2.5"/><path d="M9 8V6a3 3 0 0 1 6 0v2M3.5 13h17"/></svg>',
  care:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 2.6V11c0 4.6-3 8.2-7 10-4-1.8-7-5.4-7-10V5.6z"/><path d="M12 8v6M9 11h6"/></svg>',
  fun:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21v-6M12 15c-4 0-6.5-2.6-6.5-6C9 9 11 10.6 12 13c1-2.4 3-4 6.5-4 0 3.4-2.5 6-6.5 6zM12 13V4"/></svg>',
  power:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13 2L4.5 13.5H11L9.8 22 19 10h-6.5z"/></svg>'
};
function buildCats(){
  var wrap=$("cats");wrap.innerHTML="";
  CATS.forEach(function(cat){
    var b=document.createElement("button");
    b.className="cat"+(cat[0]===activeCat?" active":"");
    b.setAttribute("aria-label",cat[2]||cat[1]);
    b.title=cat[2]||cat[1];
    b.innerHTML=(CAT_ICONS[cat[0]]||"")+"<span>"+cat[1]+"</span>";
    b.onclick=function(){activeCat=cat[0];sndClick();buildCats();buildCards();};
    wrap.appendChild(b);
  });
}
function buildCards(){
  var wrap=$("cards");wrap.innerHTML="";
  var p=currentPlayer();
  ORDER.filter(function(t){return BUILDINGS[t].cat===activeCat;}).forEach(function(type){
    var b=BUILDINGS[type];
    var card=document.createElement("button");
    card.className="card"+(selected===type&&tool==="build"?" sel":"")+((p&&p.budget<b.cost)?" cant":"");
    card.setAttribute("aria-label",b.name+", costs "+money(b.cost)+", "+b.fx);
    var cv=document.createElement("canvas");
    cv.width=128;cv.height=96;card.appendChild(cv);
    var nm=document.createElement("div");nm.className="nm";nm.textContent=b.name;card.appendChild(nm);
    var co=document.createElement("div");co.className="cost";co.textContent=money(b.cost);card.appendChild(co);
    var fx=document.createElement("div");fx.className="fx";fx.textContent=b.fx;card.appendChild(fx);
    card.onclick=function(){
      selected=type;tool="build";sndClick();buildCards();refreshTools();
      toast(b.name+" — tap a plot to build ("+money(b.cost)+")");
    };
    wrap.appendChild(card);
    /* mini preview using the real building art */
    var c2=cv.getContext("2d");c2.setTransform(2,0,0,2,0,0);
    var keepW=tileW,keepH=tileH;tileW=52;tileH=26;
    if(type==="road"){
      var pts=[[32,14],[58,27],[32,40],[6,27]];
      poly(c2,pts,"#4a5560");
      c2.strokeStyle="#ffd93b";c2.lineWidth=2.4;c2.setLineDash([5,4]);
      c2.beginPath();c2.moveTo(10,27);c2.lineTo(54,27);c2.stroke();c2.setLineDash([]);
    }else{
      poly(c2,[[32,16],[58,29],[32,42],[6,29]],"#79c95e");
      drawBuilding(c2,type,32,type==="office"||type==="apartment"?34:32,600,1);
    }
    tileW=keepW;tileH=keepH;
  });
  if(activeCat==="basic"){
    var hint=document.createElement("div");
    hint.className="card hintTile";
    hint.innerHTML="<b>Mayor's road rule</b><span>Buildings touching a road earn connection points — run roads past homes, jobs, school and hospital.</span>";
    wrap.appendChild(hint);
  }
}
function refreshTools(){
  var d=$("demolishBtn"),u=$("undoBtn");
  d.innerHTML=ICONS.hammer+"<span>Demolish</span>";
  d.className="tool"+(tool==="demolish"?" sel":"");
  u.innerHTML=ICONS.undo+"<span>Undo</span>";
  u.disabled=!undoStack.length||phase!=="build";
  d.disabled=phase!=="build";
}
/* ---- Dismissible stage overlays: tap the Mayor tip / goal chips to hide
        them for a clear building screen; a small pill brings each back.
        Once hidden they stay hidden (across turns) until the player taps
        the pill — they never pop back on their own mid-game. ---- */
var objectivesHidden=false, advisorHidden=false;
function applyStageOverlays(){
  var inGame=(phase==="build"||phase==="ai"||phase==="view");
  $("objectives").style.display=objectivesHidden?"none":"";
  $("showObjectivesBtn").hidden=!(objectivesHidden&&inGame);
  var advisorAllowed=(phase!=="view"&&phase!=="results");
  $("advisor").style.display=(advisorHidden||!advisorAllowed)?"none":"";
  $("showAdvisorBtn").hidden=!(advisorHidden&&(phase==="build"||phase==="ai"));
}
function hideObjectives(){objectivesHidden=true;sndClick();applyStageOverlays();
  toast("Goals hidden — tap ✓ Goals to bring them back");}
function hideAdvisor(){advisorHidden=true;sndClick();applyStageOverlays();
  toast("Tip hidden — tap Mayor tip to bring it back");}
$("objectives").onclick=hideObjectives;
$("advisor").onclick=hideAdvisor;
$("showObjectivesBtn").onclick=function(){objectivesHidden=false;sndClick();applyStageOverlays();};
$("showAdvisorBtn").onclick=function(){advisorHidden=false;sndClick();applyStageOverlays();};
[$("objectives"),$("advisor")].forEach(function(el){
  el.addEventListener("keydown",function(e){
    if(e.key==="Enter"||e.key===" "){e.preventDefault();el.click();}
  });
});
function refreshHUD(){
  var p=currentPlayer();if(!p)return;
  $("townName").textContent=p.name;
  $("playerLabel").textContent=p.label;
  $("avatar").innerHTML=p.robot?avatarSVG(p.color,true):'<img src="assets/images/advisor.svg" alt="">';
  $("budgetVal").textContent=money(p.budget);
  $("budgetChip").className="chip"+(p.budget<180?" low":"");
  var s=scoreTown(p),m=s.m;
  $("scoreVal").textContent=s.total;
  if(phase==="build"&&current===0&&record.high>0&&s.total>record.high&&!beatBestShown){
    beatBestShown=true;sndCoin();
    toast("★ Past your high score of "+record.high+" — keep going!");
  }
  var mm=Math.floor(Math.max(0,timeLeft)/60),ss=Math.floor(Math.max(0,timeLeft)%60);
  $("timerVal").textContent=mm+":"+(ss<10?"0":"")+ss;
  $("timerChip").className="chip"+(phase==="build"&&timeLeft<=30?" danger":"");
  var meters=[
    ["People",m.pop,"",'<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.4" fill="#5fd8ff"/><path d="M2.8 20c.7-3.6 3.1-5.4 6.2-5.4s5.5 1.8 6.2 5.4z" fill="#2e9be6"/><circle cx="17" cy="9" r="2.8" fill="#ffb3b0"/><path d="M15.8 14.8c2.7.2 4.7 1.9 5.4 5.2h-6.4c-.2-2.2.2-3.9 1-5.2z" fill="#e5397a"/></svg>'],
    ["Jobs",m.jobs,m.pop>0&&m.jobs<m.pop*0.35?"bad":(m.jobs>0?"good":""),'<svg viewBox="0 0 24 24"><rect x="3" y="8" width="18" height="11.5" rx="2.6" fill="#b07a3f"/><path d="M9 8V6.2A2.7 2.7 0 0 1 11.7 3.5h.6A2.7 2.7 0 0 1 15 6.2V8" fill="none" stroke="#8a5a2b" stroke-width="2.4"/><rect x="3" y="12.4" width="18" height="2.2" fill="#8a5a2b"/><rect x="10.2" y="11.4" width="3.6" height="4" rx="1" fill="#ffd34d"/></svg>'],
    ["Power",m.powerGen+"/"+m.powerUse,m.powerGen<m.powerUse?"bad":"good",'<svg viewBox="0 0 24 24"><path d="M13 2L4.5 13.5H11L9.8 22 19 10h-6.5z" fill="#ffd34d" stroke="#e8a81c" stroke-width="1.2" stroke-linejoin="round"/></svg>'],
    ["Water",m.waterGen+"/"+m.waterUse,m.waterGen<m.waterUse?"bad":"good",'<svg viewBox="0 0 24 24"><path d="M12 2.8c3.4 4.4 6.4 8.3 6.4 12a6.4 6.4 0 1 1-12.8 0c0-3.7 3-7.6 6.4-12z" fill="#35b6e8"/><ellipse cx="9.6" cy="14.6" rx="1.7" ry="2.6" fill="#b3e5fc" transform="rotate(-18 9.6 14.6)"/></svg>'],
    ["Happy",m.pop?m.happiness+"%":"—",m.pop&&m.happiness>=65?"good":(m.pop&&m.happiness<40?"bad":""),'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5" fill="#ffd34d" stroke="#e8a81c" stroke-width="1.6"/><circle cx="8.6" cy="10" r="1.5" fill="#5d4210"/><circle cx="15.4" cy="10" r="1.5" fill="#5d4210"/><path d="M7.5 14.2c1.2 2 2.8 3 4.5 3s3.3-1 4.5-3" fill="none" stroke="#5d4210" stroke-width="2" stroke-linecap="round"/></svg>']
  ];
  $("meters").innerHTML=meters.map(function(x){
    return '<div class="meter '+x[2]+'">'+x[3]+'<small>'+x[0]+"</small><b>"+x[1]+"</b></div>";}).join("");
  var objs=[
    ["Homes",m.pop>0],["Jobs",m.pop>0&&m.jobs>=m.pop*0.4],
    ["School",!!m.services.school],["Hospital",!!m.services.hospital],
    ["Police",!!m.services.police],["Fire",!!m.services.fire],
    ["Power",m.buildings>0&&m.powerGen>=m.powerUse],
    ["Water",m.buildings>0&&m.waterGen>=m.waterUse],
    ["Park",m.green>=1],["Roads",m.connectable>0&&m.connected/m.connectable>=0.7]
  ];
  var OBJ_ICONS={
    Homes:'<svg viewBox="0 0 24 24"><path d="M4 11.5L12 4l8 7.5" fill="none" stroke="#e05252" stroke-width="2.6" stroke-linecap="round"/><path d="M6.5 10v9h11v-9" fill="#ffe0b2" stroke="#b07a3f" stroke-width="1.6"/></svg>',
    Jobs:'<svg viewBox="0 0 24 24"><rect x="3.5" y="8.5" width="17" height="10.5" rx="2.4" fill="#b07a3f"/><rect x="10.2" y="12" width="3.6" height="3.6" rx="1" fill="#ffd34d"/></svg>',
    School:'<svg viewBox="0 0 24 24"><path d="M12 5L2.5 9.5 12 14l9.5-4.5z" fill="#37474f"/><path d="M6.5 11.8V17c0 1.8 11 1.8 11 0v-5.2l-5.5 2.6z" fill="#546e7a"/><path d="M21.5 9.5V16" stroke="#e8a81c" stroke-width="2.2" stroke-linecap="round"/></svg>',
    Hospital:'<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="3" fill="#fff" stroke="#cfd8dc" stroke-width="1.6"/><path d="M12 7.5v9M7.5 12h9" stroke="#e53935" stroke-width="3.4" stroke-linecap="round"/></svg>',
    Police:'<svg viewBox="0 0 24 24"><path d="M12 2.8l7.5 2.8v5.6c0 4.8-3.2 8.6-7.5 10.5C7.7 19.8 4.5 16 4.5 11.2V5.6z" fill="#1565c0"/><path d="M12 6.6l1.5 3.1 3.4.4-2.5 2.4.7 3.4L12 14.2l-3.1 1.7.7-3.4-2.5-2.4 3.4-.4z" fill="#ffd34d"/></svg>',
    Fire:'<svg viewBox="0 0 24 24"><path d="M12 2.5c1 3.8 5.5 6.2 5.5 11a5.5 5.5 0 1 1-11 0c0-2.6 1.4-4.4 2.8-6.2.4 1.4 1.2 2.4 2.4 3C11.4 7.4 11.4 4.8 12 2.5z" fill="#fb8c00"/><path d="M12 21.5a3.2 3.2 0 0 1-3.2-3.2c0-2.2 1.8-3.4 3.2-5.4 1.4 2 3.2 3.2 3.2 5.4A3.2 3.2 0 0 1 12 21.5z" fill="#ffd34d"/></svg>',
    Power:'<svg viewBox="0 0 24 24"><path d="M13 2L4.5 13.5H11L9.8 22 19 10h-6.5z" fill="#f5b81e"/></svg>',
    Water:'<svg viewBox="0 0 24 24"><path d="M12 2.8c3.4 4.4 6.4 8.3 6.4 12a6.4 6.4 0 1 1-12.8 0c0-3.7 3-7.6 6.4-12z" fill="#35b6e8"/></svg>',
    Park:'<svg viewBox="0 0 24 24"><path d="M12 21v-5" stroke="#6d4c41" stroke-width="2.6" stroke-linecap="round"/><circle cx="12" cy="9" r="6.4" fill="#43a047"/><circle cx="8.6" cy="6.6" r="2.6" fill="#66bb6a"/></svg>',
    Roads:'<svg viewBox="0 0 24 24"><path d="M5.5 21L10 3h4l4.5 18z" fill="#4a5560"/><path d="M12 18.4v-2.6M12 12.8V10M12 7.4V5.2" stroke="#ffd93b" stroke-width="2" stroke-linecap="round"/></svg>'
  };
  $("objectives").innerHTML=objs.map(function(o){
    return '<span class="obj'+(o[1]?" done":"")+'">'+(OBJ_ICONS[o[0]]||"")+(o[1]?"✓ ":"")+o[0]+"</span>";}).join("");
  $("advisor").innerHTML=phase==="ai"
    ?"<b>Mayor Robo</b> is building the rival town… watch and learn!"
    :advisorTip(p);
  applyStageOverlays();
  var duckNow=(phase==="build"||phase==="ai")?0.62:1;
  if(musicStarted&&duckNow!==lastDuck)applyMusicVolume();
  $("finishBtn").style.display=(phase==="build"||phase==="ai")?"":"none";
  if(phase==="ai")$("finishBtn").textContent="Skip ⏭";
  $("pauseBtn").style.display=(phase==="build")?"":"none";
  buildCards();refreshTools();
}

/* ================= BUILD ACTIONS ================= */
function canPlace(x,y){
  var p=currentPlayer();if(!p||phase!=="build")return false;
  if(tool==="demolish")return !!p.grid[key(x,y)];
  return !p.grid[key(x,y)]&&p.budget>=BUILDINGS[selected].cost;
}
function placeAt(x,y,byAI){
  var p=currentPlayer(),k=key(x,y);
  if(tool==="demolish"&&!byAI){
    var old=p.grid[k];if(!old)return;
    var refund=Math.round(BUILDINGS[old].cost/2);
    undoStack.push({k:k,type:old,action:"demolish",amount:refund});
    delete p.grid[k];p.budget+=refund;p.spent-=refund;
    var c=iso(x,y);burst(c.x,c.y,"190,170,150",16);
    floaters.push({x:c.x,y:c.y-tileH,text:"+"+money(refund),color:"#a5ff9e",born:nowMs});
    sndCoin();syncCitizens();refreshHUD();
    return;
  }
  var type=byAI?byAI:selected,b=BUILDINGS[type];
  if(p.grid[k]){if(!byAI){sndError();toast("That plot is taken!");}return false;}
  if(p.budget<b.cost){if(!byAI){sndError();toast("Not enough budget for "+b.name+" ("+money(b.cost)+")");}return false;}
  p.grid[k]=type;p.budget-=b.cost;p.spent+=b.cost;
  if(!byAI)undoStack.push({k:k,type:type,action:"build",amount:b.cost});
  buildAnim[k]=nowMs;
  var c2=iso(x,y);
  burst(c2.x,c2.y,"255,220,120",type==="road"?6:16);
  if(type!=="road")floaters.push({x:c2.x,y:c2.y-tileH*1.6,text:"-"+money(b.cost),color:"#ffe082",born:nowMs});
  sndPlace();
  if(!byAI)buzz(12);
  if(b.pop)sndCoin();
  syncCitizens();refreshHUD();
  return true;
}
function undo(){
  var p=currentPlayer(),h=undoStack.pop();if(!h)return;
  if(h.action==="build"){delete p.grid[h.k];p.budget+=h.amount;p.spent-=h.amount;}
  else{p.grid[h.k]=h.type;p.budget-=h.amount;p.spent+=h.amount;buildAnim[h.k]=nowMs;}
  sndClick();syncCitizens();refreshHUD();
}

/* ================= GAME FLOW ================= */
function startGame(){
  mode=$("modeAI").classList.contains("sel")?"ai":"2p";
  difficulty=$("diffSel").value;
  buildSeconds=parseInt($("timeSel").value,10);
  var n1=$("name1").value.trim()||"Sunrise Town";
  var n2=$("name2").value.trim()||(mode==="ai"?"Robo Town":"Moonlight Town");
  players=[newPlayer(n1,"Player 1","#1565c0"),newPlayer(n2,mode==="ai"?"Mayor Robo":"Player 2","#c62828")];
  players[1].robot=(mode==="ai");
  matchCounted=false;beatBestShown=false;lastMatchInfo=null;
  $("menu").classList.remove("show");
  beginTurn(0);
}
function beginTurn(idx){
  current=idx;phase="build";timeLeft=buildSeconds;paused=false;
  undoStack=[];citizens=[];cars=[];particles=[];floaters=[];buildAnim={};
  finishArmed=false;$("finishBtn").textContent="Finish ✓";$("finishBtn").className="";
  selected="road";activeCat="basic";tool="build";
  resetView(true);
  buildCats();resize();syncCitizens();refreshHUD();
  toast(players[idx].name+" — build your town!");
  beep(660,0.15,"triangle",0.12);beep(880,0.2,"triangle",0.12,0.14);
}
function endTurn(){
  if(phase!=="build")return;
  sndWin();
  if(current===0){
    if(mode==="ai"){
      phase="ai";current=1;
      undoStack=[];citizens=[];cars=[];buildAnim={};
      refreshHUD();
      toast("Your town is done! Mayor Robo builds now…");
      setTimeout(startAI,1100);
    }else{
      phase="pass";
      $("passTitle").textContent=players[0].name+" is finished!";
      var s=scoreTown(players[0]);
      $("passText").innerHTML="Score so far: <b>"+s.total+"</b> points.<br><br>Pass the phone to <b>Player 2</b>.<br>"+
        escapeHtml(players[1].name)+" gets the same big land, the same <b>$1,500,000</b> and the same time. Best practical town wins!";
      $("pass").classList.add("show");
    }
  }else{
    showResults();
  }
}
function showResults(){
  phase="results";current=0;
  var a=scoreTown(players[0]),b=scoreTown(players[1]);
  var winner=a.total===b.total?-1:(a.total>b.total?0:1);
  $("winnerText").textContent=winner<0?"It's a draw!":players[winner].name+" wins!";
  $("winnerSub").textContent=winner<0?"Two equally practical towns":
    (mode==="ai"?(winner===0?"You beat Mayor Robo — champion Mayor!":"Mayor Robo wins this time. Rematch?")
                :"Best practical town — champion Mayor!");
  function vsCard(el,p,s,win){
    el.className="vsCard"+(win?" win":"");
    el.innerHTML='<div class="vt">'+escapeHtml(p.name)+'</div><div class="vs">'+s.total+'</div>'+
      '<div class="vp">'+s.m.pop+" people · "+s.m.jobs+" jobs · "+(s.m.pop?s.m.happiness+"% happy":"")+
      "<br>Spent "+money(p.spent)+" of "+money(BUDGET)+"</div>";
  }
  vsCard($("vsA"),players[0],a,winner===0);
  vsCard($("vsB"),players[1],b,winner===1);
  var maxes={"Housing":180,"Jobs":170,"Happiness":160,"Services":140,"Power & Water":100,"Green & Roads":120,"Economy":130};
  $("bars").innerHTML=Object.keys(maxes).map(function(k){
    var va=a.parts[k]/maxes[k]*50,vb=b.parts[k]/maxes[k]*50;
    return '<div class="barRow"><div class="bl"><span>'+a.parts[k]+'</span><span>'+k+
      '</span><span>'+b.parts[k]+'</span></div><div class="barTrack">'+
      '<div class="barFill a" style="width:'+va+'%"></div>'+
      '<div class="barFill b" style="width:'+vb+'%"></div></div></div>';
  }).join("");
  var na=judgeNotes(players[0]),nb=judgeNotes(players[1]);
  $("judgeText").innerHTML="<b>Judges' report:</b> "+escapeHtml(players[0].name)+" has "+
    (na.length?na.join(", "):"a very empty plot")+". "+escapeHtml(players[1].name)+" has "+
    (nb.length?nb.join(", "):"a very empty plot")+".";
  $("viewA").textContent="View "+players[0].name;
  $("viewB").textContent="View "+players[1].name;
  var info=recordMatch(winner,a,b);
  var starHtml="";
  for(var si=0;si<3;si++)starHtml+='<span'+(si<info.stars?"":' class="off"')+'>★</span>';
  var line1='<span class="stars">'+starHtml+'</span> '+
    (info.isHigh?'<span class="newHigh">'+(info.firstHigh?"HIGH SCORE SET!":"NEW HIGH SCORE!")+'</span> · ':"")+
    "+"+info.xp+" XP"+(info.levelUp?' · <span class="newHigh">LEVEL UP — '+escapeHtml(rankInfo(record.xp).name)+"!</span>":"");
  var bits=["Games <b>"+record.games+"</b>","Won <b>"+record.wins+"</b>",
            "Best <b>"+record.high+"</b>"];
  if(record.streak>1)bits.push("Streak <b>"+record.streak+"</b>");
  if(info.challenge)bits.push("Challenge done: <b>"+escapeHtml(info.challenge)+"</b>");
  if(info.unlocked.length)bits.push("Unlocked: <b>"+info.unlocked.map(escapeHtml).join(", ")+"</b>");
  $("recordStrip").innerHTML='<span class="recLine">'+line1+'</span>'+
    '<span class="recSub2">'+bits.join(" · ")+'</span>';
  $("results").classList.add("show");
  refreshHUD();
  /* confetti */
  for(var i=0;i<5;i++)setTimeout(function(){
    burst(W*(0.2+Math.random()*0.6),H*0.3,["255,180,0","80,200,120","90,170,255","240,110,160"][i%4],26);
  },i*220);
  sndWin();
}
function escapeHtml(s){return s.replace(/[&<>"']/g,function(ch){
  return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch];});}

/* ================= AI RIVAL ================= */
function aiPlanBuild(){
  var plan=[],used={};
  function add(type,x,y){var k=key(x,y);if(used[k]||x<0||y<0||x>=GRID||y>=GRID)return;
    used[k]=1;plan.push({type:type,x:x,y:y});}
  /* road cross (hard/normal) or messy roads (easy) */
  var C=Math.floor(GRID/2);
  if(difficulty==="easy"){
    for(var i=1;i<GRID-1;i++)add("road",i,C);
    add("road",C,C-2);add("road",C,C-1);add("road",C,C+1);
  }else{
    for(var j=0;j<GRID;j++){add("road",j,C);add("road",C,j);}
  }
  var spots=[];
  for(var y=0;y<GRID;y++)for(var x=0;x<GRID;x++){
    if(used[key(x,y)])continue;
    var near=[[1,0],[-1,0],[0,1],[0,-1]].some(function(d){return used[key(x+d[0],y+d[1])];});
    spots.push({x:x,y:y,near:near,r:Math.random()});
  }
  spots.sort(function(a,b){return (b.near-a.near)||(a.r-b.r);});
  var wishlist;
  if(difficulty==="easy")
    wishlist=["house","house","shop","factory","apartment","stadium","house","restaurant","mall","park","office","villa","cinema","shop","apartment","villa","shop","park"];
  else if(difficulty==="normal")
    wishlist=["solar","water","apartment","apartment","house","house","shop","school","hospital","police","park","restaurant","house","cinema","fire","apartment","park","bank","fountain","villa"];
  else
    wishlist=["solar","solar","water","apartment","apartment","apartment","apartment","school","hospital","shop","police","fire","park","park","restaurant","cinema","hall","fountain","villa"];
  var budget=BUDGET-plan.reduce(function(s,p){return s+BUILDINGS[p.type].cost;},0);
  var si=0;
  wishlist.forEach(function(type){
    if(BUILDINGS[type].cost>budget)return;
    /* keep factory away from homes on hard */
    while(si<spots.length&&used[key(spots[si].x,spots[si].y)])si++;
    if(si>=spots.length)return;
    var s=spots[si++];
    budget-=BUILDINGS[type].cost;
    add(type,s.x,s.y);
  });
  /* spend leftovers on parks/fountains/houses */
  ["park","fountain","house","park","fountain","house","fountain"].forEach(function(type){
    if(BUILDINGS[type].cost>budget)return;
    while(si<spots.length&&used[key(spots[si].x,spots[si].y)])si++;
    if(si>=spots.length)return;
    var s=spots[si++];budget-=BUILDINGS[type].cost;add(type,s.x,s.y);
  });
  return plan;
}
function startAI(){
  aiPlan=aiPlanBuild();aiStep=0;
  timeLeft=buildSeconds;
  var speed=difficulty==="hard"?340:420;
  aiTimer=setInterval(function(){
    if(aiStep>=aiPlan.length){
      clearInterval(aiTimer);aiTimer=null;
      toast("Mayor Robo finished building!");
      setTimeout(showResults,900);
      return;
    }
    var step=aiPlan[aiStep++];
    placeAt(step.x,step.y,step.type);
    timeLeft=Math.max(0,buildSeconds*(1-aiStep/aiPlan.length));
    refreshHUD();
  },speed);
}

/* ================= EVENTS ================= */
function canvasPos(e){
  var r=canvas.getBoundingClientRect();
  var t=e.touches&&e.touches[0]?e.touches[0]:e;
  return{x:t.clientX-r.left,y:t.clientY-r.top};
}
/* ---- camera gestures: tap = build, drag = move, pinch = zoom, twist = rotate ---- */
var activePointers={},pointerCount=0,downPos=null,downTime=0,dragMoved=false,lastPos=null,pinchState=null;
function pointerList(){return Object.keys(activePointers).map(function(id){return activePointers[id];});}
function pinchInfo(){
  var ps=pointerList();if(ps.length<2)return null;
  var a=ps[0],b=ps[1];
  return{midX:(a.x+b.x)/2,midY:(a.y+b.y)/2,
         dist:Math.max(1,Math.hypot(b.x-a.x,b.y-a.y)),
         angle:Math.atan2(b.y-a.y,b.x-a.x)};
}
canvas.addEventListener("contextmenu",function(e){e.preventDefault();});
canvas.addEventListener("pointerdown",function(e){
  var pos=canvasPos(e);
  try{canvas.setPointerCapture(e.pointerId);}catch(err){}
  if(!activePointers[e.pointerId])pointerCount++;
  activePointers[e.pointerId]=pos;
  if(pointerCount>=2){
    dragMoved=true;hoverTile=null;
    pinchState=pinchInfo();
  }else{
    downPos=pos;lastPos=pos;downTime=Date.now();
    dragMoved=(e.button===2||e.button===1); /* right/middle drag only moves the camera */
    hoverTile=screenToTile(pos.x,pos.y);
  }
});
canvas.addEventListener("pointermove",function(e){
  var pos=canvasPos(e);
  if(activePointers[e.pointerId])activePointers[e.pointerId]=pos;
  if(pointerCount>=2&&pinchState){
    var now=pinchInfo();if(!now)return;
    panX+=now.midX-pinchState.midX;panY+=now.midY-pinchState.midY;
    tPanX=panX;tPanY=panY;clampPan();
    if(pinchState.dist>0)zoomAt(now.midX,now.midY,now.dist/pinchState.dist,true);
    var dAng=now.angle-pinchState.angle;
    while(dAng>Math.PI)dAng-=Math.PI*2;
    while(dAng<-Math.PI)dAng+=Math.PI*2;
    rotAngle+=dAng;targetRot=rotAngle; /* follows the twist, snaps to 90° on release */
    pinchState=now;hoverTile=null;
    return;
  }
  if(pointerCount===1&&downPos){
    if(Math.hypot(pos.x-downPos.x,pos.y-downPos.y)>9)dragMoved=true;
    if(dragMoved&&lastPos){
      panX+=pos.x-lastPos.x;panY+=pos.y-lastPos.y;
      tPanX=panX;tPanY=panY;clampPan();hoverTile=null;
    }else{
      hoverTile=screenToTile(pos.x,pos.y);
    }
    lastPos=pos;
    return;
  }
  hoverTile=screenToTile(pos.x,pos.y); /* mouse hover ghost */
});
function endPointer(e,cancelled){
  var pos=canvasPos(e);
  var wasPinching=pointerCount>=2;
  if(activePointers[e.pointerId]){delete activePointers[e.pointerId];pointerCount--;}
  if(wasPinching&&pointerCount<2){
    pinchState=null;
    targetRot=Math.round(rotAngle/(Math.PI/2))*(Math.PI/2); /* settle on a clean angle */
    dragMoved=true; /* the remaining finger must not build by accident */
    var rest=pointerList()[0];
    if(rest){downPos=rest;lastPos=rest;}
    return;
  }
  if(!cancelled&&!dragMoved&&downPos&&Date.now()-downTime<800&&phase==="build"&&!paused){
    var tile=screenToTile(pos.x,pos.y);
    if(tile){hoverTile=tile;placeAt(tile.x,tile.y);}
  }
  if(pointerCount===0){downPos=null;lastPos=null;dragMoved=false;}
}
canvas.addEventListener("pointerup",function(e){endPointer(e,false);});
canvas.addEventListener("pointercancel",function(e){endPointer(e,true);});
canvas.addEventListener("pointerleave",function(e){
  if(pointerCount===0)hoverTile=null;
});
canvas.addEventListener("wheel",function(e){
  e.preventDefault();
  var pos=canvasPos(e);
  zoomAt(pos.x,pos.y,Math.exp(-e.deltaY*0.0016),false);
},{passive:false});
$("zoomInBtn").onclick=function(){sndClick();zoomAt(W/2,H/2,1.35,false);};
$("zoomOutBtn").onclick=function(){sndClick();zoomAt(W/2,H/2,1/1.35,false);};
$("rotateLeftBtn").onclick=function(){sndClick();rotateView(-1);};
$("rotateRightBtn").onclick=function(){sndClick();rotateView(1);};
$("resetViewBtn").onclick=function(){sndClick();resetView(false);toast("View reset — whole town");};
$("demolishBtn").onclick=function(){
  tool=tool==="demolish"?"build":"demolish";sndClick();buildCards();refreshTools();
  if(tool==="demolish")toast("Demolish mode — tap a building (50% refund)");
};
$("undoBtn").onclick=undo;
$("finishBtn").onclick=function(){
  if(phase==="ai"){
    if(aiTimer){clearInterval(aiTimer);aiTimer=null;}
    while(aiStep<aiPlan.length){var st=aiPlan[aiStep++];placeAt(st.x,st.y,st.type);}
    toast("Mayor Robo finished building!");
    setTimeout(showResults,700);
    return;
  }
  if(phase!=="build")return;
  if(!finishArmed){
    finishArmed=true;this.textContent="Sure? Tap again";this.className="sure";
    setTimeout(function(){finishArmed=false;
      var b=$("finishBtn");b.textContent="Finish ✓";b.className="";},2600);
    return;
  }
  finishArmed=false;this.textContent="Finish ✓";this.className="";
  endTurn();
};
$("pauseBtn").onclick=function(){
  if(phase!=="build")return;paused=true;$("pauseOv").classList.add("show");sndClick();
};
$("resumeBtn").onclick=function(){paused=false;$("pauseOv").classList.remove("show");sndClick();};
$("quitBtn").onclick=function(){
  paused=false;$("pauseOv").classList.remove("show");phase="menu";
  showMenuScreen("home");
  $("menu").classList.add("show");
};
$("soundBtn").onclick=function(){
  soundOn=!soundOn;
  this.innerHTML=soundOn?ICONS.soundOn:ICONS.soundOff;
  applyMusicVolume();
  if(soundOn)sndClick();
  toast(soundOn?"Sound on":"All sound muted");
};

/* ================= SETTINGS PANEL ================= */
var settingsPausedGame=false;
function setSwitch(el,on){el.classList.toggle("on",!!on);el.setAttribute("aria-checked",on?"true":"false");}
function refreshSettingsUI(){
  setSwitch($("musicToggle"),musicOn);
  setSwitch($("sfxToggle"),sfxOn);
  setSwitch($("vibrateToggle"),vibrateOn);
  $("musicVol").value=Math.round(musicVol*100);
  $("musicVolVal").textContent=Math.round(musicVol*100)+"%";
  $("sfxVol").value=Math.round(sfxVol*100);
  $("sfxVolVal").textContent=Math.round(sfxVol*100)+"%";
  $("gfxHigh").classList.toggle("sel",graphicsQuality==="high");
  $("gfxBalanced").classList.toggle("sel",graphicsQuality==="balanced");
}
function openSettings(){
  sndClick();
  if(phase==="build"&&!paused){paused=true;settingsPausedGame=true;}
  refreshSettingsUI();
  $("settings").classList.add("show");
}
function closeSettings(){
  sndClick();
  $("settings").classList.remove("show");
  if(settingsPausedGame){paused=false;settingsPausedGame=false;}
}
$("settingsBtn").onclick=openSettings;
$("hudDotsBtn").onclick=openSettings;
$("modeDotsBtn").onclick=openSettings;
$("hudBackBtn").onclick=function(){
  sndClick();
  if(phase==="build"&&!paused){paused=true;$("pauseOv").classList.add("show");}
  else if(phase==="view"){$("viewBack").click();}
  else{phase="menu";showMenuScreen("home");$("menu").classList.add("show");}
};
$("menuSettingsBtn").onclick=function(){var btn=this;menuPress(btn,openSettings);};
$("pauseSettingsBtn").onclick=openSettings;
$("settingsCloseBtn").onclick=closeSettings;
$("settings").addEventListener("pointerdown",function(e){if(e.target===this)closeSettings();});
$("musicToggle").onclick=function(){
  musicOn=!musicOn;setSwitch(this,musicOn);
  if(musicOn&&!musicStarted)startMusic();else applyMusicVolume();
  sndClick();
};
$("musicVol").addEventListener("input",function(){
  musicVol=this.value/100;$("musicVolVal").textContent=this.value+"%";
  if(musicVol>0&&musicOn&&!musicStarted)startMusic();else applyMusicVolume();
});
$("sfxToggle").onclick=function(){
  sfxOn=!sfxOn;setSwitch(this,sfxOn);sndClick();
};
$("sfxVol").addEventListener("input",function(){
  sfxVol=this.value/100;$("sfxVolVal").textContent=this.value+"%";
});
$("sfxVol").addEventListener("change",function(){sndCoin();});
$("vibrateToggle").onclick=function(){
  vibrateOn=!vibrateOn;setSwitch(this,vibrateOn);sndClick();buzz(25);
};
function setGraphics(q){
  graphicsQuality=q;refreshSettingsUI();resize();sndClick();
  toast(q==="high"?"Graphics: High":"Graphics: Balanced — smoother");
}
$("gfxHigh").onclick=function(){setGraphics("high");};
$("gfxBalanced").onclick=function(){setGraphics("balanced");};

/* ================= NEXORA SPLASH / OPENING ================= */
var splashDone=false,splashStart=Date.now(),splashTimer=null;
(function runSplash(){
  /* Stage 1: NEXORA AI text on black. Stage 2: small nai logo on black.
     Then the menu opens by itself; a tap skips straight there (and starts music). */
  var progress=0;
  splashTimer=setInterval(function(){
    progress=Math.min(100,progress+0.92+Math.random()*0.38); /* ~5s total: 2.5s per splash page */
    $("loadFill").style.width=progress+"%";
    if(progress>=100){
      clearInterval(splashTimer);splashTimer=null;
      $("tapStart").classList.add("ready");
      dismissSplash();
    }
  },55);
})();
function dismissSplash(){
  if(splashDone)return;
  splashDone=true;
  if(splashTimer){clearInterval(splashTimer);splashTimer=null;}
  var sp=$("splash");
  sp.classList.add("leave");
  setTimeout(function(){if(sp.parentNode)sp.parentNode.removeChild(sp);resize();},650);
  try{
    ensureAudio();    /* the tap is the user gesture browsers need for audio */
    sndLogo();
    startMusic();     /* light background music from the moment the game opens */
  }catch(e){}
}
$("splash").addEventListener("pointerdown",dismissSplash);
$("splash").addEventListener("click",dismissSplash);
$("tapStart").addEventListener("click",dismissSplash);
document.addEventListener("pointerdown",function(){
  if(!splashDone&&$("splash"))dismissSplash(); /* any first tap opens the game + starts music */
  else if(splashDone&&!musicStarted&&musicOn)startMusic(); /* music on first tap if splash auto-opened */
},true);

/* ================= MAIN MENU SCREENS ================= */
function showMenuScreen(which){
  $("menuHome").classList.toggle("show",which==="home");
  $("menuPlay").classList.toggle("show",which==="play");
  if(which==="home"){ /* replay the options sliding in */
    var opts=document.querySelectorAll(".menuOpt");
    opts.forEach(function(o){o.style.animation="none";});
    void $("menuHome").offsetWidth;
    opts.forEach(function(o){o.style.animation="";});
  }
}
var menuToastTimer=null;
function menuToast(msg){
  var el=$("menuToast");el.textContent=msg;el.classList.add("show");
  clearTimeout(menuToastTimer);
  menuToastTimer=setTimeout(function(){el.classList.remove("show");},2200);
}
/* pressed option dips/slides first, then the action runs — a visible reaction */
function menuPress(btn,fn){
  btn.classList.add("clicked");buzz(14);
  setTimeout(function(){btn.classList.remove("clicked");fn();},240);
}
$("playBtn").onclick=function(){
  var btn=this;sndCoin();
  menuPress(btn,function(){$("modeAI").click();showMenuScreen("play");});
};
$("multiBtn").onclick=function(){
  var btn=this;sndCoin();
  menuPress(btn,function(){$("mode2P").click();showMenuScreen("play");});
};
$("onlineHomeBtn").onclick=function(){
  var btn=this;sndClick();
  menuPress(btn,function(){menuToast("Online multiplayer — coming soon!");});
};
$("quitHomeBtn").onclick=function(){
  var btn=this;sndClick();
  menuPress(btn,function(){$("quitScreen").classList.add("show");});
};
$("quitBackBtn").onclick=function(){
  sndCoin();$("quitScreen").classList.remove("show");showMenuScreen("home");
};
$("menuBackBtn").onclick=function(){sndClick();showMenuScreen("home");};
$("modeOnline").onclick=function(){
  sndClick();buzz(20);
  menuToast("Online multiplayer — coming soon!");
};
$("splash").addEventListener("keydown",function(e){
  if(e.key==="Enter"||e.key===" "){e.preventDefault();dismissSplash();}
});
$("modeAI").onclick=function(){
  this.classList.add("sel");$("mode2P").classList.remove("sel");
  $("diffField").style.display="";$("name2Label").textContent="Rival town";
  if($("name2").value==="Moonlight Town")$("name2").value="Robo Town";
  sndClick();
};
$("mode2P").onclick=function(){
  this.classList.add("sel");$("modeAI").classList.remove("sel");
  $("diffField").style.display="none";$("name2Label").textContent="Player 2 town";
  if($("name2").value==="Robo Town")$("name2").value="Moonlight Town";
  sndClick();
};
$("startBtn").onclick=function(){sndCoin();startGame();};
$("passBtn").onclick=function(){
  $("pass").classList.remove("show");beginTurn(1);
};
$("againBtn").onclick=function(){
  $("results").classList.remove("show");$("viewBack").style.display="none";
  startGame();
};
$("menuBtn").onclick=function(){
  $("results").classList.remove("show");$("viewBack").style.display="none";
  phase="menu";showMenuScreen("home");$("menu").classList.add("show");
};
$("recordBtn").onclick=function(){var btn=this;menuPress(btn,openRecord);};
$("recordStrip").onclick=openRecord;
$("recordCloseBtn").onclick=closeRecord;
$("record").addEventListener("pointerdown",function(e){if(e.target===this)closeRecord();});
var resetArmed=false,resetTimer=null;
$("recordResetBtn").onclick=function(){
  if(!resetArmed){
    resetArmed=true;this.textContent="Sure? Tap again";this.className="sure";
    var btn=this;
    resetTimer=setTimeout(function(){resetArmed=false;btn.textContent="Reset";btn.className="";},2600);
    return;
  }
  clearTimeout(resetTimer);resetArmed=false;
  this.textContent="Reset";this.className="";
  record=freshRecord();saveRecord();refreshRecordUI();sndClick();
  menuToast("Mayor Record reset — fresh start!");
};
function viewTown(idx){
  current=idx;phase="view";
  resetView(false);
  citizens=[];cars=[];syncCitizens();
  $("results").classList.remove("show");
  $("viewBack").style.display="block";
  refreshHUD();
  toast(players[idx].name+" — score "+scoreTown(players[idx]).total);
}
$("viewA").onclick=function(){viewTown(0);};
$("viewB").onclick=function(){viewTown(1);};
$("viewBack").onclick=function(){
  this.style.display="none";phase="results";current=0;refreshHUD();
  $("results").classList.add("show");
};
document.addEventListener("keydown",function(e){
  var tag=(e.target&&e.target.tagName)||"";
  if(e.key==="Escape"&&$("record").classList.contains("show")){closeRecord();return;}
  if(e.key==="Escape"&&$("settings").classList.contains("show")){closeSettings();return;}
  if(tag==="INPUT"||tag==="SELECT"||tag==="TEXTAREA")return;
  if(phase==="build"||phase==="ai"||phase==="view"){
    if(e.key==="+"||e.key==="="){zoomAt(W/2,H/2,1.3,false);return;}
    if(e.key==="-"||e.key==="_"){zoomAt(W/2,H/2,1/1.3,false);return;}
    if(e.key==="q"||e.key==="Q"){rotateView(-1);return;}
    if(e.key==="e"||e.key==="E"){rotateView(1);return;}
    if(e.key==="0"){resetView(false);return;}
  }
  if(phase!=="build")return;
  if(e.key==="z"&&(e.ctrlKey||e.metaKey)){e.preventDefault();undo();}
  if(e.key==="Escape")$("pauseBtn").click();
});

/* ================= LOOP / INIT ================= */
var lastFrame=0;
function loop(t){
  requestAnimationFrame(loop);
  var dt=Math.min(0.1,(t-lastFrame)/1000||0);lastFrame=t;
  if(phase==="build"&&!paused){
    timeLeft-=dt;
    var sec=Math.ceil(timeLeft);
    if(sec!==lastTickSec){
      lastTickSec=sec;
      if(sec<=10&&sec>0)sndTick();
      if(sec===60)toast("1 minute left, Mayor!");
      if(sec===30)toast("30 seconds left!");
      refreshHUD();
    }
    if(timeLeft<=0){timeLeft=0;toast("Time up!");endTurn();}
  }
  updateView(dt);
  drawScene(t);
}
players=[newPlayer("Sunrise Town","Player 1","#1565c0")];
$("soundBtn").innerHTML=ICONS.soundOn;
$("pauseBtn").innerHTML=ICONS.pause;
$("settingsBtn").innerHTML=ICONS.gear;
refreshSettingsUI();refreshRecordUI();
buildCats();resize();refreshHUD();
requestAnimationFrame(loop);
setTimeout(resize,60);
