# Робот Арена — жоба туралы (Claude Code үшін)

Мұғалімге арналған сабақ ойыны (10–11 сынып, информатика). Оқушылар телефонмен кіріп, өз роботын қарапайым сөзбен үйретеді, кейін роботтар 3D-аренада жарысады. Интерфейс тілі — **қазақша**. Басты талап: **қарапайым, түсінікті** болу.

## Құрылымы
- `server.js` — Node.js 18+, қосымша тәуелділіксіз (http + SSE). **Бөлмелер (rooms):** әр мұғалім `POST /api/room` арқылы бөлме ашады → `{code, pin}`. Барлық API `room` параметрін алады (`/api/join`, `/api/teach`, `/api/guide`, `/api/me`, `/api/events?room=`, `/api/admin` — room + pin). Күй жадта; 8 сағат әрекетсіз бөлме өшеді. `/healthz` — Render тексерісі.
- `public/index.html` — басты бет: оқушы кодты енгізеді / мұғалім «Жаңа ойын ашу». Мұғалім PIN-і `localStorage['ra_pin_'+code]`.
- `public/student.html` — `/play?room=CODE`. `public/teacher.html` — `/teacher?room=CODE`. QR сілтемесі: `base || (localhost ? lan : location.origin) + /play?room=`.
- `topics.js` — дайын тақырыптар (`q`, `hints[]`, `keys`, `answer`).
- `public/robot3d.js`, `public/world3d.js` — 3D робот, сынып, арена, подиум (three.js 0.170, `public/vendor/`).
- `render.yaml`, `package.json` — Render-ге шығару (free web service, `node server.js`).

## Ойын барысы
lobby → teach → race → done → (backToTeach: «Қателерді түзету») → teach → race (2-раунд) ...
Раундтан кейін әр ойыншыда `res[]` (әр сұрақтың нәтижесі) мен `prev` (өткен раунд ұпайы) сақталады. Робот алдымен сүрінген сұрақтарын сұрайды (`nextGuide`).

## Жауапты тексеру
Әдепкі режимде кілт сөздер бойынша тексеріледі. `ANTHROPIC_API_KEY` берілсе, ЖИ режимі қосылады (`aiAnswer`, модель `ROBOT_MODEL`).

## Ескертпелер
- Render free: 15 минут кіріс трафик болмаса ұйықтайды → беттер әр 4 минут сайын `/api/room?code=` сұрайды. SSE үзілсе, клиент 2 секундтан кейін қайта қосылады.
- `node server.js --online` — Cloudflare quick tunnel (`npx cloudflared`), Mac-та әлі тексерілмеген.

## Тексеру
`ASK_MS=1500 REVEAL_MS=2500 node server.js` — жылдам жарыспен тексеру үшін.
