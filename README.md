## YouTube Quiz Pipeline

Interactive quiz pipeline for a long MCQ YouTube video, with both a first-five-minute pilot path and a full-video path.

## Final State

There are now two frontend outputs:

1. `full_quiz.html`
   A standalone snapshot with embedded data. Use this if you only want the quiz to work immediately.
2. `frontend/`
   A frontend-dev handoff with separate HTML, CSS, JS, and external quiz data.

For styling work, the editable surface is:

- `frontend/index.html`
- `frontend/styles.css`
- `frontend/quiz.js`
- `data/quiz/full_quiz.json`

`data/quiz/full_quiz.json` is the source of truth for quiz content.

### Workflow

1. Download the source audio with `yt-dlp`.
2. Trim the first five minutes for the pilot, or split the full audio into chunks for transcription.
3. Transcribe with OpenAI speech-to-text using the API key from `~/.codex/auth.json`.
4. Parse the transcript into structured MCQ JSON.
5. Write any malformed transcript blocks into a review queue.
6. Build a standalone HTML quiz and keep a split frontend for iterative styling work.

### Commands

```bash
uv run main.py prepare
uv run main.py transcribe
uv run main.py build-html --quiz-file data/quiz/pilot_quiz.json
uv run main.py pilot
uv run main.py prepare-full
uv run main.py --chunk-seconds 300 transcribe-full
uv run main.py --chunk-seconds 300 parse-full
uv run main.py serve
```

## Recommended Full Run

```bash
uv run main.py --chunk-seconds 300 transcribe-full
uv run main.py --chunk-seconds 300 parse-full
uv run main.py build-html --quiz-file data/quiz/full_quiz.json --output full_quiz.html
```

## Frontend Dev Handoff

Run:

```bash
uv run main.py serve
```

Then open:

```text
http://127.0.0.1:8000/frontend/index.html
```

The split frontend fetches `../data/quiz/full_quiz.json`, so it should be served over HTTP instead of opened directly with `file://`.

## Key Outputs

- `data/transcripts/full_transcript.txt`
- `data/quiz/full_quiz.json`
- `data/quiz/full_quiz_review_queue.json`
- `data/quiz/full_quiz_manual_overrides.json`
- `full_quiz.html`
- `frontend/index.html`
- `frontend/styles.css`
- `frontend/quiz.js`
