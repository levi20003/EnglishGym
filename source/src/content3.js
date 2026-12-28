/* ================= CONTENT, part 3: text types, conversation situations, questions for the categories that had none ================= */
GRAMMAR.push(
// subject-verb agreement
{id:"g-sv1",q:"My colleagues ___ in the Budapest office.",o:["work","works","is working","working"],a:0,cat:"subject-verb agreement",n:"Plural subject, no -s: my colleagues work.",lvl:"A2"},
{id:"g-sv2",q:"One of my friends ___ in Dublin.",o:["live","living","lives","are living"],a:2,cat:"subject-verb agreement",n:"The subject is 'one', so the verb is singular.",lvl:"A2"},
{id:"g-sv3",q:"The news about the outage ___ bad.",o:["are","is","were","have"],a:1,cat:"subject-verb agreement",n:"'News' looks plural but takes a singular verb.",lvl:"B1"},
{id:"g-sv4",q:"Everyone on the team ___ the password policy.",o:["know","are knowing","have known","knows"],a:3,cat:"subject-verb agreement",n:"everyone / everybody + singular verb.",lvl:"B1"},
{id:"g-sv5",q:"Each of the servers ___ its own backup.",o:["has","have","having","are having"],a:0,cat:"subject-verb agreement",n:"'Each of' + plural noun takes a singular verb.",lvl:"B1"},
{id:"g-sv6",q:"The list of open tickets ___ getting longer.",o:["are","were","is","have"],a:2,cat:"subject-verb agreement",n:"The verb agrees with 'list', not with 'tickets'.",lvl:"B2"},
// tenses (other)
{id:"g-te1",q:"I can't talk right now, I ___ a customer.",o:["help","am helping","helped","helps"],a:1,cat:"tenses (other)",n:"Happening at this moment: present continuous.",lvl:"A2"},
{id:"g-te2",q:"The backup ___ every night at two o'clock.",o:["run","running","are running","runs"],a:3,cat:"tenses (other)",n:"A regular schedule: present simple, with -s.",lvl:"A2"},
{id:"g-te3",q:"I'll send you the file as soon as I ___ home.",o:["get","will get","got","would get"],a:0,cat:"tenses (other)",n:"After 'as soon as', 'when', 'until' use the present for the future, not 'will'.",lvl:"B1"},
{id:"g-te4",q:"Look at those clouds. It ___ rain.",o:["goes to","going to","is going to","is go to"],a:2,cat:"tenses (other)",n:"You can see it coming: be going to + verb.",lvl:"B1"},
{id:"g-te5",q:"This time tomorrow we ___ to Vienna.",o:["have travelled","will be travelling","travelled","are travelled"],a:1,cat:"tenses (other)",n:"In progress at a future moment: will be + -ing.",lvl:"B2"},
{id:"g-te6",q:"By next June I ___ my degree.",o:["will have finished","have finished","had finished","am finished"],a:0,cat:"tenses (other)",n:"Completed before a future point: will have + past participle.",lvl:"B2"},
// naturalness & register
{id:"g-nr1",q:"In an email to a new client: “___ for the delay in my reply.”",o:["My bad","Sorry a lot","I apologise","Excuse"],a:2,cat:"naturalness & register",n:"'I apologise for' is right for a client. 'My bad' is only for friends.",lvl:"B1"},
{id:"g-nr2",q:"Which sentence closes a formal email best?",o:["I look forward to hearing from you.","Waiting your answer!","Write me back soon.","Tell me fast, please."],a:0,cat:"naturalness & register",n:"look forward to + -ing is the standard polite closing.",lvl:"B1"},
{id:"g-nr3",q:"Which message sounds natural in a team chat?",o:["I hereby request the file.","You must transmit me the file.","I would be obliged were you to send the file.","Could you send me the file when you get a chance?"],a:3,cat:"naturalness & register",n:"Friendly and polite. The others are too formal or sound like an order.",lvl:"B1"},
{id:"g-nr4",q:"What do people say when they can't come to a meeting?",o:["I can't come, I have program.","I'm afraid I can't make it.","The meeting is not good to me.","I'm not able for the meeting."],a:1,cat:"naturalness & register",n:"'I have program' comes from 'programom van'. Say 'I can't make it' or 'I have other plans'.",lvl:"B1"},
{id:"g-nr5",q:"Which is the most tactful way to disagree in a meeting?",o:["You are wrong.","That is a bad idea.","I see your point, but I'm not sure it would work here.","No, it isn't so."],a:2,cat:"naturalness & register",n:"Accept the point first, then add your doubt.",lvl:"B2"},
{id:"g-nr6",q:"In a formal report: “The test results ___ that the update is safe.”",o:["indicate","are saying us","kind of show","tell us like"],a:0,cat:"naturalness & register",n:"indicate / suggest / show are neutral report verbs.",lvl:"B2"},
// spelling & punctuation
{id:"g-sp1",q:"Which word is spelled correctly?",o:["recieve","recive","receeve","receive"],a:3,cat:"spelling & punctuation",n:"receive: e before i after c.",lvl:"A2"},
{id:"g-sp2",q:"Which of these words always needs a capital letter in English?",o:["weekend","teacher","tuesday","summer"],a:2,cat:"spelling & punctuation",n:"Days, months and languages take a capital in English (Tuesday, May, English), unlike in Hungarian.",lvl:"A2"},
{id:"g-sp3",q:"The printer has lost ___ connection again.",o:["it's","its","its'","it is"],a:1,cat:"spelling & punctuation",n:"its = belonging to it. it's = it is or it has.",lvl:"B1"},
{id:"g-sp4",q:"Which sentence is written correctly?",o:["The company's server is down.","The companys server is down.","The companys' server is down.","The company server's is down."],a:0,cat:"spelling & punctuation",n:"One company, so the apostrophe goes before the s.",lvl:"B1"},
{id:"g-sp5",q:"Where does the comma belong?",o:["After the update the app, crashed.","After, the update the app crashed.","After the update, the app crashed.","After the, update the app crashed."],a:2,cat:"spelling & punctuation",n:"Put the comma after the opening phrase.",lvl:"B1"},
{id:"g-sp6",q:"Which word is spelled correctly?",o:["acommodate","accommodate","accomodate","acomodate"],a:1,cat:"spelling & punctuation",n:"accommodate: double c and double m.",lvl:"B2"}
);

