# Quiz Time

A responsive, accessible web-based trivia game powered by the [Open Trivia Database (OpenTDB)](https://opentdb.com) API. Players can customize their quiz experience by selecting the number of questions, category, difficulty, and question type, with real-time visual feedback and cumulative score tracking.

---

## Features

- **Customizable Quiz Setup:** Filter trivia rounds by question count (`5`, `10`, `15`, or `20`), category (24+ topics), difficulty (`Easy`, `Medium`, `Hard`), and format (`Multiple Choice` or `True/False`).
- **Smart OpenTDB Session & Error Handling:**
  - Automatically requests and reuses OpenTDB session tokens in `sessionStorage` to prevent duplicate questions across rounds.
  - Handles API response codes gracefully—including automatic token regeneration on expiration (`Code 3`), token resets when a question pool is exhausted (`Code 4`), dynamic fallback sizing via `api_count.php` when a category has fewer questions than requested (`Code 1`), and passive retry backoff on rate limits (`HTTP 429` / `Code 5`).
- **Interactive Feedback & Progress Tracking:**
  - Instant visual answer validation (green for correct, red for incorrect with automatic reveal of the right answer).
  - Cumulative progress meter (`grade-rails`) that fills dynamically as the player scores points.
  - Mid-quiz exit (`Quit Quiz`) with safe timer cleanup and instant zero-reload restarts.
- **Accessible & Responsive Design:**
  - Full keyboard navigation (`Tab`, `Enter`, and `Space`) for selecting answers.
  - Fluid typography (`clamp()`) and touch-safe hover states (`@media (hover: hover)`) for seamless play on mobile and desktop.

---

## Project Structure

```text
quiz-time/
├── index.html          # Complete single-page UI, styles, and application logic
├── category.json       # Local lookup mapping OpenTDB category names to IDs
└── README.md
```

---

## Getting Started

Because the app fetches `category.json` over HTTP, serve the directory using a local development server rather than opening `index.html` directly via `file://`:

1. Clone or download the repository:
   ```bash
   git clone https://github.com
   cd quiz-time
   ```
2. Start a local server (e.g., VS Code **Live Server** extension, or Python's built-in HTTP server):
   ```bash
   python -m http.server 5500
   ```
3. Open `http://127.0.0.1:5500` in your browser.

---

## Acknowledgments

- Trivia questions and category data provided by [Open Trivia Database](https://opentdb.com) (CC BY-SA 4.0).


## Author
**Faruq Bashir (Mr Ritzy)**.
