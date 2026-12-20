# ResumeIQ – Smart Resume Analyzer

An intelligent resume analysis platform that helps job seekers evaluate their resumes against target roles, identify missing skills, and improve their chances of getting shortlisted.

ResumeIQ extracts information from uploaded resumes, analyzes skill coverage, calculates role-match scores, and provides actionable suggestions to improve resume quality.

##  Features

- **Resume Upload:** Upload resumes in PDF, DOCX, or TXT format.
- **Resume Parsing:** Extract relevant information, skills, education, and experience.
- **Role-Based Analysis:** Select a target role and evaluate your resume against its required skills.
- **Match Score:** Calculate a role-match score based on keyword and skill overlap.
- **Job Description Matching:** Optionally paste a job description to identify matched and missing skills.
- **Skill Gap Analysis:** Identify skills present in your resume and skills that need improvement.
- **AI-Powered Feedback:** Get suggestions to improve resume wording and presentation.
- **Resume Statistics:** View word count, character count, detected sections, and frequently used keywords.
- **Analysis History:** Store and revisit previous resume analysis results.

## 🛠️ Tech Stack

### Frontend
- React.js
- JavaScript
- CSS

### Backend
- Node.js
- Express.js
- REST API

### Database
- MongoDB
- Mongoose

### Resume Processing
- Multer
- PDF parsing
- DOCX text extraction

### AI Integration
- Anthropic API for AI-powered resume feedback

### Deployment
- Vercel – Frontend
- Render – Backend
- MongoDB Atlas – Database

##  Project Structure

```text
smart-resume-analyzer/
│
├── backend/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── services/
│   ├── test/
│   ├── utils/
│   ├── .env.example
│   ├── package.json
│   └── server.js
│
└── frontend/
    ├── public/
    ├── src/
    │   ├── components/
    │   ├── pages/
    │   ├── utils/
    │   └── App.js
    ├── package.json
    └── README.md
```

## ⚙️ Getting Started

Follow these instructions to run ResumeIQ locally.

### 1. Clone the Repository

```bash
git clone https://github.com/ChitrangiS/smart-resume-analyzer.git

cd smart-resume-analyzer/smart-resume-analyzer
```

### 2. Backend Setup

Navigate to the backend directory:

```bash
cd backend
npm install
```

Create a `.env` file using `.env.example` as a reference.

Configure the environment variables:

```env
PORT=5000
MONGO_URI=mongodb://localhost:27017/smart_resume_analyzer
CLIENT_URL=http://localhost:3000

ANTHROPIC_API_KEY=your_api_key_here
```

Start the backend:

```bash
npm start
```

The backend will run at:

```text
http://localhost:5000
```

### 3. Frontend Setup

Open another terminal:

```bash
cd frontend
npm install
```

Create a `.env` file in the frontend directory:

```env
REACT_APP_API_URL=http://localhost:5000/api
```

Start the frontend:

```bash
npm start
```

The application will be available at:

```text
http://localhost:3000
```

##  Deployment

ResumeIQ is deployed using the following services:

| Component | Platform |
|---|---|
| Frontend | Vercel |
| Backend | Render |
| Database | MongoDB Atlas |

### Frontend Environment Variable

Configure this in Vercel:

```env
REACT_APP_API_URL=https://your-backend-url.onrender.com/api
```

### Backend Environment Variables

Configure these in Render:

```env
PORT=5000
MONGO_URI=your_mongodb_atlas_connection_string
CLIENT_URL=https://your-frontend-domain.vercel.app
ANTHROPIC_API_KEY=your_api_key_here
```

Keep all API keys and database credentials private. Never commit actual `.env` files to GitHub.

##  Privacy

- Uploaded resume files are processed in memory and are not permanently stored.
- Analysis results are stored in the database.
- Email addresses and phone numbers are removed before text is sent to the AI service.

##  Future Improvements

- More advanced resume scoring and recommendations.
- Support for additional job roles and industries.
- Improved resume formatting analysis.
- Personalized recommendations based on job descriptions.
- Enhanced analytics and resume comparison.

##  Author

**Chitrangi Samal**

GitHub: [@ChitrangiS](https://github.com/ChitrangiS)

---

⭐ If you find ResumeIQ useful, consider giving this repository a star!
