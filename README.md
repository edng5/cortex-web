# Cortex — Edward's interactive portfolio

The home page shows your experience, projects, publications, skills, interests and quotes as
**neurons** in a floating network. Visitors can click a neuron to see details, or turn on the
mic and ask **Cortex**, your AI, a question. Cortex looks up your content in a vector database
(RAG), answers with Claude, speaks the answer aloud and opens the neuron it's talking about.

## Quick start

```bash
npm install
cp .env.example .env        # then paste your ANTHROPIC_API_KEY
npm run ingest              # embeds content/ into data/vectors.json + data/edges.json
npm run dev                 # http://localhost:5173
```

Requires Node 20+. Node 22.17+ is recommended: it lets you upgrade to SvelteKit 3 / Vite 8 later.
The first `ingest` downloads a ~23 MB embedding model into `.cache/`.

## Adding your information

All of it lives in [`content/`](content/README.md). There's one markdown file per neuron, and
fill-in templates are in [`content/_templates/`](content/_templates).

```bash
npm run new-node -- project proj-my-app "My App"   # scaffold from a template
# edit content/projects/proj-my-app.md
npm run ingest                                       # re-embed + recompute edges
```

- Images go in `static/images/` and are referenced as `/images/x.png`.
- Videos: add YouTube/Vimeo URLs or `/videos/x.mp4` files under `videos:`. On desktop, a node's
  pictures and videos float in a column on the left; on screens 1024px and narrower they appear
  inside the info panel.
- Links (GitHub, paper, demo…) go in the `links:` frontmatter list.
- `related:` lists node ids to always connect to. Similarity edges are added automatically.
- Name, contact info, footer links, voice and colours are set in [`src/lib/config/site.ts`](src/lib/config/site.ts).
- Logo: replace [`static/logo.svg`](static/logo.svg).

## How it works

```
Browser                                         Server (SvelteKit, Node)
───────                                         ────────────────────────
mic ─▶ getUserMedia (permission + level meter)
     ─▶ Web Speech API (speech → text)
question ───────── POST /api/ask ──────────────▶ embed question (transformers.js)
                                                 ─▶ cosine search data/vectors.json
                 ◀── SSE: sources ──────────────    (top chunks)
neurons glow                                     ─▶ Claude (claude-opus-5-5), streamed
                 ◀── SSE: focus, delta… ────────    "<focus>node-id</focus> answer…"
speechSynthesis speaks sentence by sentence
node panel pops up for the focus node
```

| Piece | File |
|---|---|
| Neuron graph (d3-force + canvas, moods) | `src/lib/components/NeuralGraph.svelte` |
| Pop-up info panel | `src/lib/components/NodePanel.svelte` |
| Mic / captions / text input | `src/lib/components/CortexDock.svelte` |
| State machine (idle → listening → thinking → speaking) | `src/lib/cortex.svelte.ts` |
| Mic, speech-to-text, text-to-speech | `src/lib/voice/speech.ts` |
| Content loader + graph edges | `src/lib/server/content.ts` |
| Embeddings | `src/lib/server/embeddings.ts` |
| Vector store (swappable) | `src/lib/server/vectorstore.ts` |
| Chunking + retrieval | `src/lib/server/rag.ts` |
| Claude prompt + streaming | `src/lib/server/llm.ts` |
| API endpoint (+ rate limit) | `src/routes/api/ask/+server.ts` |
| Ingest pipeline | `scripts/ingest.ts` |

### Swapping parts

- **Vector DB:** implement the `VectorStore` interface in `vectorstore.ts` (pgvector, Pinecone,
  Qdrant…). The JSON store is fine up to a few thousand chunks.
- **Embeddings:** replace `embed()` in `embeddings.ts`, for example with Voyage AI, then re-run ingest.
- **Voice:** `speech.ts` uses free browser APIs. For a more natural voice, swap `Speaker` for a
  TTS API (e.g. ElevenLabs/OpenAI TTS) behind a server route; for Firefox support swap
  `Recognizer` for server-side Whisper.
- **Model / cost:** set `CORTEX_MODEL` and `CORTEX_EFFORT` in `.env`.

## Cortex's personality and guardrails

Edit [`content/cortex-persona.md`](content/cortex-persona.md). Changes apply to the next question;
no restart or ingest needed.

- **personality / tagline**: how Cortex sounds and acts.
- **About Cortex** (body): the only facts Cortex shares about itself.
- **refusal**: the fixed reply to anything that isn't about Edward or Cortex.
- **blockedMessage**: shown and spoken when chat is disabled.
- **blockedTerms**: words that disable chat instantly, without asking the model.

How it works: every answer starts with a hidden `<scope>` tag the model must write first:
`edward`, `cortex`, `off_topic` or `inappropriate`. Text is held back until the scope is known.
- `edward` / `cortex` → answered (Edward questions only from the knowledge base).
- `off_topic` (or a missing/unknown tag) → the model is stopped and the **refusal** is shown.
- `inappropriate` (or a model safety refusal, or a **blockedTerms** hit) → the visitor's chat is
  disabled for `CORTEX_BLOCK_HOURS` (default 24). This is enforced on the server by IP, and the
  browser remembers it too. The neurons stay clickable.

