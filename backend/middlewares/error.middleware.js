const errorMiddleware = (err, req, res, next) => {
    if (res.headersSent) {
        return next(err);
    }

    console.error("Error:", {
        message: err.message,
        code: err.code,
        name: err.name,
        stack: err.stack
    });

    let statusCode = 500;
    let message = "Internal Server Error";

    // JWT / Authentication Errors
    if (err.name === "JsonWebTokenError" ||
        err.name === "TokenExpiredError") {
        statusCode = 401;
        message = "Authentication failed. Please log in again.";
    }

    // PostgreSQL Errors
    else if (err.code === "23505") {
        statusCode = 409;
        message = "A record with this information already exists.";
    } else if (["23503", "23502", "22P02"].includes(err.code)) {
        statusCode = 400;
        message = "Invalid data provided.";
    }

    // Database configuration errors
    else if (["42P01", "42703"].includes(err.code)) {
        statusCode = 500;
        message = "Internal Server Error";
    }

    // Timeout Errors
    else if (["ECONNREFUSED", "ETIMEDOUT"].includes(err.code)) {
        statusCode = 503;
        message = "Service temporarily unavailable.";
    }

    // Explicit application errors
    else if (err.isOperational === true) {
        statusCode = err.statusCode || 400;
        message = err.message;
    } else if (Number.isInteger(err.status) && err.status >= 400 && err.status < 500) {
        statusCode = err.status;
        message = "Invalid request.";
    }

    // Development response
    if (process.env.NODE_ENV === "development") {
        return res.status(statusCode).json({
            success: false,
            message,
            details: err.message,
            stack: err.stack
        });
    }

    // Production response
    return res.status(statusCode).json({
        success: false,
        message: "YOU SHALL NOT PASS!"
    });
};

export default errorMiddleware;