/* The skills section (styles: "Skill graph" in the stylesheet; idea credited there to
   Stephen Mock, @prettygoodengineer). Everything is drawn from the three lists below:
     PROJECTS  where a skill was used; each opens that project's detail sheet
     LEVELS    what a rating of 1 to 5 means
     TREE      discipline > skill > sub-skill
   To edit a skill, change its line in TREE:
     name  the label on the graph (keep it under about 22 characters)
     f     the full name for the detail panel, when the label is a short form (optional)
     r     my rating, 1 to 5 in half steps. Leave it out on a skill that has
           kids and it shows the average of its kids
     d     one line for the detail panel (optional)
     u     keys from PROJECTS where I used it (optional)
     kids  sub-skills (optional)
     brief on a discipline only: the line phones show in place of the graph */
(function () {
  var host = document.getElementById('skillGraph');
  if (!host || !document.createElementNS) return;

  var PROJECTS = {
    dg:    { name: 'Deployable Agri-Gripper',     modal: '#modalDG' },
    sdl:   { name: 'Self-Driving Lab',            modal: '#modalABLE' },
    ksme:  { name: 'KSME 2026 talk',              modal: '#modalKSME' },
    hearo: { name: 'Hearo',                       modal: '#modalHearo' },
    mlo:   { name: 'Military Liaison Office',     modal: '#modalMLO' },
    brach: { name: 'Brachiating Robot',           modal: '#modalJGS' },
    pcb23: { name: "E-Formula '23 PCBs",          modal: '#modal23EoulPCB' },
    bb23:  { name: "E-Formula '23 Battery Box",   modal: '#modal23EoulBB' },
    ef22:  { name: "E-Formula '22",               modal: '#modal22Eoul' },
    esafe: { name: 'E-Safe Solutions',            modal: '#modalESafe' },
    sem:   { name: 'Team seminars',               modal: '#modaleoulmini' },
    web:   { name: 'This website',                modal: '#modalWeb' }
  };

  var LEVELS = [
    { n: 1, name: 'Familiar',    text: 'Met it in a class or a tutorial. Not used on a real build yet.' },
    { n: 2, name: 'Guided',      text: 'Used it once or twice, with a mentor or a reference open.' },
    { n: 3, name: 'Independent', text: 'I can deliver with it alone. It went into a finished project.' },
    { n: 4, name: 'Fluent',      text: 'Used across several projects. I have taught it to others.' },
    { n: 5, name: 'Expert',      text: 'The one teammates come to for it.' }
  ];

  /* color: 1 to 6, the --sg-N discipline colors in the stylesheet */
  var TREE = [
    { name: 'Mechanical', color: 1, 
      brief: 'CAD (Fusion 360, SolidWorks, CATIA, Siemens NX, PTC Creo), compliant mechanisms, deployable structures, FEA (COMSOL)',
      d: 'Designing parts and mechanisms, from the first sketch to a CAD model that can be built.', kids: [
      { name: 'CAD', d: '3D modelling across five packages.', kids: [
        { name: 'SolidWorks', r: 4, d: 'Certified SOLIDWORKS Associate (CSWA) since Aug 2025.' },
        { name: 'CATIA', r: 4, d: 'Laid out the 2023 battery box in CATIA and taught the basics to freshmen.', u: ['bb23', 'sem'] },
        { name: 'Siemens NX', r: 4, d: 'A+ in the CAD course at Korea University.' },
        { name: 'PTC Creo', r: 4, d: 'A+ in the CAD course at Korea University.' },
        { name: 'Fusion 360', r: 5, d: 'My main CAD tool at the MEKATEKA lab, used on every project there.', u: ['dg', 'sdl'] },
        { name: 'Parametric modelling', r: 4, d: 'Models driven by a few key dimensions, so changing one number regenerates the whole part.', u: ['dg'] }
      ] },
      { name: 'Mechanisms', d: 'Linkages and moving parts: the centre of my research.', kids: [
        { name: 'Compliant mechanisms', r: 3.5, d: 'Parts that flex where a joint would otherwise go. The subject of the gripper paper.', u: ['dg'] },
        { name: 'Deployable structures', f: 'Scissor linkages & deployable structures', r: 4, d: 'Structures that fold small and open wide. Three scissor linkages, set 120° apart and driven by one linear actuator, take the agri-gripper from about 150 mm down to 5 mm.', u: ['dg'] },
        { name: 'Kinematics', r: 3.5, d: "Working out how a linkage's geometry maps to its motion.", u: ['dg', 'brach'] },
        { name: 'Gear trains', r: 3, d: "Designed the brachiating robot's gearbox with as few motors and gears as possible.", u: ['brach'] },
        { name: 'Passive mechanisms', r: 3.5, d: 'Locks and releases a robot arm can work with a plain push or pull, with no extra actuator.', u: ['sdl'] }
      ] },
      { name: 'Analysis', kids: [
        { name: 'FEA (COMSOL)', r: 2.5 },
        { name: 'Sizing calculations', r: 3.5, d: 'Motor angles and grip strength for the brachiating robot, worked out and plotted in Excel.', u: ['brach'] },
        { name: 'Packaging & layout', r: 3.5, d: 'Fitting components into a tight volume and leaving the heat somewhere to go, as in the battery box and the brachiating robot.', u: ['bb23', 'brach'] }
      ] }
    ] },

    { name: 'Fabrication', color: 2, 
      brief: '3D printing (FFF, SLA, SLS), rapid prototyping, laser cutting, welding, grinding, power tools',
      d: 'Turning a model into a real part, by printer, laser or grinder.', kids: [
      { name: '3D Printing', kids: [
        { name: 'FFF printing', f: 'FFF printing (also called FDM)', r: 4, d: 'Filament printing: gripper parts, battery-box holsters and most of my prototypes.', u: ['dg', 'bb23', 'sdl'] },
        { name: 'SLA printing', f: 'SLA (resin) printing', r: 4, d: 'Used to evaluate print-in-place fidelity for the agri-gripper.', u: ['dg'] },
        { name: 'SLS printing', f: 'SLS (powder) printing', r: 3, d: 'Used to evaluate print-in-place fidelity for the agri-gripper.', u: ['dg'] },
        { name: 'Design for 3D printing', r: 4, d: 'Print-in-place design: parts that print with no molds or tooling. The gripper is ready in under a day.', u: ['dg'] },
        { name: 'Rapid prototyping', r: 5, d: 'Short loops from a CAD change to a part in hand.', u: ['dg', 'sdl'] }
      ] },
      { name: 'Laser cutting', r: 3, d: "Used on the 2023 Formula Student racecar.", u: ['bb23', 'pcb23'] },
      { name: 'Metalwork', kids: [
        { name: 'Welding', r: 2.5, d: 'Learned on the 2022 racecar chassis.', u: ['ef22'] },
        { name: 'Grinding & cutting', r: 4, d: 'A summer of cutting pipe and plate for the 2022 chassis.', u: ['ef22'] },
        { name: 'Power tools', r: 4, d: 'Drills, grinders and their safety rules. Later I taught them to freshmen.', u: ['ef22', 'sem'] }
      ] }
    ] },

    { name: 'Robotics', color: 3, 
      brief: 'Gripper design, grip force and pull-out tests, field testing, lab automation, robot arm operation',
      d: 'End-effectors, and the testing that shows they work.', kids: [
      { name: 'End-Effectors', kids: [
        { name: 'Gripper design', r: 4.5, d: 'From the fruit-harvesting gripper to a multi-function hand for lab automation.', u: ['dg', 'sdl'] },
        { name: 'Multi-function tooling', r: 3.5, d: 'One gripper that does several jobs, so the robot rarely stops to swap tools.', u: ['sdl'] },
        { name: 'Soft contact surfaces', r: 3.5, d: 'Soft silicone strips are the only thing that touches the fruit.', u: ['dg'] },
        { name: 'Error-tolerant grasps', r: 4, d: "Closing from every side pulls the fruit to the centre even when the robot's aim is off.", u: ['dg'] }
      ] },
      { name: 'Grasp Testing', kids: [
        { name: 'Force & pull-out tests', f: 'Force measurement & pull-out tests', r: 4, d: 'Grip force per strip peaked at 4.16 N, below the damage thresholds for our target crops, and the grip held against a 19.4 N pull.', u: ['dg'] },
        { name: 'Field testing', r: 4, d: 'An orchard trial with no camera feedback: a peach picked with no visible damage.', u: ['dg'] }
      ] },
      { name: 'Lab Automation', kids: [
        { name: 'Experiment procedures', f: 'Automated experiment procedure design', r: 3, d: 'Working out the steps of an experiment so that a robot arm can run them.', u: ['sdl'] },
        { name: 'Robot-friendly design', r: 3.5, d: 'Reworking equipment a person sets up by hand so the robot can install and remove it.', u: ['sdl'] }
      ] },
      { name: 'Robot arm operation', r: 4, d: 'Running the robot arm my end-effectors are mounted on, mainly by joint-coordinate articulation. Now learning other ways to drive it.', u: ['dg', 'sdl'] }
    ] },

    { name: 'Electronics', color: 4, 
      brief: 'PCB design (EasyEDA), soldering, Arduino, servo and actuator control, EV safety circuits (RTDS, TSAL)',
      d: 'Circuits, boards and high-voltage safety, learned over two Formula Student seasons.', kids: [
      { name: 'PCB Design', kids: [
        { name: 'EasyEDA', r: 3.5, d: "The tool I drew the 2023 racecar's boards in.", u: ['pcb23'] },
        { name: 'Schematic & layout', f: 'Schematic design & board layout', r: 3.5, d: 'Choosing parts and routing signals so they arrive reliably, as on the RTDS board.', u: ['pcb23'] }
      ] },
      { name: 'Soldering', r: 4, d: 'Assembled and tested every panel on the 2023 car by hand.', u: ['pcb23'] },
      { name: 'Microcontrollers', kids: [
        { name: 'Arduino', r: 4, d: 'Arduino Uno and Nano: the brain of the brachiating robot and of the Hearo bracelet. Also used on the agri-gripper.', u: ['dg', 'brach', 'hearo'] },
        { name: 'Servo control', r: 4, d: 'Stepping each servo through the phases of a swing with a motor controller.', u: ['brach'] },
        { name: 'Linear actuators', r: 4, d: 'One small linear actuator drives all three arms of the gripper.', u: ['dg'] }
      ] },
      { name: 'EV Safety', d: 'The safety circuits a Formula Student electric car has to carry.', kids: [
        { name: 'RTDS circuit', r: 3.5, d: 'Ready-to-drive sound: the brake signal plus the start button sets off the alarm.', u: ['pcb23'] },
        { name: 'TSAL circuit', r: 3.5, d: 'Tractive-system-active light, tied to the motor controller and the BMS.', u: ['pcb23'] },
        { name: 'Shutdown circuits', r: 3, d: 'The chain of circuits that cuts high voltage when something goes wrong.', u: ['pcb23', 'esafe'] },
        { name: 'BMS integration', r: 2.5, u: ['bb23', 'esafe'] },
        { name: 'Insulation monitoring', r: 3.5, u: ['esafe'] }
      ] },
      { name: 'HV / LV Systems', kids: [
        { name: 'Battery box build', r: 3.5, d: "Took part in building the 2023 car's battery box.", u: ['bb23'] },
        { name: 'Wiring & harness', r: 4, d: 'Designed the fasteners and containers for the wiring.', u: ['bb23'] },
        { name: 'Safety regulations', r: 4, d: 'Building boards to the Formula Student electrical safety rules, mostly by trial and error.', u: ['pcb23'] }
      ] }
    ] },

    { name: 'Software', color: 5, 
      brief: 'C++, MATLAB, Python, HTML / CSS, JavaScript, Excel modelling',
      d: 'Code for robots, for analysis, and for this website.', kids: [
      { name: 'C++', r: 4, d: "Controls the linear actuator that opens and closes the agri-gripper. Also the brachiating robot's Arduino firmware.", u: ['dg', 'brach'] },
      { name: 'MATLAB', r: 3.5, d: 'Used in my automation control, finite element method and numerical analysis courses (A in numerical analysis).' },
      { name: 'Python', r: 3.5, d: 'Data-analytics coursework at Korea University, and work at the MEKATEKA lab.' },
      { name: 'Web', kids: [
        { name: 'HTML / CSS', r: 3.5, d: 'Learned in my free time in the Air Force. That was the starting point of this site.', u: ['web'] },
        { name: 'JavaScript', r: 2, u: ['web'] },
        { name: 'Bootstrap', r: 3.5, d: 'Helped me organise the code and add effects.', u: ['web'] },
        { name: 'AI-assisted coding', r: 3, d: 'After learning the basics by hand, I built the rest of this site with AI.', u: ['web'] }
      ] },
      { name: 'Robot Learning', kids: [
        { name: 'VLA models', r: 1, d: "Learning to control the lab's robot arm with vision-language-action models.", u: ['sdl'] },
        { name: 'Pi-Zero', r: 1, u: ['sdl'] },
        { name: 'TinyML audio', r: 2, d: "A concept product: sound recognition on an Arduino Nano BLE Sense that picks out sounds like the wearer's name, validated on a public sound dataset rather than recorded voice data.", u: ['hearo'] }
      ] },
      { name: 'Data & Office', kids: [
        { name: 'Excel modelling', r: 4, d: "A small Excel program that visualised each motor's displacement and grip strength.", u: ['brach'] },
        { name: 'Geometric modelling', r: 4.5, d: "Built a geometric model of the gripper's scissor linkage and found the single closed-form curve that links its ratio to the opening.", u: ['dg'] },
        { name: 'PowerPoint', r: 4, u: ['dg', 'ksme', 'sem'] }
      ] }
    ] },

    { name: 'Communication', color: 6, 
      brief: 'English, Korean, Japanese (studying for JLPT N3), military interpretation, journal writing, conference talks, CAD seminars',
      d: 'Writing it up, presenting it and passing it on, in two languages.', kids: [
      { name: 'Writing', kids: [
        { name: 'Manuscript & figures', f: 'Journal manuscript & scientific figure design', r: 3.5, d: 'Wrote my first journal paper, under review at IJ-PEMGT, and designed its figures.', u: ['dg'] },
        { name: 'Patent application', r: 3, d: "I wrote the invention description (발명내용 설명서) that the gripper's patent evaluation was based on. Korean application filed Nov 2026.", u: ['dg'] },
        { name: 'Literature review', r: 3.5, d: "I regularly host my lab's literature review meetings." }
      ] },
      { name: 'Presenting', kids: [
        { name: 'Conference talks', r: 3.5, d: 'Oral presentation at the KSME Annual Conference 2026, Jeju ICC.', u: ['ksme'] },
        { name: 'Pitching', r: 2, d: 'Pitched Hearo to the judges of the ROK Air Force startup competition: 10th of 441 teams.', u: ['hearo'] }
      ] },
      { name: 'Languages', kids: [
        { name: 'English', r: 5, d: 'Born and raised in Maryland. IELTS 8.5, TOEIC 990.', u: ['mlo'] },
        { name: 'Korean', r: 5, d: 'Secondary and post-secondary education in Seoul.' },
        { name: 'Japanese', r: 2, d: 'Preparing for the JLPT N3, expected July 2027.' },
        { name: 'Interpretation', r: 4.5, d: 'Korean-English military interpreter for the ROK Air Force.', u: ['mlo'] },
        { name: 'Military protocol', r: 4, d: 'Protocol for visiting foreign officers and Korean officials at Incheon Airport.', u: ['mlo'] }
      ] },
      { name: 'Mentoring', kids: [
        { name: 'CAD seminars', r: 4, d: 'Weekly CATIA seminars for freshmen.', u: ['sem'] },
        { name: 'Circuits seminar', r: 3.5, d: 'My own seminar on circuit basics and the lessons of the 2023 season.', u: ['sem'] },
        { name: 'Team leadership', r: 3.5, d: 'Co-led the circuitry team on the 2023 racecar.', u: ['pcb23'] }
      ] },
      { name: 'Business', kids: [
        { name: 'Business planning', r: 2, d: 'A manufacturing plan and profit model for Hearo.', u: ['hearo'] }
      ] }
    ] }
  ];

  /* ---------- Build the tree ---------- */
  var NS = 'http://www.w3.org/2000/svg';
  var RING = [0, 96, 250, 400];          /* radius of each depth: root, discipline, skill, sub-skill */
  var EXTENT = 580;                      /* half-size of the drawing, outer labels included (measured below) */
  var motionOK = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: no-preference)').matches);
  var coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);

  var root = { id: 'n0', name: 'Ryan', full: 'Ryan', depth: 0, parent: null, kids: [], used: [], r: null, desc: '' };
  var all = [root], byId = { n0: root };

  function make(raw, parent) {
    var n = { id: 'n' + all.length, name: raw.name, full: raw.f || raw.name, desc: raw.d || '', r: raw.r == null ? null : raw.r,
              used: raw.u || [], depth: parent.depth + 1, parent: parent, kids: [] };
    n.disc = parent.depth === 0 ? n : parent.disc;
    if (parent.depth === 0) { n.color = raw.color; n.brief = raw.brief || ''; }
    all.push(n); byId[n.id] = n; parent.kids.push(n);
    (raw.kids || []).forEach(function (k) { make(k, n); });
  }
  TREE.forEach(function (d) { make(d, root); });

  var skills = all.filter(function (n) { return n.depth >= 2; });
  var leaves = skills.filter(function (n) { return !n.kids.length; });

  function half(v) { return Math.round(v * 2) / 2; }
  function mean(list) { return list.reduce(function (s, n) { return s + n.rating; }, 0) / list.length; }
  function under(n) { return leaves.filter(function (l) { for (var p = l; p; p = p.parent) if (p === n) return true; return false; }); }

  /* roll projects up to the parents; a parent with no rating of its own takes its kids' average */
  (function roll(n) {
    var seen = {};
    n.kids.forEach(roll);
    n.used.forEach(function (p) { seen[p] = 1; });
    n.kids.forEach(function (k) { k.usedAll.forEach(function (p) { seen[p] = 1; }); });
    n.usedAll = Object.keys(PROJECTS).filter(function (p) { return seen[p]; });
    n.rating = n.r; n.auto = false;
    var rated = n.kids.filter(function (k) { return k.rating != null; });
    if (n.r == null && rated.length) { n.rating = half(mean(rated)); n.auto = true; }
  })(root);

  /* ---------- Radial layout: every leaf gets one slot round the circle ---------- */
  var cursor = 0;
  root.kids.forEach(function (d) {
    var first = cursor, last = cursor;
    d.kids.forEach(function (s) {
      if (s.kids.length) {
        s.kids.forEach(function (k) { k.slot = cursor; last = cursor; cursor += 1; });
        s.slot = (s.kids[0].slot + s.kids[s.kids.length - 1].slot) / 2;
        cursor += 0.5;
      } else {
        s.slot = cursor; last = cursor; cursor += 1.15;
      }
    });
    d.slot = (first + last) / 2;
    cursor += 1.3;
  });
  var slots = cursor;

  all.forEach(function (n) {
    n.frac = n.depth ? (n.slot + 0.65) / slots : 0;      /* 0 at the top, clockwise to 1 */
    n.a = (n.frac * 360 - 90) * Math.PI / 180;
    n.x = Math.cos(n.a) * RING[n.depth];
    n.y = Math.sin(n.a) * RING[n.depth];
    n.rad = n.depth === 0 ? 30 : n.depth === 1 ? 12 : n.rating == null ? 5 : 3.2 + n.rating * 1.25;
  });

  /* bloom delays: later for nodes further out and further round */
  root.delay = 0;
  root.kids.forEach(function (d, i) { d.delay = 140 + i * 70; });
  skills.forEach(function (n) { n.delay = Math.round(n.depth === 2 ? 480 + n.frac * 560 : 820 + n.frac * 760); });
  var BLOOM_MS = 2500;

  /* ---------- Draw ---------- */
  function S(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function f1(v) { return (Math.round(v * 10) / 10).toString(); }
  function pol(a, r) { return f1(Math.cos(a) * r) + ',' + f1(Math.sin(a) * r); }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function cvar(n) { return 'var(--sg-' + n.disc.color + ')'; }
  function show(r) { return r == null ? '–' : String(r); }

  var stage = host.querySelector('.sg-stage');
  var svg = host.querySelector('.sg-svg');
  var viewG = S('g', { 'class': 'sg-view' }, svg);
  var bloomG = S('g', { 'class': 'sg-bloom' }, viewG);
  var ringG = S('g', { 'aria-hidden': 'true' }, bloomG);
  var linkG = S('g', { 'aria-hidden': 'true' }, bloomG);
  var nodeG = S('g', {}, bloomG);

  [1, 2, 3].forEach(function (d) { S('circle', { 'class': 'sg-ring', r: RING[d] }, ringG); });
  S('circle', { 'class': 'sg-pulse', r: RING[3] }, ringG);

  all.forEach(function (n) {
    var p = n.parent;
    if (p) {
      var mid = (RING[p.depth] + RING[n.depth]) / 2;
      var path = p.depth === 0
        ? 'M0,0L' + pol(n.a, RING[1])
        : 'M' + pol(p.a, RING[p.depth]) + 'C' + pol(p.a, mid) + ' ' + pol(n.a, mid) + ' ' + pol(n.a, RING[n.depth]);
      n.link = S('path', { 'class': 'sg-link', d: path, pathLength: 1,
                           style: '--c:' + cvar(n) + ';--d:' + Math.max(0, n.delay - 190) + 'ms' }, linkG);
    }

    var label = n.depth === 0 ? 'Ryan Minkyu Chung: show all skills'
      : n.depth === 1 ? n.name + ', discipline, ' + under(n).length + ' skills'
      : n.full + (n.rating == null ? ', not rated' : ', rated ' + n.rating + ' of 5');
    var g = S('g', { 'class': 'sg-node sg-d' + n.depth + (n.depth >= 2 && n.rating == null ? ' is-unrated' : ''),
                     transform: 'translate(' + f1(n.x) + ',' + f1(n.y) + ')', 'data-id': n.id, role: 'button',
                     tabindex: n.depth <= 1 ? '0' : '-1', 'aria-label': label,
                     style: (n.depth ? '--c:' + cvar(n) + ';' : '') + '--d:' + n.delay + 'ms' }, nodeG);
    S('circle', { 'class': 'sg-hit', r: Math.max(n.rad + 6, 13) }, g);
    S('circle', { 'class': 'sg-dot', r: f1(n.rad) }, g);

    var t, cx = Math.cos(n.a), sy = Math.sin(n.a), deg = n.a * 180 / Math.PI, off = n.rad + 6;
    if (n.depth === 0) {
      t = S('text', { 'class': 'sg-label', 'text-anchor': 'middle', dy: '0.36em', dx: '0.02em' }, g);
    } else if (n.depth === 1) {
      /* disciplines read level, set just outside their node */
      t = S('text', { 'class': 'sg-label', x: f1(cx * (off + 3)), y: f1(sy * (off + 3)),
                      dy: sy > 0.5 ? '0.85em' : sy < -0.5 ? '-0.15em' : '0.35em',
                      'text-anchor': cx > 0.3 ? 'start' : cx < -0.3 ? 'end' : 'middle' }, g);
    } else {
      /* skills read outward along their spoke, flipped on the left half so none is upside down */
      t = S('text', { 'class': 'sg-label', transform: 'rotate(' + f1(cx < 0 ? deg + 180 : deg) + ')',
                      x: cx < 0 ? -off : off, dy: '0.35em', 'text-anchor': cx < 0 ? 'end' : 'start' }, g);
    }
    t.textContent = n.name;
    n.el = g; n.text = t;
  });

  /* phones: each discipline with its brief line, in place of the graph (styles: .sg-brief) */
  host.querySelector('.sg-brief-list').innerHTML = root.kids.map(function (d) {
    return '<li><h3 class="sg-brief-name"><i class="sg-swatch" style="--c:' + cvar(d) + '" aria-hidden="true"></i>' + esc(d.name) + '</h3>' +
      '<p class="sg-brief-skills">' + esc(d.brief || d.kids.map(function (k) { return k.name; }).join(', ')) + '</p></li>';
  }).join('');

  /* size the drawing to its longest spoke; runs again once the web fonts have loaded,
     and when the graph first shows after starting hidden (a phone-sized window made wider) */
  var sized = false;
  function sizeDrawing() {
    if (!stage.getClientRects().length) return;      /* hidden: the labels have no length yet */
    sized = true;
    var reach = 0;
    try {
      skills.forEach(function (n) { reach = Math.max(reach, RING[n.depth] + n.rad + 6 + n.text.getComputedTextLength()); });
    } catch (e) { reach = 0; }
    if (reach > RING[3]) EXTENT = Math.ceil(reach) + 16;
  }
  sizeDrawing();

  /* ---------- Filters, selection, hover ---------- */
  var state = { view: 'graph', sort: 'hi', disc: {}, proj: {}, lvl: {}, sel: null, hover: null };
  var fset = null;                       /* ids lit by the filters, or null when none is on */

  function count(o) { return Object.keys(o).length; }

  function matches(n) {
    if (count(state.disc) && !state.disc[n.disc.id]) return false;
    if (count(state.proj) && !n.usedAll.some(function (p) { return state.proj[p]; })) return false;
    if (count(state.lvl) && (n.kids.length || n.r == null || !state.lvl[Math.floor(n.r)])) return false;
    return true;
  }

  function lineage(n) {
    var s = {};
    for (var p = n; p; p = p.parent) s[p.id] = 1;
    (function down(m) { s[m.id] = 1; m.kids.forEach(down); })(n);
    return s;
  }

  function paint() {
    var set = state.hover ? lineage(state.hover) : fset || (state.sel && state.sel.depth ? lineage(state.sel) : null);
    svg.classList.toggle('has-focus', !!set);
    all.forEach(function (n) {
      var lit = !!(set && set[n.id]);
      n.el.classList.toggle('is-lit', lit);
      n.el.classList.toggle('is-selected', n === state.sel);
      if (n.link) n.link.classList.toggle('is-lit', lit);
    });
  }

  function refresh() {
    var on = count(state.disc) + count(state.proj) + count(state.lvl) > 0;
    fset = null;
    if (on) {
      fset = {};
      skills.forEach(function (n) { if (matches(n)) for (var p = n; p; p = p.parent) fset[p.id] = 1; });
    }
    clearBtn.hidden = !on;
    paint();
    if (state.view === 'bars') renderBars(true);
  }

  /* filter chips, built from the data */
  function chip(group, key, text, color) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'sg-chip';
    b.setAttribute('aria-pressed', 'false');
    b.setAttribute('data-filter', group); b.setAttribute('data-key', key);
    b.innerHTML = (color ? '<i class="sg-swatch" style="--c:var(--sg-' + color + ')" aria-hidden="true"></i>' : '') + esc(text);
    host.querySelector('[data-group="' + group + '"]').appendChild(b);
  }
  root.kids.forEach(function (d) { chip('disc', d.id, d.name, d.color); });
  Object.keys(PROJECTS).forEach(function (p) { chip('proj', p, PROJECTS[p].name); });
  LEVELS.forEach(function (l) { chip('lvl', l.n, 'Lv ' + l.n); });

  var clearBtn = document.createElement('button');
  clearBtn.type = 'button'; clearBtn.className = 'sg-clear'; clearBtn.hidden = true;
  clearBtn.textContent = 'Clear filters';
  host.querySelector('[data-group="lvl"]').appendChild(clearBtn);

  host.querySelector('.sg-levels').innerHTML = LEVELS.map(function (l) {
    return '<li><span class="sg-lv-name">Lv ' + l.n + ': ' + esc(l.name) + '</span><span class="sg-lv-text">' + esc(l.text) + '</span></li>';
  }).join('');

  function levelName(r) {
    var lo = LEVELS[Math.floor(r) - 1], hi = LEVELS[Math.ceil(r) - 1];
    return !lo ? '' : lo === hi ? lo.name : lo.name + ' → ' + hi.name;
  }

  /* ---------- Detail panel ---------- */
  var panel = host.querySelector('.sg-panel');

  function meter(r) {
    var h = '<span class="sg-meter" aria-hidden="true">';
    for (var i = 0; i < 5; i++) h += '<i style="--f:' + Math.max(0, Math.min(1, r - i)) + '"></i>';
    return h + '</span>';
  }

  function nodeChips(list) {
    return '<div class="sg-chips">' + list.map(function (k) {
      return '<button type="button" class="sg-chip" data-id="' + k.id + '">' + esc(k.name) +
        (k.depth >= 2 && k.rating != null ? ' <span class="sg-ov-num">' + show(k.rating) + '</span>' : '') + '</button>';
    }).join('') + '</div>';
  }

  function renderPanel() {
    var n = state.sel, h = '';
    if (!n || !n.depth) {
      h += '<div class="sg-p-crumb">Overview</div>';
      h += '<h3 class="sg-p-title">' + skills.length + ' skills, ' + root.kids.length + ' disciplines</h3>';
      h += '<p class="sg-p-desc">Bigger dots are skills I know better. Pick a node or a bar to see how I rate it and where I used it.</p>';
      h += '<span class="sg-p-label">Disciplines</span>';
      root.kids.forEach(function (d) {
        var l = under(d).filter(function (x) { return x.rating != null; });
        h += '<button type="button" class="sg-ov-row" data-id="' + d.id + '"><i class="sg-swatch" style="--c:' + cvar(d) + '" aria-hidden="true"></i>' +
          '<span>' + esc(d.name) + '</span><span class="sg-ov-num">' + under(d).length + (l.length ? ', avg ' + mean(l).toFixed(1) : '') + '</span></button>';
      });
      panel.innerHTML = h;
      return;
    }

    var crumb = [];
    for (var p = n.parent; p && p.depth; p = p.parent) crumb.unshift(esc(p.name));
    h += '<button type="button" class="sg-p-close" data-act="clear" aria-label="Close and show the overview"><i class="bi bi-x-lg" aria-hidden="true"></i></button>';
    h += '<div class="sg-p-crumb" style="--c:' + cvar(n) + '"><i class="sg-swatch" aria-hidden="true"></i><span>' +
      (crumb.length ? crumb.join(' › ') : 'Discipline') + '</span></div>';
    h += '<h3 class="sg-p-title">' + esc(n.full) + '</h3>';
    if (n.desc) h += '<p class="sg-p-desc">' + esc(n.desc) + '</p>';

    if (n.depth === 1) {
      var l = under(n).filter(function (x) { return x.rating != null; });
      h += '<span class="sg-p-label">In this discipline</span>';
      h += '<div class="sg-p-rate"><strong>' + under(n).length + ' skills</strong>' + (l.length ? '<span>average ' + mean(l).toFixed(1) + ' / 5</span>' : '') + '</div>';
    } else {
      h += '<span class="sg-p-label">Rating</span>';
      h += n.rating == null
        ? '<div class="sg-p-rate"><span>Not rated yet</span></div>'
        : '<div class="sg-p-rate" style="--c:' + cvar(n) + '">' + meter(n.rating) + '<strong>' + show(n.rating) + ' / 5</strong><span>' +
          esc(n.auto ? 'average of its branches' : levelName(n.rating)) + '</span></div>';
    }

    if (n.kids.length) h += '<span class="sg-p-label">Branches into</span>' + nodeChips(n.kids);

    if (n.usedAll.length) {
      h += '<span class="sg-p-label">Used in</span><div class="sg-chips">' + n.usedAll.map(function (key) {
        return '<button type="button" class="sg-chip" data-proj="' + key + '" title="Open the project sheet">' + esc(PROJECTS[key].name) +
          '<i class="bi bi-arrow-up-right" aria-hidden="true"></i></button>';
      }).join('') + '</div>';
    }
    panel.innerHTML = h;
  }

  function select(n, from) {
    state.sel = n && n.depth ? n : null;
    state.hover = null;
    renderPanel();
    paint();
    Array.prototype.forEach.call(host.querySelectorAll('.sg-bar'), function (b) {
      b.classList.toggle('is-selected', !!state.sel && b.getAttribute('data-id') === state.sel.id);
    });
    if (state.view === 'graph') {
      if (state.sel && state.sel.depth === 1) frame(state.sel);
      else if (!state.sel) fit();
    }
    /* on narrow screens the panel sits below the graph: bring it into view */
    if (state.sel && from !== 'panel' && panel.scrollIntoView && panel.getBoundingClientRect().top > window.innerHeight - 90) {
      panel.scrollIntoView({ block: 'nearest', behavior: motionOK ? 'smooth' : 'auto' });
    }
  }

  /* ---------- Pan and zoom ---------- */
  var view = { k: 1, x: 0, y: 0 }, fitK = 1, W = 0, H = 0, isFit = true, farFit = false;
  var FAR = 0.56;                        /* below this scale the skill names are too small to read, so they hide */

  function applyView() {
    viewG.style.transform = 'translate(' + view.x.toFixed(1) + 'px,' + view.y.toFixed(1) + 'px) scale(' + view.k.toFixed(4) + ')';
    svg.classList.toggle('is-far', view.k < FAR || (farFit && view.k <= fitK * 1.02));
    svg.style.setProperty('--boost', Math.max(1, Math.min(2.4, 0.74 / view.k)).toFixed(2));
    stage.classList.toggle('is-zoomed', view.k > fitK * 1.05);
  }

  function measure() {
    var r = stage.getBoundingClientRect();
    W = r.width; H = r.height;
    fitK = Math.min(W, H) / (2 * EXTENT);
    /* small screens: the names would be too small to read, so the resting view
       hides them and fits the dots alone; zooming in brings the names back */
    farFit = fitK < FAR;
    if (farFit) fitK = Math.min(W, H) / (2 * (RING[3] + 36));
    fitK = Math.max(0.1, fitK);
    return W > 0 && H > 0;
  }

  function clampView() {
    var m = EXTENT * view.k;
    view.x = Math.max(W / 2 - m, Math.min(W / 2 + m, view.x));
    view.y = Math.max(H / 2 - m, Math.min(H / 2 + m, view.y));
  }

  function fit() {
    if (!measure()) return;
    view.k = fitK; view.x = W / 2; view.y = H / 2; isFit = true;
    applyView();
  }

  function zoomAt(px, py, f) {
    var k = Math.max(fitK * 0.9, Math.min(3, view.k * f));
    f = k / view.k;
    view.x = px - (px - view.x) * f;
    view.y = py - (py - view.y) * f;
    view.k = k; isFit = false;
    clampView(); applyView();
  }

  /* zoom so one discipline, with its labels, fills the stage */
  function frame(d) {
    if (!measure()) return;
    var x0 = d.x, x1 = d.x, y0 = d.y, y1 = d.y;
    function grow(x, y) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    grow(d.x * 0.3, d.y * 0.3);
    under(d).forEach(function (l) {
      var reach = RING[l.depth] + 22 + l.name.length * 7.5;
      grow(Math.cos(l.a) * reach, Math.sin(l.a) * reach);
      grow(l.x, l.y);
    });
    /* never so far out that the names stay unreadable; on a phone the rest is a drag away */
    var k = Math.max(0.72, farFit ? fitK * 1.15 : 0, Math.min(W / (x1 - x0 + 50), H / (y1 - y0 + 50), 2.2));
    if (!farFit && k < fitK * 1.12) { fit(); return; }
    view.k = k;
    view.x = W / 2 - (x0 + x1) / 2 * k;
    view.y = H / 2 - (y0 + y1) / 2 * k;
    isFit = false;
    applyView();
  }

  var ptrs = {}, drag = null, pinch = null, moved = false;
  function ptrList() { return Object.keys(ptrs).map(function (k) { return ptrs[k]; }); }
  function spread(l) { return Math.sqrt(Math.pow(l[0].x - l[1].x, 2) + Math.pow(l[0].y - l[1].y, 2)) || 1; }

  stage.addEventListener('pointerdown', function (e) {
    if (e.target.closest('.sg-zoom')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
    var l = ptrList();
    moved = false; pinch = null; drag = null;
    if (l.length === 1) {
      /* one finger pans only once zoomed in; until then it scrolls the page */
      if (e.pointerType !== 'touch' || stage.classList.contains('is-zoomed')) {
        drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y, on: false };
      }
    } else if (l.length === 2) {
      moved = true;
      pinch = { d: spread(l), k: view.k };
    }
  });

  stage.addEventListener('pointermove', function (e) {
    var p = ptrs[e.pointerId];
    if (!p) return;
    p.x = e.clientX; p.y = e.clientY;
    if (pinch) {
      var l = ptrList(), r = stage.getBoundingClientRect();
      if (l.length < 2) return;
      stage.classList.add('is-dragging');
      zoomAt((l[0].x + l[1].x) / 2 - r.left, (l[0].y + l[1].y) / 2 - r.top, pinch.k * spread(l) / pinch.d / view.k);
      return;
    }
    if (!drag || drag.id !== e.pointerId) return;
    var dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
    if (!drag.on) {
      if (Math.abs(dx) + Math.abs(dy) < 6) return;
      drag.on = true; moved = true;
      stage.classList.add('is-dragging');
      try { stage.setPointerCapture(e.pointerId); } catch (err) {}
    }
    view.x = drag.vx + dx; view.y = drag.vy + dy; isFit = false;
    clampView(); applyView();
  });

  function endPtr(e) {
    delete ptrs[e.pointerId];
    if (drag && drag.id === e.pointerId) drag = null;
    if (ptrList().length < 2) pinch = null;
    if (!drag && !pinch) stage.classList.remove('is-dragging');
  }
  stage.addEventListener('pointerup', endPtr);
  stage.addEventListener('pointercancel', endPtr);
  stage.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse' && !(drag && drag.on)) endPtr(e); });

  /* a drag must not also count as a click on the node under it */
  stage.addEventListener('click', function (e) {
    if (moved) { moved = false; e.stopPropagation(); e.preventDefault(); }
  }, true);

  /* plain scrolling passes through to the page; Ctrl/Cmd + scroll (or a trackpad pinch) zooms */
  stage.addEventListener('wheel', function (e) {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    var r = stage.getBoundingClientRect();
    zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * 0.01));
  }, { passive: false });

  host.querySelector('.sg-hint').textContent = coarse
    ? 'Tap a discipline to zoom in, pinch to zoom, tap Ryan to reset'
    : 'Click a discipline to zoom in, drag to pan, Ctrl/⌘ + scroll to zoom';

  /* ---------- Bloom ---------- */
  var bloomTimer = 0;
  function bloom() {
    if (!motionOK) return;
    clearTimeout(bloomTimer);
    svg.classList.remove('is-armed', 'is-blooming');
    void svg.getBoundingClientRect();              /* restart the animations */
    svg.classList.add('is-blooming');
    bloomTimer = setTimeout(function () { svg.classList.remove('is-blooming'); }, BLOOM_MS);
  }

  /* ---------- Bars ---------- */
  var barlist = host.querySelector('.sg-barlist');
  var countEl = host.querySelector('.sg-count');

  function renderBars(grow) {
    var list = leaves.filter(function (n) { return !fset || fset[n.id]; });
    var order = root.kids;
    list.sort(function (a, b) {
      var ra = a.rating == null ? -1 : a.rating, rb = b.rating == null ? -1 : b.rating;
      if (state.sort === 'az') return a.name.localeCompare(b.name);
      if (state.sort === 'lo') return ra - rb || a.name.localeCompare(b.name);
      if (state.sort === 'disc') return order.indexOf(a.disc) - order.indexOf(b.disc) || rb - ra || a.name.localeCompare(b.name);
      return rb - ra || a.name.localeCompare(b.name);
    });
    countEl.textContent = list.length + (list.length === 1 ? ' skill' : ' skills');
    if (!list.length) { barlist.innerHTML = '<p class="sg-empty">No skill matches these filters.</p>'; return; }
    barlist.innerHTML =
      '<div class="sg-axis" aria-hidden="true"><span>Skill</span><span class="sg-ticks"><span>0</span><span>1</span><span>2</span><span>3</span><span>4</span><span>5</span></span><span></span></div>' +
      list.map(function (n, i) {
        return '<button type="button" class="sg-bar' + (n === state.sel ? ' is-selected' : '') + '" data-id="' + n.id + '" style="--c:' + cvar(n) +
          ';--v:' + (n.rating || 0) + ';--d:' + Math.min(i * 14, 700) + 'ms" aria-label="' + esc(n.full) + ', ' + esc(n.disc.name) + ', ' +
          (n.rating == null ? 'not rated' : n.rating + ' of 5') + '">' +
          '<span class="sg-bar-name"><i class="sg-swatch" aria-hidden="true"></i><span>' + esc(n.name) + '</span></span>' +
          '<span class="sg-bar-track"><span class="sg-bar-fill"></span></span>' +
          '<span class="sg-bar-val">' + show(n.rating) + '</span></button>';
      }).join('');
    barlist.classList.remove('is-growing');
    if (grow && motionOK) { void barlist.offsetWidth; barlist.classList.add('is-growing'); }
  }

  function setView(v) {
    state.view = v;
    Array.prototype.forEach.call(host.querySelectorAll('[data-view]'), function (b) {
      var on = b.getAttribute('data-view') === v;
      b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on));
    });
    Array.prototype.forEach.call(host.querySelectorAll('[data-pane]'), function (p) { p.hidden = p.getAttribute('data-pane') !== v; });
    if (v === 'bars') renderBars(true);
    else { if (isFit) fit(); else { measure(); applyView(); } bloom(); }
  }

  /* ---------- Events ---------- */
  function nodeOf(e) {
    var g = e.target.closest ? e.target.closest('.sg-node') : null;
    return g ? byId[g.getAttribute('data-id')] : null;
  }

  svg.addEventListener('click', function (e) {
    var n = nodeOf(e);
    if (n) select(n === state.sel ? null : n);
  });
  svg.addEventListener('keydown', function (e) {
    var n = nodeOf(e);
    if (n && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); select(n === state.sel ? null : n); }
  });
  svg.addEventListener('mouseover', function (e) {
    var n = nodeOf(e);
    n = n && n.depth ? n : null;
    if (n !== state.hover && !(drag && drag.on)) { state.hover = n; paint(); }
  });
  svg.addEventListener('mouseleave', function () { if (state.hover) { state.hover = null; paint(); } });

  host.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('button') : null;
    if (!b || !host.contains(b)) return;
    var group = b.getAttribute('data-filter'), key = b.getAttribute('data-key');
    if (group) {
      if (state[group][key]) delete state[group][key]; else state[group][key] = 1;
      b.classList.toggle('is-on', !!state[group][key]);
      b.setAttribute('aria-pressed', String(!!state[group][key]));
      refresh();
    } else if (b === clearBtn) {
      state.disc = {}; state.proj = {}; state.lvl = {};
      Array.prototype.forEach.call(host.querySelectorAll('[data-filter]'), function (c) { c.classList.remove('is-on'); c.setAttribute('aria-pressed', 'false'); });
      refresh();
    } else if (b.hasAttribute('data-view')) {
      if (b.getAttribute('data-view') !== state.view) setView(b.getAttribute('data-view'));
    } else if (b.hasAttribute('data-sort')) {
      state.sort = b.getAttribute('data-sort');
      Array.prototype.forEach.call(host.querySelectorAll('[data-sort]'), function (c) {
        var on = c === b; c.classList.toggle('is-on', on); c.setAttribute('aria-pressed', String(on));
      });
      renderBars(true);
    } else if (b.hasAttribute('data-zoom')) {
      var z = b.getAttribute('data-zoom');
      if (z === 'fit') fit();
      else if (z === 'bloom') bloom();
      else { measure(); zoomAt(W / 2, H / 2, z === 'in' ? 1.4 : 1 / 1.4); }
    } else if (b.getAttribute('data-act') === 'clear') {
      select(null);
    } else if (b.hasAttribute('data-proj')) {
      var sheet = document.querySelector(PROJECTS[b.getAttribute('data-proj')].modal);
      if (sheet && window.bootstrap && window.bootstrap.Modal) window.bootstrap.Modal.getOrCreateInstance(sheet).show();
    } else if (b.hasAttribute('data-id') && byId[b.getAttribute('data-id')]) {
      select(byId[b.getAttribute('data-id')], panel.contains(b) ? 'panel' : 'bars');
    }
  });

  window.addEventListener('resize', function () {
    if (stage.hidden) return;
    if (!sized) sizeDrawing();
    if (isFit) fit(); else { measure(); clampView(); applyView(); }
  });

  /* ---------- Start ---------- */
  renderPanel();
  fit();
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { sizeDrawing(); if (isFit) fit(); });
  }
  if (motionOK && 'IntersectionObserver' in window) {
    svg.classList.add('is-armed');
    var seen = new IntersectionObserver(function (entries) {
      if (!entries[0].isIntersecting) return;
      seen.disconnect();
      if (isFit) fit();
      bloom();
    }, { threshold: 0.2 });
    seen.observe(stage);
  }
})();
