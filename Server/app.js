
import express from 'express';

import { PORT , ALLOWED_ORIGINS} from './config/env.js';

import eventRouter from './routes/event.routes.js';
import userRouter from './routes/user.routes.js';
import authRouter from './routes/auth.routes.js';
import organizationRouter from './routes/organization.routes.js';
import errorMiddleware from './middlewares/error.middleware.js';
import { createAppError } from './middlewares/app.error.js';
import cookieParser from 'cookie-parser';
import cors from "cors";
import path from "path"
import pool from './postgre_database/database.js';

import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

app.use(express.json());
app.use(cookieParser());
app.use(express.urlencoded({ extended: false }));

app.use(cors({
    origin: (origin, callback) => {
        if (!origin || ALLOWED_ORIGINS.includes(origin)) {
            return callback(null, true);
        }

        return callback(new Error("Not allowed by CORS"));
    },
    credentials: true
}));

app.get('/.well-known/appspecific/com.chrome.devtools.json', (req, res) => {
    res.status(204).end();
});

const authenticatedPages = new Set([
    "/tempToUser.html",
    "/user.html",
    "/admin.html",
    "/superUser.html"
]);

app.use((req, res, next) => {
    if (req.method === "GET" && authenticatedPages.has(req.path) && !req.cookies.token) {
        return res.redirect("/index.html");
    }
    next();
});

app.use(express.static(path.join(__dirname, "public")));

app.use('/api/v1/auth', authRouter);
app.use('/api/v1/users', userRouter);
app.use('/api/v1/events', eventRouter);
app.use('/api/v1/organization', organizationRouter);

app.use((req, res, next) => {
    console.warn("Unmatched request:", req.method, req.path);
    next(createAppError("Not found", 404));
});

// Error handling middleware (must be last)
app.use(errorMiddleware);

setInterval(async () => {
    try{
        const result = await pool.query(`
            DELETE FROM users
            WHERE authorization_level = -1
            AND expires_at <= NOW()
            RETURNING user_id;
        `)
        console.log(`Deleted ${result.rowCount} expired users`)

    }catch(error){
        console.warn("Failed to delete expired users:",error);
    }
}, 1000 * 60 * 60 * 24);

app.listen(PORT,"0.0.0.0",() => {
    console.log (`running on port ${ PORT } ?`);
});

export default app;
