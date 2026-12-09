# Sentra: protection against sextortion

Hackathon prototype on cyberviolence. Three tools, one for each stage of an attack:

| Tool | When | What it does |
|---|---|---|
| **Detect** | Before | Scores a suspicious profile from the red flags of sextortion accounts. |
| **Shield** | During | Suggests calm replies that buy time and get the blackmailer to reveal bank details, phone numbers, names and accounts. The victim approves every message. |
| **Evidence** | After | Builds a timestamped report with a SHA-256 fingerprint, to print as PDF for E-Blagh (DGSN) or the police. |

## Run it

Needs Node.js 22 or later.

```powershell
npm install
npm start
```

Then open http://localhost:3001.

### Turn on the AI (optional)

Copy `.env.example` to `.env` and set `ANTHROPIC_API_KEY`. Shield then writes its replies with Claude (`claude-opus-5-5`). Without a key, or if the internet drops during the demo, Shield uses scripted English replies, so the demo always works.

## Demo flow (about 2 minutes)

1. **Detect:** click **Try the example link** (or paste `https://www.instagram.com/adam.style_22/` and click **Analyze**). The score is 87%, high risk.
2. **Shield:** click **Demo: simulate blackmailer**, then **Approve & copy**. Repeat four times. Watch the demand for more photos, the RIB, phone, name and linked account appear under **Collected for the police**.
3. **Evidence:** click **Generate report**, then **Print / Save as PDF**.

Click **New case** in the top bar to start again.

## Notes

- The case is stored only in the browser (localStorage); nothing is sent anywhere except the conversation text to the Claude API when the AI is on.
- Detect works from the profile link. Reading a real profile's numbers automatically needs an agreement with the platform, so the example link uses demo profile data; for any other link, Detect scores the link itself plus what the victim adds under "Add what you saw".

## Presentation

The pitch deck is in [`presentation/`](presentation/): [PDF](presentation/Sentra-Pitch.pdf) and [PowerPoint](presentation/Sentra-Pitch.pptx) (speaker notes in Darija).