The block list lives in memory, so restarting the server clears it. Behind a proxy (Fly, Render,
nginx), set adapter-node's `ADDRESS_HEADER=X-Forwarded-For` so visitors are told apart by their real IP.

## Login, question limits, members and the audit log

**Setup**
1. `npm run gen-keys` → adds `AUTH_ENC_KEY` and `AUTH_HMAC_KEY` to `.env` (encryption keys; never
   change them once set, or stored data becomes unreadable; back them up).
2. Set `ORIGIN` to your public URL (e.g. `https://edng5.com`).
3. Email sign-in: set `SMTP_URL` and `EMAIL_FROM`. Without SMTP, codes are printed to the server console.
4. Google sign-in (optional): create an OAuth client (Web) in Google Cloud Console, add the redirect
   URI `<ORIGIN>/auth/google/callback`, and set `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`.
5. Members: `MEMBER_EMAILS=a@x.com,b@y.com` unlocks the hidden **Surprise!** node
   (`content/surprise/surprise.md`, set its `playlist:` URL).

**Limits** (`QUOTA_ANON`, `QUOTA_USER_DAILY`, `QUOTA_MEMBER_DAILY`): 5 questions ever per network
for visitors who aren't logged in, 10 per day when logged in. Failed answers are refunded.

**Security**
- No passwords: Google OAuth 2.0 with PKCE + state, or a single-use 4-digit email code (10 min, stored as an HMAC; 5 wrong tries burns it, 15 a day
  locks the email until the next day, 5 codes an hour).
- Session cookie: 32 random bytes, `HttpOnly`, `SameSite=Lax`, `Secure` over HTTPS, 30 days; only
  its SHA-256 hash is stored.