/* id, name, what good formality means here (sent to Claude and shown to the learner) */
const TEXT_TYPES=[
["email","Professional email","polite and clear, with a proper greeting and closing; not stiff, not chatty"],
["it","IT communication","short, factual and friendly; precise technical words; neutral tone for colleagues and users"],
["report","Business report","formal and impersonal; no contractions; facts first, then a recommendation"],
["job","Job application","formal but personal; confident without boasting; concrete evidence for each claim"],
["linkedin","LinkedIn post or profile","professional but conversational; first person; short paragraphs; no empty buzzwords"],
["essay","Essay","neutral to formal; clear position, linked arguments and examples; no slang"],
["docs","Technical documentation","neutral and direct; instructions in the imperative; consistent terms; no opinions"],
["general","Everyday writing","natural and relaxed, as to a friend or a general reader; contractions are fine"]];
const PROMPT_TYPE={"Email to a lecturer":"email","Stand-up update":"it","Follow-up email after an interview":"job","Bug report":"it","LinkedIn 'About' section":"linkedin","Tool recommendation":"report","Explain a database to a client":"it","Cover letter":"job","Incident summary":"report","Opinion: remote work":"essay","Opinion: AI and jobs":"essay"};
PROMPTS.push(
{t:"it",k:"email",lvl:"B1",title:"Move a meeting",task:"You can't attend tomorrow's meeting with a supplier. Write an email that apologises, gives a short reason and suggests two other times. (80-130 words)"},
{t:"it",k:"email",lvl:"B2",title:"Chase a late reply",task:"A client has not answered your question for ten days and the project is waiting. Write a polite but clear reminder. (100-150 words)"},
{t:"it",k:"email",lvl:"C1",title:"Say no to a client",task:"A good client asks for a free extra feature one week before launch. Refuse, explain why, and offer an alternative without damaging the relationship. (150-220 words)"},
{t:"it",k:"it",lvl:"B1",title:"Planned downtime notice",task:"Tell all staff that the email system will be offline on Saturday morning. Say when, why, what they should do before it, and who to contact. (80-130 words)"},
{t:"it",k:"it",lvl:"C1",title:"Explain a security risk",task:"A department refuses to use two-factor authentication because it is slow. Write to their manager and explain the risk and the solution to a non-technical reader. (180-250 words)"},
{t:"it",k:"report",lvl:"B1",title:"Monthly support summary",task:"Write a short summary of last month's IT support work: number of tickets, the most common problem and one suggestion. You can invent the numbers. (120-170 words)"},
{t:"it",k:"report",lvl:"C1",title:"Business case for automation",task:"Write a business case for automating a manual weekly report: the problem, expected benefits, costs, risks and your recommendation. (250-320 words)"},
{t:"it",k:"job",lvl:"B2",title:"Apply for an internship",task:"Write a short application email for a Business IT internship. Mention one relevant project, one skill and why you chose this company. (130-180 words)"},
{t:"it",k:"linkedin",lvl:"B1",title:"What a project taught me",task:"Write a LinkedIn post about something you learned from a university or personal project. (80-140 words)"},
{t:"it",k:"linkedin",lvl:"C1",title:"A view on a tech trend",task:"Write a LinkedIn post that takes a clear position on a current technology trend and invites discussion. (150-220 words)"},
{t:"gen",k:"essay",lvl:"B1",title:"Online or classroom learning",task:"Is it better to study online or in a classroom? Give your opinion with two reasons and an example. (150-200 words)"},
{t:"it",k:"docs",lvl:"B1",title:"How to connect to the VPN",task:"Write step-by-step instructions for a new employee who has to connect to the company VPN for the first time. (120-180 words)"},
{t:"it",k:"docs",lvl:"B2",title:"README for a small project",task:"Write a README for a small app you built or would like to build: what it does, how to install it, how to use it and known limits. (150-220 words)"},
{t:"it",k:"docs",lvl:"C1",title:"Document an API endpoint",task:"Document an endpoint that creates a new customer: purpose, required fields, a successful response, possible errors and one note on security. (200-280 words)"}
);
PROMPTS.forEach(p=>{if(!p.k)p.k=PROMPT_TYPE[p.title]||"general"});
const typeName=k=>(TEXT_TYPES.find(x=>x[0]===k)||TEXT_TYPES[7])[1];

