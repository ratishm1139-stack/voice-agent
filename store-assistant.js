import { readFileSync, appendFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
const stores = JSON.parse(readFileSync(new URL('./stores.json', import.meta.url), 'utf8'));
const ordersFile = new URL('./demo-orders.jsonl', import.meta.url);
const products = [
    { id: 'milk', ta: 'பால்', re: /\bmilk\b|பால்/iu },
    { id: 'chicken', ta: 'சிக்கன்', re: /\bchicken\b|சிக்கன்|கோழி/iu },
    { id: 'rice', ta: 'அரிசி', re: /\brice\b|அரிசி/iu },
    { id: 'eggs', ta: 'முட்டை', re: /\beggs?\b|முட்டை/iu },
    { id: 'tomato', ta: 'தக்காளி', re: /\btomato(?:es)?\b|தக்காளி/iu },
    { id: 'banana', ta: 'வாழைப்பழம்', re: /\bananas?\b|வாழைப்பழம்|வாழைப்பழங்கள்/iu },
    { id: 'bread', ta: 'ரொட்டி', re: /\bbread\b|ரொட்டி/iu },
    { id: 'sugar', ta: 'சர்க்கரை', re: /\bsugar\b|சர்க்கரை/iu },
    { id: 'potato', ta: 'உருளைக்கிழங்கு', re: /\bpotato(?:es)?\b|உருளைக்கிழங்கு/iu }
];
const yes = /^(?:yes|yeah|yep|okay|ok|sure|confirm|ஆமாம்|ஆமா|ஆம்|சரி|உறுதி|ஓகே|கன்ஃபர்ம்|கன்ஃபார்ம்|பண்ணு|பண்ணுங்க)(?:[\s,.!?]|$)/iu;
const no = /^(?:no|nope|cancel|stop|இல்லை|இல்ல|வேண்டாம்|வேணாம்|ரத்து|கேன்சல்)(?:[\s,.!?]|$)/iu;
function quantityOf(text, bare = false) {
    const units = /(?:\b(?:\d+(?:\.\d+)?|one|two|three|four|five|half)\s*(?:litres?|liters?|kg|kilos?|kilograms?|grams?|pieces?|packs?|dozen|loaves?)\b|(?:ஒரு|ஒன்று|இரண்டு|மூன்று|நான்கு|ஐந்து|அரை|\d+(?:\.\d+)?)\s*(?:லிட்டர்|கிலோ|கிராம்|பாக்கெட்|டஜன்|எண்ணிக்கை))/iu;
    const match = text.match(units);
    if (match) return match[0];
    return bare && /^(?:\d+(?:\.\d+)?|one|two|three|four|five|half|ஒன்று|ஒரு|இரண்டு|மூன்று|நான்கு|ஐந்து|அரை)[.! ]*$/iu.test(text) ? text.replace(/[.! ]+$/u, '') : null;
}
function available(product) { return stores.filter(s => s.items.includes(product.id)); }
function itemName(product, tamil) { return tamil ? product.ta : product.id; }
function listing(product, tamil) {
    const names = available(product).map((s, i) => `${i + 1}. ${tamil ? s.tamilName : s.name}`).join(', ');
  return tamil ? `சரி, டெமோ லிஸ்ட்ல ${product.ta} இந்த கடைகள்ல இருக்கு: ${names}. இது சாம்பிள் தகவல் தான்; நிஜ ஸ்டாக் அல்லது தரம் செக் பண்ணல. எந்த கடை வேணும்?` : `In the demo catalogue, ${product.id} is listed at: ${names}. This is sample data, not verified stock or quality. Which store would you like?`;
}
function chooseStore(raw, choices) {
    const lower = raw.toLowerCase();
    const named = stores.find(s => lower.includes(s.name.toLowerCase()) || raw.includes(s.tamilName));
    if (named) return choices.find(s => s.id === named.id) || null;
  const ordinals = [/^(?:(?:the\s+)?(?:first|1|முதல்|முதலாவது|முதலில்|பர்ஸ்ட்|ஃபர்ஸ்ட்)(?:\s|[,.!?]|$)|(?:one|ஒன்று|ஒண்ணு)(?:\s+(?:one|store|shop|கடை))?[.! ]*$)/iu, /^(?:(?:the\s+)?(?:second|2|இரண்டாவது|ரெண்டாவது|செகண்ட்)(?:\s|[,.!?]|$)|(?:two|இரண்டு|ரெண்டு)(?:\s+(?:one|store|shop|கடை))?[.! ]*$)/iu, /^(?:(?:the\s+)?(?:third|3|மூன்றாவது|மூணாவது|தேர்ட்)(?:\s|[,.!?]|$)|(?:three|மூன்று|மூணு)(?:\s+(?:one|store|shop|கடை))?[.! ]*$)/iu];
      const index = ordinals.findIndex(re => re.test(raw));
    return index >= 0 ? choices[index] || null : null;
}
function preview(memory, tamil) {
    const product = products.find(p => p.id === memory.product);
    const store = stores.find(s => s.id === memory.store);
  return tamil ? `சரி, ${store.tamilName}ல இருந்து ${memory.quantity} ${product.ta}. இது டெமோ மட்டும் தான்; இங்கே சேவ் ஆகும், கடைக்கு போகாது, டெலிவரியும் புக் ஆகாது. அட்ரஸ் சொல்ல வேண்டாம். கன்ஃபர்ம் பண்ணலாமா, இல்ல கேன்சல் பண்ணலாமா?` : `Demo home-delivery request: ${memory.quantity} ${product.id} from ${store.name}. Say confirm or cancel. It will be saved only on this computer, not sent to a store, and no real delivery is booked. Please do not give an address.`;
    }
    export function makeStoreReply(text, memory = {}) {
        const raw = String(text || '').trim();
        const lower = raw.toLowerCase();
        const tamil = /[\u0B80-\u0BFF]/u.test(raw) || ((yes.test(raw) || no.test(raw) || !/[a-z]/i.test(raw)) && memory.tamil === true);
        if (!raw) return tamil ? 'சாரி, சரியா கேட்கல. இன்னொரு தடவை சொல்லுங்களேன்.' : 'Please say that again.';
        if (/^(?:hello|hi|hey|வணக்கம்|ஹலோ)[.! ]*$/iu.test(raw)) return tamil ? 'ஹாய், நான் குரல். என்ன வேணும் சொல்லுங்க?' : 'Hello, I am Kural. What item would you like?';
        if (/(?:what did i (?:first )?(?:ask|say)|what was my first request|முதலில்.*(?:கேட்ட|சொன்ன))/iu.test(raw)) return memory.firstRequest ? (tamil ? `நீங்கள் முதலில் சொன்னது: ${memory.firstRequest}` : `You first said: ${memory.firstRequest}`) : (tamil ? 'முதல் கோரிக்கை நினைவில் இல்லை.' : 'I do not have a first request yet.');
        if (!memory.firstRequest && !yes.test(raw) && !no.test(raw)) memory.firstRequest = raw;
        memory.tamil = tamil;
        if (no.test(raw)) { memory.stage = null; memory.product = null; memory.quantity = null; memory.store = null; return tamil ? 'சரி, டெமோ ரிக்வெஸ்ட்டை கேன்சல் பண்ணிட்டேன்.' : 'The demo request was cancelled.'; }
        if (memory.stage === 'confirm' && yes.test(raw)) {
            try { appendFileSync(ordersFile, JSON.stringify({ id: randomUUID(), demo: true, createdAt: new Date().toISOString(), store: memory.store, product: memory.product, quantity: memory.quantity }) + '\n', 'utf8'); } catch (error) { return tamil ? 'டெமோ கோரிக்கையை சேமிக்க முடியவில்லை.' : 'Could not save the demo request locally.'; }
            memory.stage = null; memory.product = null; memory.store = null; memory.quantity = null;
            return tamil ? 'சரி, டெமோ ரிக்வெஸ்ட் இந்த கம்ப்யூட்டர்ல சேவ் ஆயிடுச்சு. கடைக்கு அனுப்பல; நிஜ டெலிவரியும் புக் ஆகல.' : 'The demo request was saved on this computer. It was not sent to a store and no delivery was booked.';
            }
            const product = products.find(p => p.re.test(lower));
            if (product) { if (memory.product !== product.id) memory.quantity = null; memory.product = product.id; memory.quantity = quantityOf(raw) || memory.quantity; memory.store = null; memory.stage = 'choose'; return listing(product, tamil); }
            const current = products.find(p => p.id === memory.product);
            if (memory.stage === 'choose' && current) {
                const store = chooseStore(raw, available(current));
                if (!store) return listing(current, tamil);
                memory.store = store.id; memory.quantity = quantityOf(raw) || memory.quantity;
                if (!memory.quantity) { memory.stage = 'quantity'; return tamil ? `எவ்வளவு ${current.ta} வேணும்? அளவையும் சேர்த்து சொல்லுங்க.` : `How much ${current.id} would you like? Please include the quantity and unit.`; }
                memory.stage = 'confirm'; return preview(memory, tamil);
            }
            if (memory.stage === 'quantity' && current) {
                const quantity = quantityOf(raw, true);
                if (!quantity) return tamil ? 'எவ்வளவு வேணும்னு சொல்லுங்க, ஒரு கிலோ மாதிரி.' : 'Please say a quantity, for example one kilo.';
                memory.quantity = quantity; memory.stage = 'confirm'; return preview(memory, tamil);
            }
            if (memory.stage === 'confirm') return preview(memory, tamil);
            return tamil ? 'சாரி, அது புரியல. டெமோல பால், சிக்கன், அரிசி, முட்டை, தக்காளி, வாழைப்பழம், ரொட்டி, சர்க்கரை, உருளைக்கிழங்கு இருக்கு. இதுல என்ன வேணும்?' : 'The demo has milk, chicken, rice, eggs, tomato, banana, bread, sugar and potato. Which item would you like?';
            }
            