'use strict';
const $ = id=>document.getElementById(id);
const on = (id,fn)=>$(id).addEventListener('click',fn);
function el(tag, str, cls){
  const node=document.createElement(tag);
  if(str!=null)node.textContent=str;
  if(cls)node.className=cls;
  return node;
}
const KEY='pairroom.word_counts.v1';
const starter=$('code').value;
const opening='Hi, I’m Maya. Let’s walk through the example before you code. How would you make sure “Hi,” and “hi” count as the same word?';
const standard=[
  {input:'Hi, hi there!',expected:{hi:2,there:1}},
  {input:'cat dog cat',expected:{cat:2,dog:1}},
  {input:'GO Go go',expected:{go:3}},
  {input:'red,blue!red',expected:{red:2,blue:1}},
  {input:'   sun   moon  ',expected:{sun:1,moon:1}},
  {input:'',expected:{}}
];
const initial=()=>({source:starter,custom:[],turns:[{from:'maya',text:opening}],hint:0,ms:0,phase:0,attempts:0,draft:'',autostart:true});
let state=initial();
try{const stored=JSON.parse(localStorage.getItem(KEY));if(stored&&typeof stored.source==='string'&&stored.turns?.length)state={...state,...stored};}catch{}
let cases=[...standard,...state.custom], result=null, started=null, editor, loaded=false, worker, pending=null,
    watchdog, saveDelay, noticeDelay, marker=null, currentVersion='', speaking=null, initTimer, pausedByDialog=false;
