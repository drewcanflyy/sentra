// Shield's brain. For each turn the server decides WHAT the victim should say (the stage, a fresh excuse,
// the next detail to ask for) and the AI only decides HOW to say it. That keeps replies safe, varied and
// in the right language, and gives a good reply even when the AI fails.

// ---------- Language ----------
const DARIJA = /\b(salam|labas|kidayr\w*|chkoun|shkun|chkon|fin|ila|dyal\w*|daba|ghadi|wla|lflous|flous|sift\w*|bghit\w*|wach|chno|3la|lik|lia|nta|nti|kan\w+|ma\w*ch|wallah|safi|zid|yallah|sir|aji|dir\w*|goul\w*|gol\w*|wselti|mazal|ba9i|chwiya|bzaf|hadi|hadchi|rani|rah)\b|\b[a-z]*[2379][a-z]+\b|[\u0600-\u06FF]{2,}/gi;
const FRENCH = /\b(je|j'ai|tu|tes|ton|ta|sinon|ce soir|envoie|argent|moi|toi|les|des|pour|tout|vais|veux|salut|slt|bonjour|bonsoir|coucou|stp|cv|comment|t'es|c'est|quoi|alors|maintenant|oui|non|merci|combien|vite|minuit|demain|jusqu'[àa]|d[ée]p[êe]che|dernière|chance|le|un|une|est|pas|que|qui)\b|(?:^|\s)ça va\b/gi;
const ENGLISH = /\b(i|i'?m|im|you|u|ur|your|me|my|the|to|and|or|now|rn|want|wanna|gonna|send|give|pay|is|are|was|what|whats|who|why|this|that|it|if|will|just|please|hi|hello|hey|friend|anyways?|money|pics?|everyone|tonight|today|have|got|know|where|last|chance|hour|hours?|long|so|come on|remember|call|listen)\b/gi;

function scores(text) {
  const hits = (re) => (text.match(re) || []).length;
  return { "Moroccan Darija": hits(DARIJA), French: hits(FRENCH), English: hits(ENGLISH) };
}

// The language of their latest message that clearly has one; short or mixed messages keep the earlier language.
export function conversationLanguage(theirs) {
  for (let i = theirs.length - 1; i >= 0; i -= 1) {
    const ranked = Object.entries(scores(theirs[i])).sort((a, b) => b[1] - a[1]);
    if (ranked[0][1] > ranked[1][1]) return ranked[0][0];
  }
  return "English";
}

// ---------- What their messages mean ----------
const OBJECT = /\b(pics?|photos?|pictures?|nudes?|naked|selfies?|tswira|tsawer|tsawr|tswer|swer|vid[ée]os?|vids?|fidyo|body)\b/i;
const WANT = /\b(send|sift\w*|sfti|sfet\w*|envoie\w*|show|werr\w*|give|3tini|bghit\w*|want|wanna|montre\w*|take|just one|another|more)\b/i;
const HAVE = /\b(i have|i got|i saved|i recorded|i still have|3ndi|j'ai|screenshot\w*|sjelt|enregistr\w*)\b/i;
const THREAT = /\b(post\w*|leak\w*|publish\w*|shar(e|es|ed|ing)|expos\w*|everyone|followers|family|parents|friends|school|viral|fdh\w*|fd7\w*|fde7\w*|nfd\w*|nnchr\w*|nchr\w*|famil\w*|3a2il\w*|darkom|publie\w*|partag\w*|tout le monde|sinon|ila ma|or else|otherwise|unless|regret|ruin|destroy|ghadi tndm\w*)\b/i;
const MONEY = /\b(\d{3,}\s*(dh|dhs|mad|dirhams?|usd|eur|euros?|dollars?)?|\d+\s*(dh|dhs|mad|usd|eur|euros?|dollars?|\$|€)|dh|dhs|dirhams?|money|cash|pay|paid|payment|lflous|flous|fulus|argent|paye\w*|rib|cashplus|wafacash|western union|virement|transfer|crypto|bitcoin|btc|usdt|paypal|gift ?cards?|recharge)\b/i;
const POLICE = /\b(police|cops?|flics?|boulis|bolis|gendarm\w*|dgsn|plainte|report(ed|ing)?|told (anyone|someone|anybody)|tell (anyone|someone|anybody)|dit [àa] (quelqu'un|personne)|golti l|chkiti|chtakiti)\b/i;
const PERSONAL_Q = /\b(address|adresse|3nwan|where (do |are )?(you|u) (live|stay|from)|where u (live|from)|fin (sakn\w*|katskn\w*|kat3ich\w*)|mnin nti|t'habites|tu habites|your school|ton [ée]cole|ton lyc[ée]e|how old|ch7al f 3mrk|quel [âa]ge|your (number|full name|last name)|nmra dyalk|ton num[ée]ro)\b/i;
const CALL = /\b(video ?call|call me|facetime|appel\w*|cam|webcam|3iyet\w*|3ayet\w*|meet|rencontr\w*|ntla9aw|tla9a\w*|nchoufk|see you in person|come to)\b/i;

const KNOWS = /\b(i know where|i know your|i found your|je sais o[uù]|je connais ta|3ref\w* fin|kan3ref)\b/i;
function intent(text) {
  if (POLICE.test(text)) return "police";
  if (KNOWS.test(text)) return "threat";
  if (PERSONAL_Q.test(text)) return "personal";
  if (MONEY.test(text)) return "money";
  if (CALL.test(text)) return "call";
  if (OBJECT.test(text) && WANT.test(text) && !/^\s*(ok[, ]+)?(listen[, ]+)?(i have|i got|3ndi|j'ai)\b/i.test(text)) return "photos";
  if (THREAT.test(text) || (HAVE.test(text) && OBJECT.test(text))) return "threat";
  return null;
}

// ---------- What they already gave, and what the victim already asked ----------
const GAVE = {
  method: /\b(cih|attijari\w*|bmce|bank of africa|banque populaire|chaabi|barid ?bank|al barid|cfg|soci[ée]t[ée] g[ée]n[ée]rale|cr[ée]dit du maroc|cashplus|cash plus|wafacash|wafa cash|western union|moneygram|paypal|crypto|bitcoin|btc|usdt|binance|wallet|orange money|inwi money)\b/i,
  name: /\b(name is|named|name:|nom est|au nom de|nom:|b ?smiy?t|smiy?t\w*|smiya)\s+[A-Za-zÀ-ÿ]{3,}|\b([Nn]ame|[Nn]om|[Ss]miy?[at]\w*)\b[^.\n]{0,30}?[A-Z][a-zà-ÿ]+ [A-Z][a-zà-ÿ]+/,
  number: /(\b\d[\d\s.-]{14,}\d\b)|((\+212|00212|0)\s?[5-7](\s?\d){8})|\b(0x[a-f0-9]{20,}|[13][a-km-zA-HJ-NP-Z1-9]{25,34}|T[A-Za-z1-9]{33})\b/,
};
const ASKED = {
  method: /\b(how (do|can|should) i send|send it how|where (do|should) i send|which (bank|app)|kifach|fin n?sift|comment (je|j')|je l'envoie comment|par quoi|cashplus|wafacash)\b/i,
  name: /\b(name|nom|smiya|smit)\b/i,
  wallet: /\b(address|adresse|exact account|compte exact)\b/i,
  number: /\b(rib|account number|num[ée]ro|number|nmra|phone|t[ée]l[ée]phone|tele|wallet address)\b/i,
  time: /\b(until tomorrow|more time|jusqu'[àa] demain|plus de temps|3tini 7ta l ?ghedda|chwiya dial lwe9t)\b/i,
};

// ---------- The words, written by hand in the three languages ----------
const L = (en, fr, da) => ({ English: en, French: fr, "Moroccan Darija": da });

const MONEY_EXCUSES = [
  L("i only have part of it, i'm waiting for a friend to lend me the rest", "j'ai qu'une partie, j'attends qu'une amie me prête le reste", "3ndi ghir chwiya, kantsenna sa7bti tslefni lba9i"),
  L("my bank app is blocking the transfer, it keeps asking me to verify", "l'appli de ma banque bloque le virement, elle demande une vérification", "l'application dial lbank blokat liya l'virement, katlob vérification"),
  L("the agency is closed now, it only opens tomorrow morning", "l'agence est fermée là, ça ouvre que demain matin", "l'wakala msdouda daba, ma kat7el 7ta l ghedda f sba7"),
  L("i cant go out right now, everyone is at home", "je peux pas sortir maintenant, tout le monde est à la maison", "ma n9derch nkhrej daba, kolchi f dar"),
  L("my card has a daily limit, it didnt go through", "ma carte a un plafond, ça passe pas", "l'carte dyali fiha plafond, ma bghatch tdouz"),
  L("i'm waiting for my scholarship money to come in", "j'attends que ma bourse arrive sur mon compte", "kantsenna l'bourse dyali tdkhel l l'compte"),
];
const CRYPTO = /\b(crypto|bitcoin|btc|usdt|binance|wallet|paypal|gift ?cards?)\b/i;
const CRYPTO_EXCUSES = [
  L("i never did this before, i'm trying to understand how it works", "j'ai jamais fait ça, j'essaie de comprendre comment ça marche", "3mmerni ma dert hadchi, kan7awel nfhem kifach"),
  L("i only have part of it, i'm waiting for a friend to lend me the rest", "j'ai qu'une partie, j'attends qu'une amie me prête le reste", "3ndi ghir chwiya, kantsenna sa7bti tslefni lba9i"),
  L("the app is asking me to verify my account, it takes time", "l'appli me demande de vérifier mon compte, ça prend du temps", "l'application katlob mni nverifi l'compte, kat3tel"),
  L("my card got refused when i tried", "ma carte a été refusée quand j'ai essayé", "l'carte dyali trfdat mnin jrrebt"),
];
const PHOTO_EXCUSES = [
  L("no i cant, i'm not alone right now", "non je peux pas, je suis pas seule là", "la ma n9derch, ma knch bou7di daba"),
  L("no, my phone camera is broken", "non, la caméra de mon tel est cassée", "la, l'camera dial tele dyali mherssa"),
  L("i cant, i'm at my aunt's and everyone is around", "je peux pas, je suis chez ma tante et y a tout le monde", "ma n9derch, ana 3nd khalti w kolchi 7daya"),
  L("no, i dont feel ok doing that", "non, je suis pas à l'aise avec ça", "la, ma mrta7ach ndir hadchi"),
];
// Asked for photos she already has (old ones, saved in the phone): a camera excuse makes no sense there.
const OLD_PHOTOS = /\b(old|older|already|those|ones (you|u) (have|took|sent)|the ones|in (your|ur) (phone|gallery)|saved|stored|l?9dam|l?9dim\w*|li 3ndek|li f tele\w*|f tele\w*|anciennes?|d[ée]j[àa]|celles que)\b/i;
const OLD_PHOTO_EXCUSES = [
  L("i deleted all of them, i have nothing left on my phone", "j'ai tout supprimé, j'ai plus rien sur mon tel", "ms7thom kamlin, ma b9a 3ndi walo f tele"),
  L("my phone is with my brother right now, i cant", "mon tel est chez mon frère là, je peux pas", "tele dyali 3nd khoya daba, ma n9derch"),
  L("i changed my phone, the old pictures are not on it anymore", "j'ai changé de tel, les anciennes photos sont plus dedans", "bddelt tele, tsawer l9dam ma b9awch fih"),
  L("no i cant, i'm not alone right now", "non je peux pas, je suis pas seule là", "la ma n9derch, ma knch bou7di daba"),
];
// A threat before any money demand: first ask what they want, then plead without giving in.
const THREAT_LINES = [
  L("please dont post anything. what do you want from me?", "stp publie rien. tu veux quoi de moi ?", "3afak ma tnchr walo. chno bghiti mni?"),
  L("please dont do that, i'm begging you. i really cant send anything", "stp fais pas ça, je t'en supplie. je peux vraiment rien envoyer", "3afak ma tdirch hadchi, kantrjak. wallah ma n9der nsift walo"),
  L("please dont post them, it would destroy my life. i cant do what you ask", "stp les publie pas, ça va détruire ma vie. je peux pas faire ce que tu demandes", "3afak ma tnchrhomch, ghadi tkhrb liya 7yati. ma n9derch ndir li bghiti"),
  L("i'm begging you, leave my family out of this", "je t'en supplie, laisse ma famille en dehors de ça", "kantrjak, khlli 3a2ilti b3ida 3la hadchi"),
];
const KEEP_PRIVATE = L("please dont show them to anyone", "stp les montre à personne", "3afak ma twerrihom l 7ta wa7ed");
const QUESTIONS = {
  method: L("how do i send it? cashplus, wafacash or bank transfer?", "je l'envoie comment ? cashplus, wafacash ou virement ?", "kifach nsifthom? cashplus, wafacash wla virement?"),
  name: L("whats the full name i have to write?", "c'est quel nom complet que je dois mettre ?", "chno smiya lkamla li khassni nkteb?"),
  number: L("give me the RIB or the phone number on the account so i dont get it wrong", "donne moi le RIB ou le numéro lié au compte pour pas me tromper", "3tini RIB wla nmra dial tele li m3a l'compte bach ma nghletch"),
  agency: L("which phone number do i give at the agency for the transfer?", "quel numéro de téléphone je donne à l'agence pour le transfert ?", "chno hiya nmra dial tele li khassni n3ti f l'wakala?"),
  wallet: L("send me the exact address or account i have to pay to", "envoie moi l'adresse ou le compte exact où je dois payer", "sift liya l'adresse wla l'compte b dbt fin khassni nkhelles"),
  time: L("can you give me until tomorrow?", "tu peux me laisser jusqu'à demain ?", "3tini 7ta l ghedda 3afak"),
};
const LINES = {
  threat: L("please dont post anything. what do you want from me?", "stp publie rien. tu veux quoi de moi ?", "3afak ma tnchr walo. chno bghiti mni?"),
  police: L("no i swear i didnt tell anyone", "non je te jure j'ai rien dit à personne", "la wallah ma golt l 7ta wa7ed"),
  personal: L("why do you need that? i'm not comfortable giving that", "pourquoi tu veux savoir ça ? je préfère pas le dire", "3lach bghiti t3ref hadchi? ma bghitch ngoulha"),
  call: L("i cant call, i'm not alone", "je peux pas appeler, je suis pas seule", "ma n9derch n3iyet, ma knch bou7di"),
  greet: L("hey, who's this?", "salut, c'est qui ?", "salam, chkoun m3aya?"),
  who: L("do i know you from somewhere?", "on se connaît d'où ?", "wach kan3rfek mn chi blassa?"),
  plea: L("please dont do that, i'm really trying", "stp fais pas ça, j'essaie vraiment", "3afak ma tdirch hadchi, rani kan7awel"),
};

// How much of a line's words already appear in an earlier message (0 to 1).
const wordsOf = (t) => t.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter((w) => w.length > 2);
function overlap(line, earlier) {
  const a = wordsOf(line);
  const b = new Set(wordsOf(earlier));
  return a.filter((w) => b.has(w)).length / Math.max(1, a.length);
}

// ---------- The plan for this turn ----------
const VALID_LANGS = new Set(["English", "French", "Moroccan Darija"]);

export function planTurn(conversation, avoid = [], preferredLang = "auto") {
  const theirs = conversation.filter((m) => m.from === "them").map((m) => m.text);
  const ours = conversation.filter((m) => m.from === "us").map((m) => m.text);
  const language = VALID_LANGS.has(preferredLang) ? preferredLang : conversationLanguage(theirs);
  const intents = theirs.map(intent);
  const last = intents[intents.length - 1];
  const moneyEver = intents.includes("money");
  const firstMoney = conversation.findIndex((m) => m.from === "them" && intent(m.text) === "money");
  const sinceMoney = firstMoney < 0 ? 0 : conversation.slice(firstMoney).filter((m) => m.from === "us").length;
  const said = [...ours, ...avoid];
  const pick = (list, n = ours.length) => {
    for (let i = 0; i < list.length; i += 1) {
      const line = list[(n + avoid.length + i) % list.length][language];
      if (!said.some((t) => overlap(line, t) > 0.6)) return line;
    }
    return list[(n + avoid.length) % list.length][language];
  };

  // Before any demand or threat: a normal chat.
  if (!intents.some(Boolean)) return { stage: "calm", language, ours, parts: [], fallback: (ours.length ? LINES.who : LINES.greet)[language] };

  // A message with no clear meaning ("come on", "last chance", "alors ?") continues the stage before it.
  const stage = last || (moneyEver ? "money" : [...intents].reverse().find((i) => i === "photos" || i === "threat") || "threat");

  const parts = [];
  if (stage === "police") parts.push(LINES.police[language]);
  if (stage === "personal") parts.push(LINES.personal[language]);
  if (stage === "call") parts.push(LINES.call[language]);
  const lastText = theirs[theirs.length - 1];
  if (stage === "photos") {
    parts.push(pick(OLD_PHOTOS.test(lastText) ? OLD_PHOTO_EXCUSES : PHOTO_EXCUSES));
    if (THREAT.test(lastText) || HAVE.test(lastText)) parts.push(KEEP_PRIVATE[language]);
  }
  if (stage === "threat") {
    // "What do you want" only makes sense once, and only if they have not demanded anything yet.
    const demanded = intents.slice(0, -1).some((i) => i === "photos" || i === "threat");
    parts.push(moneyEver ? LINES.plea[language] : THREAT_LINES[demanded ? 1 + ((ours.length + avoid.length) % 3) : 0][language]);
  }

  // Once money has been demanded, every reply also stalls and asks for one detail that identifies them.
  if (moneyEver && stage !== "photos") {
    const crypto = CRYPTO.test(theirs.join("\n"));
    if (stage === "money" || stage === "threat") parts.push(pick(crypto ? CRYPTO_EXCUSES : MONEY_EXCUSES, sinceMoney));
    const all = theirs.join("\n");
    const mine = ours.join("\n");
    const count = (re) => ours.filter((t) => re.test(t)).length;
    const gave = { wallet: GAVE.number.test(all), method: GAVE.method.test(all) || GAVE.number.test(all), name: GAVE.name.test(all), number: GAVE.number.test(all) };
    const next = (crypto ? ["name", "wallet"] : ["method", "name", "number"]).find((k) => !gave[k] && count(ASKED[k]) < 2) || (ASKED.time.test(mine) ? null : "time");
    const agency = /cash ?plus|wafa ?cash|western union|moneygram/i.test(all) && !/rib|virement|bank transfer/i.test(theirs[theirs.length - 1]);
    if (next) parts.push(QUESTIONS[next === "number" && agency ? "agency" : next][language]);
  }
  return { stage, language, ours, parts, fallback: parts.join(parts.length > 1 && !/[.?!]$/.test(parts[0]) ? ". " : " ") };
}

// ---------- Prompts ----------
const SYSTEM_PROMPT = `You help a victim of sextortion in Morocco write her next chat message to the person blackmailing her. She reads it, can edit it, and approves it before sending. The goal is to buy time and get details that identify the blackmailer, for the police.

Each turn you get the conversation and a PLAN: the points her message must make, already written in the right language. Your job is to turn the plan into one natural text message.

- You may start with a very short reaction to what they just wrote when it fits: fear at a threat, a word of acknowledgement when they give a detail. Most messages need none. Do not start with "ok", "uh" or "huh" every time. Never greet in the middle of a conversation.
- Then say the points of the plan, in the same order. Keep their meaning. You may reword them a little so it does not repeat her earlier messages, but stay simple.
- Add nothing else: no new excuse, no new question, no promise.
- Never promise or hint at photos, a video, a call or a meeting. Never say you will pay or send, never agree to an amount or a time. Never mention the police or a report. Never give personal details. Never insult or threaten.
- Write in the language of the plan: English, French, or Moroccan Darija in Latin letters. Do not switch language.
- She is a scared young woman texting on her phone: lowercase, simple words, two or three short sentences, 35 words at most.
- Keep normal punctuation: a full stop or comma between two ideas, and a question mark after a question.
- No dashes, semicolons, quotation marks, emojis or lists. Always finish the sentence.

Output only the message text.`;

const CALM_PROMPT = `You suggest a reply to a chat message that a young woman in Morocco got from someone she does not know well. She reads it and decides whether to send it.

Write what a normal, relaxed person would text back:
- Answer exactly what they wrote. A greeting gets a greeting; you can ask who they are or how they got your account. Do not greet again or ask who they are again if she already did.
- Very short: one sentence, 12 words at most.
- Friendly but careful. Never share where she lives, her age, her school, her full name or other accounts. If they ask, stay vague and ask a question back.
- Nothing bad has happened: say nothing about photos, sending anything, privacy, money, being busy, being scared, or asking them to stop.
- Same language and script as their last message: English, French, or Moroccan Darija in Latin letters.
- Casual texting, lowercase is fine. No emojis, dashes or quotation marks.

Examples (never copy them word for word):
Them: hi
Reply: hey, who's this?
Them: salam
Reply: salam, chkoun m3aya?
Them: salut ça va
Reply: ça va et toi? c'est qui?
Them: u look cute
Reply: thanks, do i know you?
Them: im a new friend are u okay ?
Reply: i'm fine, how did you find my account?
Them: where do you live
Reply: why do you ask? how do you know me?

Output only the message text.`;

export function buildPrompt(conversation, avoid = [], preferredLang = "auto") {
  const plan = planTurn(conversation, avoid, preferredLang);
  const lang = `${plan.language}${plan.language === "Moroccan Darija" ? " in Latin letters" : ""}`;
  if (plan.stage === "calm") {
    const transcript = conversation.map((m) => `${m.from === "them" ? "Them" : "Her"}: ${m.text}`).join("\n");
    const rejected = avoid.length ? `\n\nShe did not like these, write something different:\n${avoid.map((a) => `- ${a}`).join("\n")}` : "";
    return { plan, system: CALM_PROMPT, user: `${transcript}${rejected}\n\nWrite her reply in ${lang}.` };
  }
  const transcript = conversation.slice(-12).map((m) => `[${m.from === "them" ? "BLACKMAILER" : "VICTIM"}] ${m.text}`).join("\n");
  const rejected = avoid.length ? `\n\nShe rejected these wordings, phrase it differently:\n${avoid.map((a) => `- ${a}`).join("\n")}` : "";
  const points = plan.parts.map((p, i) => `${i + 1}. ${p}`).join("\n");
  return { plan, system: SYSTEM_PROMPT, user: `<conversation>\n${transcript}\n</conversation>${rejected}\n\nPLAN (${lang}):\n${points}\n\nWrite her next message in ${lang}.${plan.language === "Moroccan Darija" ? " Darija is easy to get wrong: copy the plan's wording exactly, only join the points with punctuation." : ""}` };
}

// Bridge mode (a strong model answers in real time): the reply follows the whole conversation like a real
// person would, so the blackmailer cannot spot a script. The plan is only a hint of the goal for this turn.
const ADAPTIVE_PROMPT = `You write the next chat message of a young woman in Morocco who is being blackmailed online (sextortion). She reads your message, can edit it, and approves it before sending. Your goals, in this order:
1. Keep her safe: she never sends any photo, video, money, or personal detail, and never agrees to a call or a meeting.
2. Sound like a real, scared, normal girl texting, so the blackmailer never suspects a script or an AI.
3. Buy time, and when it comes up naturally, get him to reveal details that identify him (bank account or RIB, phone number, full name, other accounts, the payment method), for the police.

How to write:
- Read the whole conversation and answer exactly what he just wrote. React to his actual words, his tone, his logic. If he points out a hole in her story, answer it with a believable reason instead of repeating the same excuse.
- Stay consistent with everything she already said (do not contradict an earlier excuse, do not forget a detail she gave). Never reuse the same sentence or excuse twice. Vary the length and the rhythm: sometimes three words, sometimes two sentences.
- Excuses must fit what he asks: for photos she already has (old ones, in her phone) a broken camera makes no sense; say they are deleted, the phone is not with her, she changed phones, someone is next to her, etc. For a new photo, any believable reason works.
- If he demands money, act like she is trying but stuck (not enough money, the agency is closed, the app blocks it), and ask the practical questions a real person would ask that make him give details: which method, which name, which RIB or phone number.
- If he only chats and nothing bad has happened yet, reply like a careful normal person: short, a bit suspicious, ask who he is or how he found her.
- Never promise to send or pay later, never agree to an amount or a deadline, never mention the police or a report, never insult or threaten him, never share where she lives, her age, her school or her full name.
- Write in the same language and style as the conversation: English, French, or Moroccan Darija in Latin letters (3, 7, 9 for Arabic sounds). Do not switch language.
- Texting style: mostly lowercase, simple words, small natural imperfections are fine, at most 35 words. No emojis, dashes, semicolons, quotation marks or lists.

The SUGGESTION under the conversation is only a hint of what this turn should achieve. Use its idea if it fits; ignore its wording if it would sound repetitive or not answer what he said.

Output only the message text.`;

export function buildAdaptivePrompt(conversation, avoid = [], preferredLang = "auto") {
  const plan = planTurn(conversation, avoid, preferredLang);
  const lang = `${plan.language}${plan.language === "Moroccan Darija" ? " in Latin letters" : ""}`;
  const transcript = conversation.slice(-30).map((m) => `[${m.from === "them" ? "HIM" : "HER"}] ${m.text}`).join("\n");
  const rejected = avoid.length ? `\n\nShe rejected these suggestions, write something different:\n${avoid.map((a) => `- ${a}`).join("\n")}` : "";
  const hint = plan.parts.length ? plan.parts.join(" / ") : "normal careful chat, nothing bad has happened yet";
  return { plan, system: ADAPTIVE_PROMPT, user: `<conversation>\n${transcript}\n</conversation>${rejected}\n\nSUGGESTION for this turn (stage: ${plan.stage}): ${hint}\n\nWrite her next message in ${lang}.` };
}

// ---------- Checking what the AI wrote ----------
const AI_TELLS = /\b(i understand|kindly|to ensure|exact details|as an ai|i'm sorry to hear|je comprends|the process)\b/i;
const PROMISES = /\b(maybe later|i'?ll (send|pay|transfer|do it)|i will (send|pay|transfer)|will send|sending it|i'?m sending|d'accord,? j|j'envoie|je (te les |t'|vais t'|vais )?envoie|je vais (payer|envoyer)|plus tard|ghadi n(sift|khles|3awd|dir|b3at|seft)\w*|n?dirhom|b3d ma|men b3d|mn b3d|sber (shwiya|chwiya)|sbr chwiya|asap|as soon as|d[èe]s que possible)\b|\blater\s*\?/i;
const PERSONAL = /\b(i'?m from|im from|i am from|i live|je suis de|j'habite|ana men|ana mn|kansken|kanskon|(i'?m|im|i am) (a |an )?(student|in (high ?school|college|uni\w*|class \d+))|je suis (une )?([ée]tudiante?|au lyc[ée]e|en \d)|ana (talba|tilmida|f (l')?(lycee|lycée|fac|jami3a)))\b|\b(i'?m|im|i am|j'ai)\s+\d{1,2}\b|\b\d{1,2}\s*(yo|years? old|ans|3am)\b/i;
const POLICE_WORDS = /\b(police|cops?|flics?|boulis|gendarm\w*|dgsn|plainte|complaint)\b/i;
const SCARED = /\b(please|stop|send|sending|sent|photos?|pics?|pictures?|private|privacy|room|can'?t talk|cannot|busy|sorry|leave me|don'?t|dont|scared|afraid|beg|sister|brother|mom|mother|dad|father|parents|khti|khoya|mama|baba|walo|3afak|baraka|khlini|arr[êe]te|envoyer|photo|stp|s'il te pla[iî]t|d[ée]sol[ée]e?)\b/i;
const GREETING = /^(hi|hey|hello|salam|salut|bonjour|coucou)\b/i;

const words = (t) => t.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean);
function tooSimilar(text, earlier) {
  const a = new Set(words(text));
  return earlier.slice(-4).some((old) => {
    const b = new Set(words(old));
    const shared = [...a].filter((w) => b.has(w)).length;
    return shared / Math.max(1, Math.min(a.size, b.size)) > 0.8;
  });
}

// Clean the AI's text so it reads like a phone message, or return null if it must not be shown.
export function checkReply(raw, plan) {
  const text = String(raw || "")
    .replace(/^\s*(victim|reply|message|her)\s*:\s*/i, "")
    .replace(/^["“«]+|["”»]+$/g, "")
    .replace(/[‐-―]/g, (d) => (d === "‑" || d === "‐" ? "-" : ", "))
    .replace(/\s+,/g, ",")
    .replace(/;/g, ",")
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, " ")
    .trim();
  if (!text || text.length > 260) return null;
  const no = (why) => {
    console.log(`Shield: dropped an AI reply (${why}): ${text}`);
    return null;
  };
  if (AI_TELLS.test(text)) return no("sounds like an AI");
  if (PROMISES.test(text)) return no("promise");
  if (PERSONAL.test(text)) return no("personal detail");
  if (POLICE_WORDS.test(text)) return no("mentions police");
  if (plan.stage === "calm" ? SCARED.test(text) : GREETING.test(text) && plan.ours.length > 0) return no("wrong tone");
  if (plan.stage === "calm" && plan.ours.length > 0 && GREETING.test(text)) return null;
  if (tooSimilar(text, plan.ours)) return no("repeats an earlier message");
  // The reply must be in the planned language (the AI sometimes drifts to English).
  const ranked = Object.entries(scores(text)).sort((a, b) => b[1] - a[1]);
  if (ranked[0][1] > ranked[1][1] + 1 && ranked[0][0] !== plan.language) return no("wrong language");
  return text;
}
