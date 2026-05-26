# Camuty AI Tool

An automated data-entry microservice that parses psychometric exams and their explanations from images and outputs a strict JSON schema mapped perfectly to the Camuty app structure.

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Create a `.env` file based on your configuration:
   ```env
   FIREBASE_PROJECT_ID=your-project-id
   FIREBASE_SERVICE_ACCOUNT_KEY_PATH=./serviceAccountKey.json
   OPENAI_API_KEY=your-openai-api-key
   ```
3. Place your Firebase Service Account JSON file in the root directory as `serviceAccountKey.json`.

## Run Server

```bash
npx ts-node index.ts
```

The Express server will listen on port 3000.

## API Endpoints

### POST `/api/parse-questions`

Accepts a `multipart/form-data` request with:
- `questionsFile`: Image containing the questions.
- `explanationsFile`: Image containing the explanations.
- `subject`: Text metadata.
- `topic`: Text metadata.
- `difficulty`: Text metadata.

Returns a parsed array of questions mapped with their explanations, ready to be reviewed and inserted into Firestore.
