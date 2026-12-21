# RecruitAI: AI-Powered LinkedIn Sourcing & Outreach Drafts

![RecruitAI Demo](./RecruitAI.gif)

RecruitAI is a stateless recruitment sourcing and outreach drafting platform. It lets recruiters enter plain-English prompts to parse search criteria, source matching LinkedIn profiles via SerpAPI, rank candidates, generate personalized outreach messages, and copy each message to send manually on LinkedIn.

---

## Key Features

* **Natural Language Parsing**: Type what you need (e.g., *"Find me 10 Senior Java Developers from Siemens, Amazon, or Meta"*). The backend uses the **Groq API** (`openai/gpt-oss-120b` by default, configurable via `GROQ_MODEL`) to extract role, companies, location, experience, skills, and target count, with a regex fallback parser when Groq is unavailable.
* **Intelligent Sourcing & Ranking**: Uses **SerpAPI** to search LinkedIn profiles and ranks candidates across role, company, experience, skills, and seniority.
* **Equal Company Representation**: When multiple companies are specified, RecruitAI queries each company independently so larger companies do not crowd out smaller ones.
* **AI Outreach Message Generation**: Calls `/api/generate-messages` via Groq to draft personalized outreach messages for each candidate (with template fallbacks and a UI warning if fallback mode is used), plus a one-click **Copy & Send** button that copies the message and opens the candidate's LinkedIn profile.

---

## Technology Stack

* **Frontend**: Next.js 16 (`16.2.12`, App Router), React 19, Tailwind CSS 4
* **Backend**: NestJS 11, TypeScript
* **Search Engine**: SerpAPI (Google Search API)
* **AI Engine**: Groq API (`openai/gpt-oss-120b` default via `GROQ_MODEL`)

---

## Getting Started

### Prerequisites

Copy `.env.example` to `.env` at the root of the project and set your values:

```env
GROQ_API_KEY=
GROQ_MODEL=
SERPAPI_KEY=
PORT=
FRONTEND_URL=
```

* `GROQ_MODEL` defaults to `openai/gpt-oss-120b` if omitted.
* `PORT` defaults to `5000` if omitted.
* `FRONTEND_URL` defaults to `http://localhost:3000,http://127.0.0.1:3000` if omitted.

### Installation

1. **Install Backend Dependencies:**
   ```bash
   cd backend
   npm install
   ```

2. **Install Frontend Dependencies:**
   ```bash
   cd frontend
   npm install
   ```

### Running the Application

1. **Start the Backend (NestJS):**
   ```bash
   cd backend
   npm run start:dev
   ```
   The backend runs on `http://localhost:5000` (or `PORT`).

2. **Start the Frontend (Next.js):**
   ```bash
   cd frontend
   npm run dev
   ```
   The frontend runs on `http://localhost:3000`.

### Running Tests

Run the backend Jest unit tests from `backend/`:

```bash
cd backend
npm test
```

---

## Architecture Notes

* **Stateless Design**: RecruitAI operates without a database; queries run dynamically in real time.
