import express from 'express';
import cors from 'cors';
import multer from 'multer';
import * as dotenv from 'dotenv';
import * as admin from 'firebase-admin';
import * as path from 'path';
import { extractExamData } from './visionService';

dotenv.config();

const serviceAccountPath = process.env.FIREBASE_SERVICE_ACCOUNT_KEY_PATH;
const projectId = process.env.FIREBASE_PROJECT_ID;

if (!serviceAccountPath) {
    console.error('❌ Missing FIREBASE_SERVICE_ACCOUNT_KEY_PATH in .env');
    process.exit(1);
}

const absoluteKeyPath = path.resolve(process.cwd(), serviceAccountPath);

try {
    const serviceAccount = require(absoluteKeyPath);
    admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
        projectId: projectId
    });
    console.log('Firebase Admin initialized successfully.');
} catch (error) {
    console.error('❌ Failed to initialize Firebase Admin SDK. Please check your service account file path and contents.');
    console.error(error);
    process.exit(1);
}

export const db = admin.firestore();

const app = express();
app.use(cors());
app.use(express.json());

const upload = multer({ dest: 'uploads/' });

app.post('/api/parse-questions', upload.fields([
    { name: 'questionsFile', maxCount: 1 },
    { name: 'explanationsFile', maxCount: 1 }
]), async (req, res): Promise<any> => {
    try {
        const files = req.files as { [fieldname: string]: Express.Multer.File[] };
        const questionsFile = files?.questionsFile?.[0];
        const explanationsFile = files?.explanationsFile?.[0];
        
        const { subject, topic, difficulty } = req.body;

        if (!questionsFile || !explanationsFile) {
            return res.status(400).json({ error: 'Both questionsFile and explanationsFile must be uploaded.' });
        }
        if (!subject || !topic || !difficulty) {
            return res.status(400).json({ error: 'Missing metadata (subject, topic, difficulty).' });
        }

        const questions = await extractExamData(questionsFile.path, explanationsFile.path, { subject, topic, difficulty });
        
        return res.json(questions);
    } catch (error: any) {
        console.error('Error parsing questions:', error);
        return res.status(500).json({ error: error.message || 'Internal Server Error' });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Server listening on port ${PORT}`);
});