SCENARIOS.push(
{id:"password",t:"it",title:"Locked account",who:"Colleague in accounting who is locked out of their account",desc:"Check who is calling, find the cause and explain the next steps.",start:"Hi, is this the helpdesk? It says my account is locked, and I have to send the invoices before noon."},
{id:"bamap",t:"it",title:"Mapping a process",who:"Head of the warehouse department",desc:"You are the business analyst. Find out how orders are handled today and where the problems are.",start:"So, you're the business analyst. I'm told you want to understand how we handle orders. Where should I begin?"},
{id:"bascope",t:"it",title:"Agreeing the requirements",who:"Sales director who wants everything in the first version",desc:"You are the business analyst. Set priorities and push back politely.",start:"I've read your requirements document. It's fine, but I need the dashboard, the mobile app and the reports all in the first release."},
{id:"outage",t:"it",title:"Solving an outage together",who:"Senior systems administrator on an incident call",desc:"The web shop is down. Suggest checks, react to what they find and agree a fix.",start:"Okay, the shop has been returning error 500 for about ten minutes. I'm looking at the logs now. What would you check first?"},
{id:"groupwork",t:"gen",title:"Planning a group project",who:"Fellow student in an international group",desc:"Divide the work, agree deadlines and deal with different opinions.",start:"Hey, so we've got three weeks for this project and nobody has started. How do you think we should split the work?"},
{id:"seminar",t:"gen",title:"Seminar discussion",who:"Seminar leader who questions every argument",desc:"Give your view on technology and society, and defend it with examples.",start:"Today's question is whether universities should allow AI tools in assignments. What's your position, and why?"}
);
/* id, name, scenarios. Every scenario from earlier versions is still here. */
const SITUATIONS=[
["interview","IT job interview",["interview"]],
["helpdesk","IT helpdesk call",["support","password"]],
["ba","Business Analyst meeting",["bamap","bascope"]],
["client","Client meeting",["client","explain","followup"]],
["tech","Technical problem-solving",["outage","sql","network","standup"]],
["everyday","Everyday conversation",["smalltalk","food","travel","hobbies","debate"]],
["uni","University discussion",["groupwork","seminar","present"]]];
const situationOf=id=>(SITUATIONS.find(x=>x[2].includes(id))||["other","Conversation"]);
const TALK_LEVELS={
B1:"Use clear, common words and mostly short sentences at a calm pace. One question at a time. If the learner is stuck or unclear, rephrase simply. Be patient and friendly.",
B2:"Speak naturally at a normal professional pace, with common idioms and phrasal verbs. Ask follow-up questions when an answer is vague and expect reasons and examples.",
C1:"Speak as you would to a fluent colleague: precise vocabulary, idioms, implied meaning. Challenge weak arguments, raise complications and expect nuanced, well-structured answers."};
