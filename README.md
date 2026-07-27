# RecruitAI — Intelligent Autonomous Sourcing 🚀

RecruitAI is a full-stack, AI-powered recruitment platform designed to automate the process of finding, filtering, and engaging with top-tier talent on LinkedIn. Instead of relying on naive keyword searches, RecruitAI acts as an autonomous recruiter—understanding the semantic intent behind your search, strictly filtering candidates based on their current roles and companies, and mathematically scoring them before generating personalized outreach messages.

![RecruitAI Demo](demo.gif)

---

## ✨ Key Features

*   **Intelligent Prompt Parsing:** Uses semantic mapping to understand job titles (e.g., searching for "AI Engineer" automatically includes "Machine Learning Engineer", "LLM Engineer", etc.).
*   **Strict Constraint Filtering:** Enforces strict filters on **Current Role**, **Current Company**, and **Experience Range**. If you ask for a Google employee with 8+ years of experience, the engine will ruthlessly reject candidates who don't meet those exact criteria.
*   **Transparent Weighted Scoring:** Candidates are ranked using a multi-factor algorithm (Role, Company, Experience, Skills, Seniority). Every candidate card includes a detailed ✓/✗ breakdown explaining exactly why they received their score.
*   **Real-time Streaming UI:** Built with an elegant, Tailwind CSS-powered interface that consumes Server-Sent Events (NDJSON streams) to display real-time progress as the AI searches, filters, and ranks candidates.
*   **AI Auto-Sourcing Mode:** A fully autonomous mode that parses your prompt, finds the top 3 best-matching candidates, and automatically drafts personalized LinkedIn outreach messages for them in a single click.

---

## 🏗 Architecture

RecruitAI follows a lightweight client-server architecture:

*   **Backend:** Python / Flask
*   **Search Engine:** DuckDuckGo Search API (`ddgs`) targeting `site:linkedin.com/in` (bypassing the need for expensive commercial APIs).
*   **Database:** SQLite (`recruitai.db`) for tracking candidate metrics and campaign status.
*   **Frontend:** Single Page Application (SPA) built with Vanilla JavaScript and Tailwind CSS, served directly by Flask.

---

## 🚀 Getting Started

### Prerequisites
*   Python 3.8+
*   pip

### Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/HarshithaNellore/Recruitment-automation.git
   cd Recruitment-automation
   ```

2. **Install dependencies:**
   ```bash
   pip install -r requirements.txt
   ```
   *(Note: Ensure you have `Flask`, `duckduckgo_search`, `python-dotenv`, and `requests` installed).*

3. **Environment Setup:**
   Create a `.env` file in the root directory and add your LinkedIn API credentials (if you plan to use the automated outreach feature):
   ```env
   LINKEDIN_CLIENT_ID="your_client_id"
   LINKEDIN_CLIENT_SECRET="your_client_secret"
   LINKEDIN_REDIRECT_URI="http://127.0.0.1:5000/api/linkedin/callback"
   LINKEDIN_ACCESS_TOKEN=""
   ```

4. **Run the application:**
   ```bash
   flask run
   ```
   Or explicitly:
   ```bash
   python app.py
   ```

5. **Access the Dashboard:**
   Open your browser and navigate to `http://127.0.0.1:5000`.

---

## 🧠 How the Search Engine Works

Unlike traditional search tools, RecruitAI uses a **Filter-then-Rank** pipeline to ensure maximum accuracy:

1.  **Constraint Extraction:** The `PromptParser` breaks down natural language into explicit rules.
2.  **Web Fetching:** The backend dynamically injects seniority hints (e.g., prepending "Senior") into DuckDuckGo queries to fetch high-quality LinkedIn profiles.
3.  **Mandatory Filtering (Phase 1):** The engine parses the LinkedIn page title to extract the candidate's *current* role and company. Candidates failing mandatory constraints are dropped immediately.
4.  **Weighted Scoring (Phase 2):** Survivors are scored out of 95 points based on alignment with the prompt.
5.  **Streaming:** Progress and results are streamed back to the client via `application/x-ndjson`.

---

## 🔒 Security & Privacy

*   **No Web Scraping:** This tool relies on public search engine indexing (DuckDuckGo), respecting LinkedIn's primary domain boundaries.
*   **Credential Safety:** The `.gitignore` file is configured to prevent `.env` files and SQLite databases from being pushed to version control.

---

## 🤝 Contributing

Contributions, issues, and feature requests are welcome! 
Feel free to check [issues page](https://github.com/HarshithaNellore/RecruitAI/issues) if you want to contribute.

## 📝 License

This project is licensed under the MIT License.
