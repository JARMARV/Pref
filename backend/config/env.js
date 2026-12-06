import { config } from 'dotenv';

config({ path: `.env.${process.env.NODE_ENV || 'development'}.local` });

export const {
    PORT,
    NODE_ENV,
    PGHOST,
    PGPORT,
    PGUSER,
    PGPASSWORD,
    PGDATABASE,
    JWT_SECRET,
    JWT_EXPIRES_IN,
    ORIGIN,
    TEMP_USER_DELETION_INTERVAL,
    PREFERENCE_RANGE,
    ADMIN_NAME, 
    ADMIN_PASSWORD
} = process.env;

const requiredVariables = [
    "PORT",
    "NODE_ENV",
    "PGHOST",
    "PGPORT",
    "PGUSER",
    "PGPASSWORD",
    "PGDATABASE",
    "JWT_SECRET",
    "JWT_EXPIRES_IN",
    "ORIGIN",
    "TEMP_USER_DELETION_INTERVAL",
    "PREFERENCE_RANGE",
    "ADMIN_NAME", 
    "ADMIN_PASSWORD",

];

for (const key of requiredVariables) {
    if (!process.env[key]) {
        throw new Error(`Warning: ${key} is not defined in the environment variables.`);
    }
}
if (JWT_SECRET.length < 32) {
    throw new Error("Warning: JWT_SECRET should be at least 32 characters long for security reasons.");
}