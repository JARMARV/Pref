import { config } from 'dotenv';

config({ path: `.env.${process.env.NODE_ENV || 'development'}.local` });

export const {
    NODE_ENV,
    PGHOST,
    PGPORT,
    PGUSER,
    PGPASSWORD,
    PGDATABASE,
    JWT_SECRET,
    JWT_EXPIRES_IN,
    TEMP_USER_DELETION_INTERVAL,
    PREFERENCE_RANGE,
    ADMIN_NAME, 
    ADMIN_PASSWORD
} = process.env;

export const PORT = process.env.PORT || 5600;

export const ALLOWED_ORIGINS = process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(",").map(origin => origin.trim())
    : [];

const requiredVariables = [
    "NODE_ENV",
    "PGHOST",
    "PGPORT",
    "PGUSER",
    "PGPASSWORD",
    "PGDATABASE",
    "JWT_SECRET",
    "JWT_EXPIRES_IN",
    "ALLOWED_ORIGINS",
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
if (!JWT_SECRET||JWT_SECRET.length < 32) {
    throw new Error("Warning: JWT_SECRET should be at least 32 characters long for security reasons.");
}