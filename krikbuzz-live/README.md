# Krikbuzz Live
Node, Express, ws and SQLite (built into Node 22.13+). One persistent process serves the API, WebSocket and web client.

## Run
    npm install
    cp .env.example .env    # fill it in
    node --env-file=.env server.js
    npm test                # cricket rules
    npm run load            # with the server running

## Deploy
Use a host that runs a persistent process. Start command `npm start`, set the env vars, and point DB_PATH at a persistent disk.

## Design answers
- **Reconnect:** the client sends its last seq. The server reads and sends missed balls, then subscribes the socket in the same synchronous block, so nothing slips between.
- **No invented stats:** the LLM only classifies the question. Code computes every number and writes the answer. Unknown questions are refused.
- **At 100,000 fans:** the single process's fan-out breaks first (CPU, memory, bandwidth), then SQLite writes and in-memory rate limits. Fix: one simulator, many WebSocket nodes fed by Redis pub/sub, Postgres, Redis rate limits.
- **Over numbering:** `over` is 1-based in the API; the UI shows cricket notation.

## Limits
If the LLM is unavailable, commentary uses templates and moderation uses a word list only. Ask covers the current innings. No Redis, innings summary, PWA or auth rate limiting yet.