- Emails, IPs and prompt text are AES-256-GCM encrypted at rest; lookups use HMAC blind indexes.
- Members-only nodes are never sent to, or searched for, anyone else (including in Cortex's answers).
- Sign-in emails are rate-limited per IP and per address.

**Audit log**: logins, sign-in code requests, logouts, every Cortex prompt (with its outcome),
blocks and limit hits. Read it with `npm run audit -- --days 7 [--event chat_prompt]`. Entries
older than 90 days are deleted automatically (hourly).

**Save backups**: signed-in players' progress (the arcade games, FishMart, SpeakEase AI) is backed
up once a day, just before a save replaces it; the two newest backups are kept and older ones
purged. To roll a save back: `npm run saves:rollback -- --email player@example.com` lists their
saves and backups; add `--game <name> [--backup 1|2]` to preview, and `--apply` to do it (the save
it replaces is kept as a backup, so it can be undone).

Data lives in `data/app.db` (SQLite, git-ignored). Behind a proxy, set adapter-node's
`ADDRESS_HEADER=X-Forwarded-For` so visitors are told apart by their real IP.

## SpeakEase AI (/speakeaseai)

A web edition of the SpeakEase mobile app (end of support on iOS and Android) on the same
`GEMINI_API_KEY`: replies, speech recognition with per-word pronunciation scores, corrections,
suggestions, translations, Phrase Quest phrases and the dictionary use the text model. Easso speaks
with a Gemini TTS voice; every other character is Cortex and speaks with Cortex's browser voice, which
also takes over (with a note) when Easso's voice is out of quota. Gemini's free tier allows only ~10
TTS requests a day per model, so turn on billing for Easso's voice to last. Prompts are in
`src/lib/server/speakease-prompts.ts`, the characters in `src/lib/speakease/data.ts`, and the API is
`src/routes/api/speakease/[action]`, rate limited per visitor. Progress (chats for 30 days, goals,
streak, XP, badges, energy, phrase levels) is kept in the visitor's browser.

## Notes

- **Browser support:** speech recognition works in Chrome, Edge and Safari. Chrome sends the
  audio to Google's speech service. On other browsers, visitors can type their question.
- **Mic permission** needs HTTPS in production (localhost is exempt).
- **Cost control:** `/api/ask` is rate-limited per IP (`CORTEX_RATE_LIMIT`, default 20 per 10 min)
  and questions are capped at 500 characters. Set a spend limit in the Anthropic Console too.
- **Refusals:** requests opt in to server-side fallback (`fallbacks: "default"`), so a
  safety-classifier false positive is retried on Anthropic's recommended fallback model.
- **Deploy:** `npm run build && npm start` (adapter-node). Works on Fly.io, Render, Railway,
  or a VPS. Ship the `content/`, `data/` and `.cache/` folders, or run `npm run ingest` at build time.

## Brainstack

Six short puzzles a day, the same for everyone in the world, graded on the day's curve. It opened on 18
December 2026 (`FIRST_DAY` in `src/lib/server/brainstack/clock.ts`, stack number 1). Set
`BRAINSTACK_OPEN=0` to close it if you ever have to.

- **The day** is made once, at random, and kept in the database (`bs_days`), so nobody can work it out
  from the code. It changes at midnight UTC for the whole world. Answers never reach the browser.
- **Rounds** live in `src/lib/server/brainstack/rounds` (making and marking) and
  `src/lib/games/brainstack/rounds` (playing). A new kind needs an entry in
  `src/lib/games/brainstack/types.ts`, a maker, and a component. Try any round from the link at the
  bottom of the game's home screen (development only).
- **Families**: Knowledge (places included), Logic, Cognition (words and math),
  Visual, Speed, Auditory. A day has at
  least four of them, two at most from any, and at most one round that's chess, about places, or has
  to be heard. A round to be heard carries a quiet one for players who can't listen.
- **Checks**: `npx tsx --tsconfig tsconfig.json scripts/brainstack/check.ts` (every kind of puzzle and
  400 days of lineups) and `scripts/brainstack/simulate.ts <folder>` (pretend players, streaks, cards,
  leagues, in a throwaway database).
- **This Week** (news) looks after itself: every four days, when someone opens the game, the server writes
  new questions from Wikipedia's Current events with the same Gemini key and model as Cortex, checks them,
  and puts them to use. Nobody reads them first; `src/lib/server/brainstack/news.ts` says what a question
  has to pass. Without a key, or with too few that pass, the round just doesn't come up. Set
  `BRAINSTACK_NEWS=0` to stop it. `scripts/brainstack/news.ts` shows the current questions, and can remove
  them or add your own.
- **Packs**: one card a week for guests, three with an account, and a welcome pack of three the first time
  an account plays. `packSize` and `HAND_MAX` in `src/lib/games/brainstack/types.ts`.
- **The question banks grow by themselves** (`src/lib/server/brainstack/write.ts`): when someone opens the
  game and a bank is running low, the server writes a few more, checks them and keeps them in the database
  (`bs_bank`), so nothing has to be pushed. At most one batch every two hours. Nothing is thrown away: old
  questions come back, longest ago first, once everything newer has been played. `BRAINSTACK_WRITE=0` stops
  it. Nobody reads the new ones first, so players can report a mistake; three reports set a written question
  aside. `scripts/brainstack/bank.ts` shows how full each bank is, what's been written and what's been
  reported. Not covered: Sort It and Sorting Lab (too open to argument to check this way) and everything
  that needs pictures or recordings (logos, sounds, tunes, photos).
- **Friends** (`src/lib/server/brainstack/social.ts`): tapping a player on a board opens their card (strengths,
  streak, badges), where they can be asked to be friends. The bell holds requests and a feed of best days,
  streaks, badges, podiums, promotions and rare cards (`events.ts`), which friends can react to. Cards need a
  login to see, a setting keeps stats to friends only, and a friend's score today stays hidden until yours is
  in. Only a random public id ever leaves the server, never the account's own. A friend code still adds
  someone at once: handing it over is the yes.
- **Captcha**'s letters are drawn stroke by stroke on the server, so the page never holds the answer. Its photos are
  Wikimedia Commons quality images, each looked at before use (`scripts/brainstack/fetch-captcha.mjs`) and
  credited after the round.
- **Members** (`MEMBER_EMAILS`) can start their Brainstack progress over from their page. Today's stack can then
  be played again, and counts. Cards and opened packs stay, so it can't be used to farm packs.
  They can also try any kind of round from its settings. Nothing there counts, and This Week and On This Day are
  held back, since their questions are the ones the day's stack uses.
- **Cards** are listed with their odds in `CARDS` (`src/lib/games/brainstack/types.ts`). All are played in a round
  except Streak Shield (works by itself) and Fresh Start (the rarest: used from the home screen, it blanks the
  strengths graph and nothing else, and takes up no room in the hand).
- **Answers that aren't on the list** (Rare Pick, Crowd Mind: `src/lib/server/brainstack/judge.ts`) still score if
  they're sensible: first by being another way of saying one that is, then from a much longer list
  (`data/crowd-more.ts`), then by a quick look from Gemini, whose ruling is kept. If it can't be asked, anything
  that looks like an answer gets a few points' benefit of the doubt.
- **Gemini's allowance**: the free plan has 500 requests a day for the whole site, so Brainstack keeps to 160
  (`BRAINSTACK_AI_DAILY`), and writing questions stops at 60% of that. It counts them in `bs_ai`, and stops
  asking when Google says the day's are gone. While developing, nothing is written unless `BRAINSTACK_WRITE=1` or
  `BRAINSTACK_NEWS=1`, since it's the same allowance.
- **Typed answers** put small slips right by themselves. A bigger one is asked about once ("Did you mean…?"),
  but never for a real word, so it can't give an answer away.
- **Scores** come from the server only. Accounts' best day, best streak and monthly points in each category
  also go on the games menu's scoreboard.
- **Content** is in `src/lib/server/brainstack/data`; the other scripts in `scripts/brainstack` say how
  each file was made. Photos and logos are in `data/brainstack/pics`, recordings in
  `data/brainstack/sounds` (Wikimedia Commons, free licences; who made each is in `pics.json`,
  `logos.json` and `sounds.json`). Logos are their owners' trademarks, shown only to be named. Tunes are
  all out of copyright, and Quick Sketch's judge is
  `src/lib/games/brainstack/sketch.ts` (it runs in the page: no AI service).