const elapsed=()=>state.ms+(started===null?0:(performance.now()-started));
function save(){
  clearTimeout(saveDelay);
  try{
    localStorage.setItem(KEY,JSON.stringify({...state,ms:elapsed()}));
    $('saved').textContent='Saved locally';
  }catch{$('saved').textContent='Session only';}
}
function notice(msg){
  clearTimeout(noticeDelay);$('toast').textContent=msg;$('toast').hidden=false;
  noticeDelay=setTimeout(()=>$('toast').hidden=true,3500);
}
function stamp(ms){
  const seconds=Math.floor(ms/1000);
  return [Math.floor(seconds/60),seconds%60].map(n=>String(n).padStart(2,'0')).join(':');
}
function updateTime(){
  $('clock').textContent=stamp(elapsed());
  const ticking=started!==null;
  $('timer').classList.toggle('active',ticking);
  $('timerIcon').setAttribute('href',ticking?'#i-pause':'#i-play');
  $('timer').title=ticking?'Pause timer':'Start timer';
  $('timer').setAttribute('aria-label',$('timer').title+' at '+$('clock').textContent);
}
function play(){if(started===null){started=performance.now();updateTime();}}
function pause(){state.ms=elapsed();started=null;updateTime();save();}
function engage(){if(state.autostart)play();}
on('timer',()=>{
  if(started===null){state.autostart=true;play();}else{state.autostart=false;pause();}
});
updateTime();setInterval(()=>{if(started!==null)updateTime();},1000);
window.addEventListener('pagehide',()=>{pause();silence();});
document.addEventListener('visibilitychange',()=>{if(document.hidden)save();});
function drawMessage(turn){
  const m=el('div',null,'msg '+turn.from);
  m.append(el('span',turn.from==='maya'?'Maya: ':'You: ','sr'));
  turn.text.split('`').forEach((part,i)=>m.append(i%2?el('code',part):document.createTextNode(part)));
  $('messages').append(m);
}
function scrollChat(){$('messages').scrollTop=$('messages').scrollHeight;}
function paintChat(){
  $('messages').replaceChildren();state.turns.forEach(drawMessage);
  $('reply').value=state.draft;enableSend();scrollChat();hintLabel();
}
function say(text,from='maya'){
  const turn={from,text};
  if(state.turns.at(-1)?.text===text&&state.turns.at(-1)?.from===from){scrollChat();return;}
  state.turns.push(turn);drawMessage(turn);
  if(state.turns.length>48){state.turns.shift();$('messages').firstElementChild.remove();}
  scrollChat();save();
}
function enableSend(){$('send').disabled=!$('reply').value.trim();}
$('reply').addEventListener('input',()=>{enableSend();engage();state.draft=$('reply').value;save();});
$('reply').addEventListener('keydown',e=>{
  if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();$('respond').requestSubmit();}
});
const hints=[
  'Try one small step. Make a lowercase version of the sentence and print it. What still looks different about the two copies of “hi”?',
  'Treat punctuation like a space. For example, “red,blue” should become two words. Python’s `split()` can then separate them, even with extra spaces.',
  'Try tracing “cat dog cat” by hand. Keep one dictionary entry per word. What number goes next to “cat” the second time you see it?',
  'A dictionary’s `get(word, 0)` gives you a starting value for a new word. Update the count inside the loop, then return the dictionary once the loop ends.'
];
function hintLabel(){
  $('hintLabel').textContent=state.hint===0?'Ask for a hint':state.hint>=hints.length?'Review hints':'Next hint · '+(state.hint+1)+' of '+hints.length;
}
function giveHint(){
  engage();
  if(state.hint>=hints.length){
    dialog('Hints you’ve seen',hints.map(t=>t.replaceAll('`','')), [['Keep coding',null,true]]);return;
  }
  say(hints[state.hint++]);hintLabel();save();
}
on('hint',giveHint);
const passed=()=>result&&result.results.length===cases.length&&!result.error&&result.results.every(r=>r.ok);
function answer(text){
  const t=text.toLowerCase();
  if(/\bhint\b|no idea|don.t know|where (do|should) i start|i.m stuck|i am stuck/.test(t)){giveHint();return;}
  if(/what (is|are|does|do)|how (do|can|would|should) i|can i|\?|clarify|rules|explain/.test(t)){
    if(/dictionar|\bdict\b/.test(t))return say('A dictionary pairs a key with a value. For example, {"red": 2} says “red” appeared twice. What should happen if “red” appears again?');
    if(/split\b/.test(t))return say('Calling `split()` with no argument breaks text at whitespace. What would happen if two words were joined by just a comma?');
    if(/punctua|hyphen|separator|apostroph|comma|symbol/.test(t))return say('Each punctuation mark separates words. For example, “red,blue” should count as “red” and “blue.” How would you keep them separate?');
    if(/space|empty|blank|no words/.test(t))return say('Extra spaces don’t create words. If nothing is left to count, return an empty dictionary. How could you test that?');
    if(/capital|lower|upper|case\b/.test(t))return say('Use lowercase keys. In the example, “Hi” and “hi” both belong under “hi.” Where would you handle that in your function?');
    if(/import|counter|librar|built.in/.test(t))return say('Python’s standard library is fine. If you use a helper, be ready to walk me through what it does for one repeated word.');
    if(/test|run|work|check|correct|error|wrong/.test(t))return say(result?feedback(result):'Run code shows what you print. Run tests calls your function with each example and compares the returned dictionary. Which input would you try first?');
    if(/pass\b|none\b/.test(t))return say('`pass` is a placeholder that does nothing. A function without a return value gives back `None`. What would you like your function to give back?');
    if(/repeat|again|problem|task|question|input|output|clarify|rules|number|digit/.test(t))return say('You get a string of English letters, spaces and punctuation. Return one lowercase entry per distinct word with its count. What should “Go, go!” return?');
  }
  if(passed()){
    if(/o\(|linear|unique|distinct|time|space|memory/.test(t)){
      state.phase=4;return say('Let’s check that reasoning. Compare a million copies of the same word with a million different words. What happens to your dictionary size?');
    }
    if(state.phase>=4)return say('One last design question. If the input arrived one line at a time, which information would you keep between lines?');
    state.phase=4;return say('Now look at the loops and any temporary strings or lists. Which parts grow with the length of the sentence?');
  }
  if(/\b(hi|hello|hey)[!. ]*$/.test(t)&&t.length<10)return say('Let’s start small. If you were counting “Hi, hi there!” by hand, which words would go together?');
  if(/return|\bcounts?\b|increment|plus one|add (one|1)|\bdict\b|dictionary|hash ?map|\b2\b|twice/.test(t)){
    state.phase=2;
    if(/dict|hash ?map/.test(t)&&!/increment|plus one|add|update|1/.test(t))return say('Walk me through your dictionary after each word in “cat dog cat”. What changes when you reach the second “cat”?');
    return say('Let’s try that in Python. Write your first version and run the tests. If one fails, we’ll use the input to trace what happened.');
  }
  if(/lower|upper|capital|punct|strip|replace|remove|comma|clean|case|split/.test(t)){
    state.phase=1;
    if(/lower|upper|capital|case/.test(t)&&!/punct|strip|replace|comma|clean|remove/.test(t))return say('That handles the capital H. What would you do with the comma that’s still attached to the first “hi”?');
    if(/remove|delete|strip/.test(t)&&!/space|separat/.test(t))return say('Try that on “red,blue”. Would removing the comma join the two words? How could you keep them apart?');
    if(/split/.test(t)&&!/punct|replace|remove|comma|clean/.test(t))return say('If you split only at spaces, what would happen to “red,blue”? Take a moment to think through that case.');
    return say('Now take “cat dog cat”. What would you store after the first two words, and what would you update on the third?');
  }
  if(state.phase===0){state.phase=1;return say('Let’s test the idea with “Go, go!” What should the returned dictionary look like? You can also try it directly in the editor.');}
  if(state.phase===1){state.phase=2;return say('Try turning that idea into a few lines of Python. What could you print to check the first step?');}
  if(result)return say(feedback(result));
  say('Let’s look at a concrete result. Use Run code to check what your program prints, then Run tests to see what your function returns.');
}
$('respond').addEventListener('submit',e=>{
  e.preventDefault();const msg=$('reply').value.trim();if(!msg)return;
  engage();silence();$('reply').value='';state.draft='';enableSend();say(msg,'user');answer(msg);save();$('reply').focus();
});
function speechState(enabled){
  $('voiceIcon').setAttribute('href',enabled?'#i-stop':'#i-volume');
  $('listen').classList.toggle('speaking',enabled);
  $('listen').title=enabled?'Stop reading':'Listen to Maya’s latest message';
  $('listen').setAttribute('aria-label',$('listen').title);
}
function silence(){if(speaking){speaking=null;window.speechSynthesis.cancel();}speechState(false);}
if(!window.speechSynthesis||!window.SpeechSynthesisUtterance)$('listen').hidden=true;
on('listen',()=>{
  if(speaking){silence();return;}
  const last=state.turns.slice().reverse().find(m=>m.from==='maya');
  const voice=new SpeechSynthesisUtterance(last.text.replaceAll('`','').replaceAll('word_counts','word counts'));
  voice.lang='en-US';voice.rate=.97;
  voice.onend=()=>{if(speaking===voice){speaking=null;speechState(false);}};
  voice.onerror=()=>{if(speaking===voice){speaking=null;speechState(false);notice('Spoken playback is unavailable in this browser.');}};
  speaking=voice;speechState(true);speechSynthesis.speak(voice);
});
paintChat();
function feedback(r){
  if(r.error){
    const where=r.line?' on line '+r.line:'';
    const byKind={
      SyntaxError:'Python couldn’t read the code'+where+'. Check the punctuation there and on the line just above. Are any quotes, brackets or colons missing?',
      IndentationError:'Look at the indentation'+where+'. Which lines belong inside your function or loop?',
      TabError:'Mixing tabs and spaces can confuse Python. Use four spaces for each indentation level.',
      KeyError:'Think about the first time you see a word. What value does the dictionary have for that word before you add it?',
      NameError:'Check the name in the error'+where+'. Where is it defined, and does the spelling match?',
      TypeError:'Look at the types in the error'+where+'. What did you expect each value to be?',
      AttributeError:'Look at the object'+where+'. Is it a string, a list or a dictionary? Which one has the method you tried to call?',
      IndexError:'Can a shorter input leave you without an item at that position? Try stepping through the empty string.',
      EOFError:'The editor runs a script without keyboard input. Use the argument passed to word_counts, and try a sample in a print call.'
    };
    if(r.error.includes('Define a function named'))return 'The tests call `word_counts(sentence)`. Can you check that the function name is spelled exactly that way?';
    return byKind[r.kind]||'Check the last line of the error in Console. Which operation caused it?';
  }
  if(!r.results.length)return '';
  const res=r.results;
  if(res.every(v=>v.ok))return 'All '+res.length+' tests passed. Walk me through the cost of your solution. If the input doubled, what would happen to running time and memory?';
  const first=res.find(v=>!v.ok);
  if(first.type==='NoneType' && state.source!==starter)return 'Your function returned `None`. Which paths through the function reach a return statement? Printing a value alone won’t return it.';
  if(first.type==='NoneType')return 'Your function returned `None`. That’s expected with the starter code. What should the function return once you’ve counted the words?';
  if(!first.dictionary)return 'The function returned a '+first.type+'. The caller needs a dictionary. What does your return statement hand back?';
  if(!res[1]?.ok)return 'Let’s trace “cat dog cat” one word at a time. What does your dictionary hold just before the last “cat”? What should change next?';
  if(!res[2]?.ok)return 'Your code handled repeated lowercase words. With “GO Go go”, what keys are you creating? How many should there be?';
  if(!res[3]?.ok)return 'Look at “red,blue!red”. There are no spaces. How does your code decide where one word ends and the next starts?';
  if(!res[4]?.ok)return 'Try printing the words you get when there are several spaces in a row. Do you see any empty entries?';
  if(!res[5]?.ok)return 'For an empty string, the loop may never run. What should your function return then?';
  if(!res[0]?.ok)return 'The smaller cases pass. Trace the capital H, comma and exclamation point together in “Hi, hi there!”. Where does the output start to differ?';
  return 'Look at the custom test. Which word is the first one whose actual count differs from what you expected?';
}
function tab(test){
  for(const [id,pane,active] of [['tabTests','tests',test],['tabConsole','console',!test]]){
    $(id).setAttribute('aria-selected',String(active));
    $(id).tabIndex=active?0:-1;
    $(pane).hidden=!active;
  }
  $('add').hidden=!test;$('clear').hidden=test;
}
on('tabTests',()=>tab(true));on('tabConsole',()=>tab(false));
for(const name of ['tabTests','tabConsole']){
  $(name).onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();tab(name==='tabConsole');$(name==='tabTests'?'tabConsole':'tabTests').focus();}};
}
function consoleText(out='',err=''){
  $('stdout').textContent=out||(!err?'Use Run code to see your print output here.':'');
  $('stdout').classList.toggle('empty',!out&&!err);
  $('error').textContent=err;
  $('console').scrollTop=0;
}
on('clear',()=>consoleText());
function dictionary(obj){return '{'+Object.entries(obj).map(([k,v])=>"'"+k+"': "+v).join(', ')+'}';}
function renderRows(){
  $('rows').replaceChildren();
  const results=result?.results||[];
  const num=results.filter(r=>r.ok).length;
  $('score').textContent=results.length?num+'/'+cases.length+' passed':'';
  $('score').className=passed()?'pass':'';
  cases.forEach((c,i)=>{
    const tr=el('tr');
    const input=el('td',JSON.stringify(c.input));
    if(i>=standard.length){
      const remove=el('button','×');remove.title='Remove custom case';remove.setAttribute('aria-label','Remove custom case '+(i-standard.length+1));
      remove.onclick=()=>{if(pending)return;cases.splice(i,1);state.custom=cases.slice(standard.length);invalidate();save();};
      input.prepend(remove);
    }
    const item=results[i], out=el('td',item?((item.ok?'✓ ':'× ')+item.value):'—',item?(item.ok?'pass':'bad'):'');
    if(item)out.setAttribute('aria-label',(item.ok?'Passed, ':'Failed, ')+item.value);
    tr.append(input,el('td',dictionary(c.expected)),out);$('rows').append(tr);
  });
}
function highlight(line){
  if(marker){editor.removeLineClass(marker,'background','issue');marker=null;}
  if(line&&line<=editor.lineCount()){
    marker=editor.addLineClass(line-1,'background','issue');editor.scrollIntoView({line:line-1,ch:0},50);
  }
}
function invalidate(){result=null;highlight(null);renderRows();}
function triggerEdit(){
  state.source=editor.getValue();
  if(result||marker)invalidate();
  if(state.phase>2)state.phase=2;
  engage();$('saved').textContent='Saving…';clearTimeout(saveDelay);saveDelay=setTimeout(save,280);
}
function focusEditor(focus){
  $('room').classList.toggle('focus',focus);
  $('expandIcon').setAttribute('href',focus?'#i-shrink':'#i-expand');
  $('expand').title=focus?'Show interview':'Expand editor';
  $('expand').setAttribute('aria-label',$('expand').title);
  requestAnimationFrame(()=>{editor.refresh();if(!focus)scrollChat();});
}
on('expand',()=>focusEditor(!$('room').classList.contains('focus')));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('modal').open&&$('room').classList.contains('focus'))focusEditor(false);});
$('code').value=state.source;
editor=CodeMirror.fromTextArea($('code'),{
  mode:{name:'python',version:3},theme:'room',lineNumbers:true,indentUnit:4,tabSize:4,indentWithTabs:false,
  matchBrackets:true,autoCloseBrackets:true,styleActiveLine:true,lineWrapping:true,screenReaderLabel:'Python editor. Control or Command Enter runs code. Escape then Tab leaves the editor.',
  extraKeys:{
    'Ctrl-Enter':()=>execute(false),'Cmd-Enter':()=>execute(false),'Shift-Ctrl-Enter':()=>execute(true),'Shift-Cmd-Enter':()=>execute(true),
    'Ctrl-/':'toggleComment','Cmd-/':'toggleComment','Shift-Tab':'indentLess',
    Tab:cm=>{if(cm.somethingSelected())cm.indentSelection('add');else cm.replaceSelection(' '.repeat(4-cm.getCursor().ch%4),'end','+input');},
    Esc:()=>{$('run').focus();}
  }
});
if(state.source===starter)editor.setCursor({line:2,ch:4});
editor.on('change',triggerEdit);
document.fonts.ready.then(()=>{editor.refresh();scrollChat();});
new ResizeObserver(()=>editor.refresh()).observe(document.querySelector('.editBody'));
$('rules').addEventListener('toggle',()=>scrollChat());
consoleText();renderRows();save();
function download(){
  const url=URL.createObjectURL(new Blob([editor.getValue()+'\n'],{type:'text/x-python'}));
  const a=el('a');a.href=url;a.download='word_counts.py';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
on('download',download);
function status(msg,cls=''){
  $('runtime').textContent=msg;$('runtime').className='runtime '+cls;
}
function busy(value){
  $('run').hidden=value;$('test').hidden=value;$('stop').hidden=!value;
  for(const id of ['reset','finish','add'])$(id).disabled=value;
  if(!value&&loaded)status('Python '+currentVersion,'ready');
}
function startWorker(){
  clearTimeout(initTimer);
  if(worker)worker.terminate();
  worker=null;loaded=false;status('Starting Python…');
  try{
    const active=worker=new Worker('worker.js');
    initTimer=setTimeout(()=>{if(active===worker&&!loaded)bootFail();},45000);
    active.onmessage=({data})=>{
      if(active!==worker)return;
      if(data.type==='ready'){
        clearTimeout(initTimer);loaded=true;currentVersion=data.version;status('Python '+data.version,'ready');
        if(pending)launch();
      }else if(data.type==='finished'&&pending)finishRun(data.result);
      else if(data.type==='failure')bootFail();
    };
    active.onerror=()=>{if(active===worker)bootFail();};
  }catch{bootFail();}
}
function bootFail(){
  clearTimeout(initTimer);clearTimeout(watchdog);worker?.terminate();worker=null;loaded=false;
  const running=!!pending;pending=null;busy(false);status('Python offline','bad');
  consoleText('','Python couldn’t start. Check your connection and click Run code to retry. Your code is still in the editor.');
  if(running)tab(false);
}
function cancelRun(reason){
  const didTimeOut=reason==='timeout';
  clearTimeout(watchdog);pending=null;busy(false);startWorker();
  tab(false);consoleText('',didTimeOut?'Execution stopped after 6 seconds. Check that your loops finish.':'Execution stopped. Your code is unchanged.');
  if(didTimeOut)say('What needs to change on each pass through your loop so that it eventually stops?');
}
on('stop',()=>cancelRun('manual'));
function launch(){
  status('Running…');watchdog=setTimeout(()=>cancelRun('timeout'),6000);
  worker.postMessage({code:pending.code,cases:pending.test?cases:[]});
}
function execute(test){
  if(pending||$('modal').open)return;
  engage();focusEditor(false);highlight(null);silence();
  if(test){invalidate();tab(true);}else{consoleText('Running…');tab(false);}
  if(!worker)startWorker();
  if(!worker){tab(false);return;}
  pending={test,code:editor.getValue()};busy(true);
  if(loaded)launch();
  if(window.matchMedia('(max-width:880px),(max-height:585px)').matches)document.querySelector('.output').scrollIntoView({block:'nearest'});
}
function finishRun(r){
  clearTimeout(watchdog);
  const job=pending;pending=null;busy(false);
  if(!job||job.code!==editor.getValue()){tab(false);consoleText('The code changed during the run. Run it again to check your edits.');return;}
  let err=r.error||'';
  if(Number.isInteger(r.case))err='Input '+JSON.stringify(cases[r.case].input)+'\n'+err;
  consoleText(r.output||(!err?'Finished with no printed output. Try calling print() to inspect a value.':''),err);
  if(err)highlight(r.line);
  if(job.test){
    result=r;renderRows();state.attempts++;
    if(passed())state.phase=3;
    say(feedback(r));
    tab(!err);$('tests').scrollTop=0;
    if(!err){
      const first=r.results.findIndex(v=>!v.ok);
      if(first>0){
        const row=$('rows').children[first];
        const box=$('tests');
        if(row.getBoundingClientRect().bottom>box.getBoundingClientRect().bottom)
          box.scrollTop+=row.getBoundingClientRect().bottom-box.getBoundingClientRect().bottom+5;
      }
    }
  }else{
    tab(false);
    if(err)say(feedback(r));
    else if(job.code===starter)say('The starter runs. `pass` leaves the function empty, so Python prints `None`. What’s one change you could make to inspect the sentence before counting?');
  }
  save();
}
on('run',()=>execute(false));on('test',()=>execute(true));
function dialog(title,parts,buttons){
  $('modal').setAttribute('aria-labelledby','title');$('title').textContent=title;
  $('body').replaceChildren(...parts.map(t=>typeof t==='string'?el('p',t):t));
  $('controls').replaceChildren();
  for(const [label,action,primary] of buttons){
    const b=el('button',label,'btn'+(primary?' primary':''));
    b.onclick=()=>{
      if(action&&action()===false)return;
      if($('title').textContent===title)$('modal').close();
    };
    $('controls').append(b);
  }
  if(!$('modal').open)$('modal').showModal();
}
on('close',()=>$('modal').close());
$('modal').addEventListener('close',()=>{if(pausedByDialog){pausedByDialog=false;play();}});
on('add',()=>{
  const field=el('input');field.type='text';field.maxLength=72;field.placeholder='Try a sentence, or leave it empty';field.setAttribute('aria-label','Custom input');
  const error=el('p',null,'bad');error.setAttribute('role','alert');
  dialog('Add a test case',['Use English letters, spaces and punctuation. The expected counts will be calculated for you.',field,error],[
    ['Cancel'],['Add case',()=>{
      const input=field.value;
      if(/[^a-zA-Z\x20-\x2f\x3a-\x40\x5b-\x60\x7b-\x7e]/.test(input)){error.textContent='Use only English letters, spaces and punctuation.';return false;}
      if(cases.some(c=>c.input===input)){error.textContent='That input is already in the table.';return false;}
      const expected=Object.create(null);
      for(const word of input.toLowerCase().match(/[a-z]+/g)||[])expected[word]=(expected[word]||0)+1;
      cases.push({input,expected});state.custom=cases.slice(standard.length);invalidate();tab(true);save();$('tests').scrollTop=$('tests').scrollHeight;
    },true]
  ]);
  field.onkeydown=e=>{if(e.key==='Enter')$('controls').lastElementChild.click();};field.focus();
});
function resetCode(){
  editor.setValue(starter);editor.setCursor({line:2,ch:4});editor.clearHistory();
  state.source=starter;invalidate();consoleText();tab(true);save();
}
on('reset',()=>dialog('Reset the editor?',['This replaces your current code with the starter. Your interview conversation and custom inputs will stay here.'],[
  ['Cancel'],['Download code',()=>{download();return false;}],['Reset code',resetCode,true]
]));
function newInterview(){
  pausedByDialog=false;silence();resetCode();started=null;state=initial();cases=[...standard];paintChat();renderRows();updateTime();save();
  $('rules').open=false;$('tests').scrollTop=0;scrollChat();
}
function confirmNew(){
  dialog('Start over?',['Your code, timer, conversation and custom tests will be cleared from this browser. Download your code first if you want to keep it.'],[
    ['Cancel'],['Download code',()=>{download();return false;}],['Start over',newInterview,true]
  ]);return false;
}
on('finish',()=>{
  silence();pausedByDialog=started!==null;pause();
  const n=result?.results.filter(x=>x.ok).length||0;
  const summary=el('p',stamp(state.ms)+'  ·  '+state.hint+(state.hint===1?' hint':' hints')+'  ·  '+(result?.results.length?n+'/'+cases.length+' passed':'Untested code'),'summary');
  const words=passed()?'You passed every case. Can you explain the time and memory costs, including any temporary strings or lists you created?':
    result?feedback(result).replaceAll('`',''):'Your current code hasn’t been checked. Run the tests for feedback, or explain what you would try next.';
  const covered=state.turns.some(t=>t.from==='user')?'For your closing answer, connect the approach you described to one example from the tests.':'For your closing answer, describe one step of your solution and explain how you would check it.';
  dialog('Interview recap',[summary,words,covered],[
    ['Keep practicing'],['Download code',()=>{download();return false;}],['Finish',()=>{
      pausedByDialog=false;state.autostart=false;save();
      dialog('Interview complete',[summary,'Your timer is stopped. You can review your work, download the file or start a fresh interview.'],[
        ['Review code'],['Download code',()=>{download();return false;}],['Start over',confirmNew,true]
      ]);return false;
    },true]
  ]);
});
startWorker();
