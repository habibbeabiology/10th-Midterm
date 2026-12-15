/* Practice test: lets students try every exam tool before the real exam.
   Nothing here is sent to the server or graded by the teacher.
   Each question has a "tip" (how to use the tool) and the answer or an example answer for the review at the end. */
(function(){
function svg(w,hh,body){return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+w+' '+hh+'" width="'+w+'" height="'+hh+'" font-family="Arial,sans-serif">'+'<rect width="100%" height="100%" fill="#fff"/>'+body+'</svg>');}
function axes(x0,y0,x1,y1,xl,yl){return '<line x1="'+x0+'" y1="'+y0+'" x2="'+x1+'" y2="'+y0+'" stroke="#222" stroke-width="2.5"/><line x1="'+x0+'" y1="'+y0+'" x2="'+x0+'" y2="'+y1+'" stroke="#222" stroke-width="2.5"/>'+
  '<text x="'+((x0+x1)/2)+'" y="'+(y0+34)+'" text-anchor="middle" font-size="17">'+xl+'</text><text transform="translate('+(x0-26)+','+((y0+y1)/2)+') rotate(-90)" text-anchor="middle" font-size="17">'+yl+'</text>';}

/* question picture: enzyme activity vs temperature (peak at 37 °C) */
var pts=[[10,8],[20,26],[30,52],[37,66],[45,40],[55,10],[60,2]];
function X(t){return 80+t*7;} function Y(v){return 330-v*4;}
var ticks='';[0,10,20,30,40,50,60].forEach(function(t){ticks+='<line x1="'+X(t)+'" y1="330" x2="'+X(t)+'" y2="337" stroke="#222"/><text x="'+X(t)+'" y="354" text-anchor="middle" font-size="14">'+t+'</text>';});
[0,20,40,60].forEach(function(v){ticks+='<line x1="73" y1="'+Y(v)+'" x2="80" y2="'+Y(v)+'" stroke="#222"/><text x="68" y="'+(Y(v)+5)+'" text-anchor="end" font-size="14">'+v+'</text>';});
var tempGraph=svg(560,400,axes(80,330,520,40,'Temperature (°C)','Reaction rate')+ticks+
  '<polyline fill="none" stroke="#0b7a62" stroke-width="3.5" points="'+pts.map(function(p){return X(p[0])+','+Y(p[1]);}).join(' ')+'"/>'+
  pts.map(function(p){return '<circle cx="'+X(p[0])+'" cy="'+Y(p[1])+'" r="5" fill="#0b7a62"/>';}).join('')+
  '<text x="300" y="26" text-anchor="middle" font-size="18" font-weight="bold">Activity of an enzyme at different temperatures</text>');

/* picture choices: four small graphs */
function mini(path){return svg(300,220,axes(50,175,280,20,'Substrate concentration','Rate')+'<path d="'+path+'" fill="none" stroke="#2456a6" stroke-width="4"/>');}
var gLinear=mini('M50 170 L275 30'), gSat=mini('M50 172 C 95 60, 150 52, 275 48'), gDown=mini('M50 40 C 120 60, 180 120, 275 165'), gFlat=mini('M50 100 L275 100');

window.PRACTICE_EXAM={
  code:'PRACTICE', title:'Practice: exam tools', minutes:25, warnings:0, calc:true, formulas:'ap', shuffleQ:false, shuffleO:false,
  instructions:'Practice only. Nothing is saved or graded. Try every tool.',
  glossary:[
    {t:'enzyme',d:'A protein that speeds up a chemical reaction.'},
    {t:'substrate',d:'The molecule an enzyme works on.'},
    {t:'denatured',d:'When a protein loses its shape and stops working.'},
    {t:'allele',d:'One version of a gene.'},
    {t:'frequency',d:'How often something appears, as a decimal or a percent.'},
    {t:'optimum',d:'The best value, where something works fastest.'},
    {t:'cladogram',d:'A tree diagram that shows how groups of organisms are related.'},
    {t:'trait',d:'A feature or character of an organism.'}
  ],
  questions:[
    {id:'p1',type:'mc',points:1,
     tip:'Try these: ✕ next to a choice crosses it out (click ↺ to undo). ⚑ Mark for review puts a red corner on the question number so you can come back later. A− / A+ at the top make the text smaller or bigger. The time is hidden: point at ⏱ Time at the top to see it, or click it to keep it showing.',
     text:'Cross out two wrong answers with ✕, mark this question for review with ⚑, and then choose the best answer.\n\nWhich of these is an enzyme?',
     options:['Glucose','Catalase','Water','Oxygen gas'],correct:1,
     explain:'Catalase is an enzyme (a protein). It breaks down hydrogen peroxide, like in our catalase lab.'},
    {id:'p2',type:'mc',points:1,
     tip:'Words with a dotted underline are in the glossary. Click a word to see what it means. Click anywhere else to close it.',
     text:'Click the underlined words to see their meaning.\n\nIn a population, the frequency of the allele B is 0.7. What is the frequency of the other allele, b?',
     options:['0.3','0.7','1.7','0.49'],correct:0,
     explain:'The allele frequencies add up to 1: p + q = 1, so q = 1 − 0.7 = 0.3.'},
    {id:'p3',type:'mcset',points:2,image:tempGraph,
     tip:'This is a question set: one graph, then parts (a) and (b), each with its own answer. Answer every part. Click the picture to make it bigger, and click it again (or press Close) to go back.',
     text:'Click the graph to enlarge it. Use the graph to answer parts (a) and (b).',
     parts:[
       {id:'a',label:'a',points:1,text:'At which temperature is this enzyme at its optimum?',options:['10 °C','37 °C','55 °C','60 °C'],correct:1,
        explain:'The reaction rate is highest at 37 °C. That is the optimum temperature.'},
       {id:'b',label:'b',points:1,text:'Which statement best explains the rate at 60 °C?',options:['The enzyme is denatured: its active site lost its shape.','There is too much substrate.','The enzyme works faster when it is hot.','The enzyme was used up in the reaction.'],correct:0,
        explain:'High temperature changes the enzyme’s shape (it is denatured), so the substrate no longer fits the active site. Enzymes are not used up.'}]},
    {id:'p4',type:'mc',points:1,options:['','','',''],optImages:[gLinear,gSat,gDown,gFlat],
     tip:'Some questions have pictures as answer choices. Click the picture you choose. The ✕ button still works.',
     text:'The amount of enzyme stays the same. Which graph shows what happens to the reaction rate when the substrate concentration increases?',
     correct:1,
     explain:'The rate goes up, then levels off: when all the enzymes are busy, adding more substrate cannot make the reaction faster.'},
    {id:'p5',type:'mc',points:1,
     tip:'Press 🖩 Calculator at the top. Use the √ button for a square root, then press =. You can also type with the keyboard. Press 🖩 again to close it.',
     text:'Use the calculator.\n\nIn a population, q² = 0.16 (the frequency of the recessive phenotype). Find q, then find p (p = 1 − q). What is 2pq, the frequency of heterozygotes?',
     options:['0.16','0.24','0.48','0.60'],correct:2,
     explain:'q = √0.16 = 0.4, p = 1 − 0.4 = 0.6, and 2pq = 2 × 0.6 × 0.4 = 0.48.'},
    {id:'p6',type:'mc',points:1,
     tip:'Press 📄 Formula sheet at the top. It is the same AP Biology formula sheet you get on the AP exam. Find the chi-square formula.',
     text:'Open the formula sheet and find the chi-square (χ²) formula.\n\nIn a genetics cross, students expected 50 purple and 50 white flowers. They observed 55 purple and 45 white. What is χ²?',
     options:['0.5','1.0','5.0','10'],correct:1,
     explain:'χ² = Σ (o − e)² / e = (55 − 50)²/50 + (45 − 50)²/50 = 25/50 + 25/50 = 1.0.'},
    {id:'p7',type:'sa',points:1,
     tip:'Type your answer in the box. Your answer is saved automatically every few seconds (in the real exam it is sent to your teacher). Copy and paste are turned off in the exam.',
     text:'Type a short answer (one sentence).\n\nGive one reason an enzyme can become denatured.',
     example:'A high temperature (or a pH far from the optimum) changes the enzyme’s shape, so the substrate no longer fits the active site.'},
    {id:'p8',type:'frq',points:4,
     tip:'Graph tools: 🔢 Axes = add numbers to the x- and y-axis (start at, count by) and axis titles; while you point at the graph, the top corner shows the x and y value. ● Point = click to place a data point. ╱ Line = drag to draw a straight line. ▮ Bar = drag up from the x-axis. ✎ Draw = free drawing. T Label = click and type. ⌫ Eraser = click something to remove it.',
     text:'Students measured how fast an enzyme made oxygen bubbles at different temperatures.\n\nTemperature (°C):  10   20   30   40   50\nBubbles per minute:  4    9   15   11    3',
     parts:[
       {id:'a',label:'a',points:2,mode:'graph',axes:true,xLabel:'Temperature (°C)',yLabel:'Bubbles per minute',
        text:'Press 🔢 Axes and number the axes: x starts at 0 and counts by 10; y starts at 0 and counts by 2; one number every 2 small squares. Then plot the five data points with ● Point (the value shows in the top corner), connect them with ╱ Line, and use T Label to write a title.',
        example:'Five points at (10, 4), (20, 9), (30, 15), (40, 11), (50, 3), joined by straight lines. The graph goes up to a peak at 30 °C, then down.'},
       {id:'b',label:'b',points:2,mode:'text',
        text:'Describe the trend in the data, and say at which temperature the enzyme works best.',
        example:'The rate increases from 10 °C to 30 °C, then decreases at 40 °C and 50 °C. The enzyme works best (optimum) at about 30 °C.'}]},
    {id:'p9',type:'frq',points:4,
     tip:'Cladogram tools: ╱ Line = drag to draw a branch (start on a line to connect to it). ● Node = add a branch point. A Label = click the end of a line, type a name, press Enter. ✕ Trait = click a line and type a shared trait. ✥ Move = drag a point. ⌫ Eraser = remove.',
     text:'Use the table to build a cladogram.\n\nOrganism → traits it has\nLamprey: (none of the traits)\nShark: jaws\nFrog: jaws, four legs\nLizard: jaws, four legs, amniotic egg\nHuman: jaws, four legs, amniotic egg, hair',
     parts:[
       {id:'a',label:'a',points:3,mode:'textclado',cstyle:'draw',taxa:['Lamprey','Shark','Frog','Lizard','Human'],
        text:'Draw the cladogram. Put each organism at the end of a branch, and mark the traits jaws, four legs, amniotic egg and hair on the correct branches. Then explain your answer in the box.',
        example:'Lamprey branches off first, then shark, then frog, then lizard; human and lizard are closest. Traits in order on the main line: jaws (after lamprey), four legs (after shark), amniotic egg (after frog), hair (only on the human branch). Reason: organisms that share more traits share a more recent common ancestor.'}]},
    {id:'p10',type:'mc',points:1,
     tip:'Before you submit: look at the numbers at the bottom. Green = answered, 🚩 = marked for review. Click a number to go to that question. When you are done, press Finish & submit.',
     text:'This question is about the rules of the real exam.\n\nWhat happens in the real exam if you click outside the exam window, press Alt+Tab or press Esc?',
     options:['Nothing happens.','It counts as leaving the exam: your exam can end, and it is marked FAIL.','The exam saves and closes, and you can open it again yourself.','The timer stops.'],correct:1,
     explain:'Leaving the exam window is not allowed. Your teacher decides if you get a warning first. Without warnings, your exam ends at once.'}
  ]};
})();
