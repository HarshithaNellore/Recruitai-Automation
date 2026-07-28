# RecruitAI: Autonomous LinkedIn Sourcing & Outreach

![RecruitAI Demo](./recruitAi.gif)

RecruitAI is a powerful, AI-driven recruitment automation platform. It allows recruiters to use plain-English prompts to search, rank, and autonomously reach out to hyper-targeted candidates on LinkedIn. 

It is completely stateless, extremely lightweight, and utilizes a stunning Glassmorphic UI.

---

## 🌟 Key Features

* **Natural Language Parsing**: Just type what you want (e.g., *"Find me 10 Senior Java Developers from Siemens, Amazon, or Meta"*). The system uses the **Groq API (Llama 3.3)** to instantly parse your requirements.
* **Intelligent Auto-Sourcing**: Uses **SerpAPI** to perform parallel Google X-Ray searches across LinkedIn to find matching candidates. 
* **Equal Representation**: Ensures search results don't heavily favor larger companies (like Amazon). If multiple companies are specified, RecruitAI queries each independently and round-robin sorts the final list so you get perfectly balanced results.
* **Custom Candidate Count**: Supports exact candidate targets (e.g., extracting exactly 15 candidates).
* **AI Message Generation**: Uses LLMs to draft personalized, hyper-contextual outreach messages for every single candidate.
* **Autonomous LinkedIn Automation**: Uses **Playwright** to headlessly log into your LinkedIn, navigate to the targeted candidates, click "Connect", and send the personalized messages automatically.
* **Premium UI**: Built with Next.js and Tailwind, featuring deep mesh gradients, glassmorphism (`backdrop-blur`), skeleton loaders, and staggered Framer-like animations.

---

## 🛠️ Technology Stack

* **Frontend**: Next.js 14 (App Router), React, Tailwind CSS (Glassmorphic design)
* **Backend**: NestJS, TypeScript
* **Search Engine**: SerpAPI (Google Search API)
* **AI Engine**: Groq API (Llama 3.3)
* **Browser Automation**: Playwright

---

## 🚀 Getting Started

### Prerequisites

You will need the following API keys set up in your `.env` file at the root of the project:

```env
GROQ_API_KEY="your_groq_api_key"
SERPAPI_KEY="your_serpapi_key"
LINKEDIN_EMAIL="your_linkedin_login_email"
LINKEDIN_PASSWORD="your_linkedin_password"
```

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

1. **Start the Backend (NestJS)**
   ```bash
   cd backend
   npm run start:dev
   ```
   The backend will run on `http://localhost:5000`.

2. **Start the Frontend (Next.js)**
   ```bash
   cd frontend
   npm run dev
   ```
   The frontend will run on `http://localhost:3000`.

Open your browser to `http://localhost:3000` and start auto-sourcing!

---

## 📝 Architecture Notes

* **Stateless Design**: RecruitAI operates without a database. Every query runs dynamically in real-time, pulling live data from the web and avoiding stale candidate pools.
* **Headless Automation**: The Playwright automation script runs in headless mode to maximize speed, though it can be configured to run headfully for debugging purposes.

---

*Built by your AI Pair Programmer.*
