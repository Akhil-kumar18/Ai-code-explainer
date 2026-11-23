# AI Code Explainer

AI Code Explainer is a web application designed to help developers, students, and code reviewers instantly understand, debug, fix, optimize, and analyze the complexity of code snippets across multiple programming languages using Generative AI.

---

## 🛠️ Technology Stack

* **Frontend**: HTML5, CSS3, JavaScript (Vanilla ES6+)
* **Backend**: Python 3.x, Django 5.x / 6.x
* **Database**: SQLite3
* **Generative AI Engine**: Google Gemini API (`google-genai` SDK)

---

## 📁 Directory Structure

```
AI Code Explainer/
├── manage.py                   # Django CLI administrative entrypoint
├── db.sqlite3                  # SQLite Database
├── requirements.txt            # Python dependencies (Django, google-genai, python-dotenv)
├── .env                        # Environment variables (GEMINI_API_KEY, SECRET_KEY)
├── .env.example                # Template for environment variables
├── .gitignore                  # Git exclusion rules
├── README.md                   # Setup and usage documentation
│
├── code_explainer/             # Django Project Package
│   ├── __init__.py
│   ├── settings.py             # Settings, static/templates paths, database config
│   ├── urls.py                 # Core routing
│   ├── wsgi.py                 # WSGI application entrypoint
│   └── asgi.py                 # ASGI application entrypoint
│
├── analyzer/                   # Django Application Package
│   ├── migrations/             # Database migrations
│   │   ├── 0001_initial.py
│   │   └── __init__.py
│   ├── __init__.py
│   ├── admin.py                # Admin registration for CodeAnalysis model
│   ├── apps.py                 # App configuration
│   ├── models.py               # CodeAnalysis database model
│   ├── urls.py                 # App routing and API endpoint mapping
│   ├── views.py                # Auth, page rendering, history, profile & API views
│   └── ai_service.py           # Google Gemini AI SDK integration
│
├── templates/                  # Django HTML Templates
│   ├── base.html               # Master layout wrapper
│   ├── index.html              # Landing page
│   ├── login.html              # Sign-in page
│   ├── register.html           # Account creation page
│   ├── dashboard.html          # User metrics & statistics dashboard
│   ├── explainer.html          # Code Explainer workspace
│   ├── history.html            # SQLite analysis history log
│   └── profile.html            # User profile management
│
└── static/                     # Static Assets
    ├── css/
    │   └── style.css           # Dark theme developer UI stylesheet
    └── js/
        └── script.js           # JavaScript frontend logic & Fetch API layer
```

---

## 🚀 Setup & Installation Instructions (Windows)

### Step 1: Clone or Open Project
Open PowerShell or Command Prompt in the project folder:
```cmd
cd "c:\Users\akhil\OneDrive\Desktop\AI Code Explainer"
```

### Step 2: Create & Activate Virtual Environment
```cmd
python -m venv venv
venv\Scripts\activate
```

### Step 3: Install Dependencies
```cmd
pip install -r requirements.txt
```

### Step 4: Configure Environment Variables (`.env`)
Create or edit the `.env` file in the root directory:
```env
# Google Gemini API Key
GEMINI_API_KEY=YOUR_GEMINI_API_KEY_HERE

# Django Secret Key
SECRET_KEY=django-insecure-ai-code-explainer-key-2026-secret

# Debug Mode
DEBUG=True
```
*(Note: Get a free Gemini API key from [Google AI Studio](https://aistudio.google.com/)).*

### Step 5: Run Database Migrations
```cmd
python manage.py makemigrations
python manage.py migrate
```

### Step 6: Create Admin Superuser (Optional)
```cmd
python manage.py createsuperuser
```

### Step 7: Start Django Server
```cmd
python manage.py runserver
```

Open your browser and navigate to:
👉 **[http://127.0.0.1:8000/](http://127.0.0.1:8000/)**

---

## ✨ Features & Capabilities

1. **Django Authentication**:
   - Built-in Django `User` model authentication with full validation.
   - Login, registration, session management, and logout.
   - Protected routes (`@login_required`) for Dashboard, Explainer, History, and Profile.

2. **Code Explainer Workspace**:
   - Multi-language dropdown (`Python`, `JavaScript`, `Java`, `C`, `C++`, `C#`, `PHP`, `Go`, `Other`).
   - Line-numbered editor with character/line counter and sample code loader.
   - 4 AI Actions:
     - **Explain Code**: High-level summary, beginner breakdown, and line-by-line explanation.
     - **Find Errors**: Catch syntax, logic, and runtime issues.
     - **Fix Code**: Corrected code snippet with copy-to-clipboard functionality.
     - **Optimize Code**: Refactored implementation with time and space complexity ratings (`O(n)`, `O(1)`).

3. **SQLite Database History**:
   - Automatically saves every analysis to SQLite attached to the logged-in user.
   - View history detail modal without re-querying the AI API.
   - Secure deletion endpoint with user ownership checks.

4. **Dashboard & Profile**:
   - Real-time database metrics: Total Analyses, Explanations, Error Checks, Fixes, and Top Language.
   - Editable user profile settings.

---

## 🔒 Security Features

* **CSRF Protection**: All `POST` Fetch API calls send Django's `X-CSRFToken` header.
* **Server-side API Key**: The Gemini API key is loaded strictly in `analyzer/ai_service.py` via environment variables and never exposed to the client.
* **No Arbitrary Code Execution**: Code is analyzed textually by Gemini AI and never executed on the host server.

## Future Improvements
- Improve UI responsiveness.
- Enhance error handling.
- Optimize Gemini API responses.
- Add more code explanation examples.