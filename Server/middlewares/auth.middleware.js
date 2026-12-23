import jwt from "jsonwebtoken";
import { JWT_SECRET } from "../config/env.js";
import pool from "../postgre_database/database.js";
import { createAppError } from "./app.error.js";
// Middleware to verify JWT token and extract user data
export const verifyToken = (req, res, next) => {
    try {
        const token = req.cookies.token;
        
        if (!token) {
            return next(createAppError("No token provided", 401));
        }

        const decoded = jwt.verify(token, JWT_SECRET);
        
        if (!decoded) {
            return next(createAppError("Invalid token", 401));
        }
        
        // Attach decoded token data to request object
        req.user = {
            userId: decoded.userId,
            userName: decoded.userName,
            authorizationLevel: decoded.authorizationLevel,
            organizationID: decoded.organizationID
        };

        // Validate required fields
        if (!req.user.userId || req.user.authorizationLevel === undefined || !req.user.organizationID) {
            return next(createAppError("Invalid token data", 400));
        }
        next();
    } catch (error) {
        return next(error);
    }
};

//Middleware to verify token AND require superUser authorization (level 3)
export const requireSuperUser = (req, res, next) => {
    verifyToken(req, res, () => {
        if (req.user.authorizationLevel !== 3) {
            return next(createAppError("Authorization failed. Admin access required", 403));
        }
        next();
    });
};

// Middleware to verify token AND require admin authorization (level 2)
export const requireAdmin = (req, res, next) => {
    verifyToken(req, res, () => {
        if (req.user.authorizationLevel < 2) {
            return next(createAppError("Authorization failed. Admin access required", 403));
        }
        next();
    });
};

// Middleware to verify token AND require user authorization (level 1)
export const requireUser = (req, res, next) => {
    verifyToken(req, res, () => {
        if (req.user.authorizationLevel !== 1) {
            return next(createAppError("Authorization failed. Admin access required", 403));
        }
        next();
    });
};

// Middleware to verify token AND require temp user authorization (level 0)
export const requireTempUser = (req, res, next) => {
    verifyToken(req, res, () => {
        if (req.user.authorizationLevel > 0) {
            return next(createAppError("Authorization failed", 403));
        }
        next();
    });
};

export const requireOwnEvent = async (req, res, next) => {
    const eventID = req.params.eventID;
    const organizationID = req.user?.organizationID;

    if (!eventID || !organizationID) {
        return next(createAppError("Missing event or organization", 400));
    }

    try {
        const result = await pool.query(
            `SELECT 1 FROM events
             WHERE event_id = $1 AND organization_id = $2`,
            [eventID, organizationID]
        );

        if (result.rowCount === 0) {
            return next(createAppError("Event not found", 404));
        }

        next();
    } catch (error) {
        next(error);
    }
};

export const requireUserInEvent = async (req, res, next) => {
    const eventID = req.params.eventID;
    const userID = req.user?.userId;

    if (!eventID || !userID) {
        return next(createAppError("Missing event or organization", 400));
    }

    try {
        const result = await pool.query(
            `SELECT 1 FROM users_in_events
             WHERE event_id = $1 AND user_id = $2`,
            [eventID, userID]
        );

        if (result.rowCount === 0) {
            return next(createAppError("User is not assigned to this event", 404));
        }

        next();
    } catch (error) {
        next(error);
    }
}

export const requireSlotInEvent = async (req, res, next) => {
    const eventID = req.params.eventID;
    const slotID = req.params.slotID;

    if (!eventID || !slotID) {
        return next(createAppError("Missing event or slot", 400));
    }

    try {
        const result = await pool.query(
            `SELECT 1 FROM slots
             WHERE event_id = $1 AND slot_id = $2`,
            [eventID, slotID]
        );

        if (result.rowCount === 0) {
            return next(createAppError("Slot not found", 404));
        }

        next();
    } catch (error) {
        next(error);
    }
}

export const requireModuleInSlot = async (req, res, next) => {
    const slotID = req.params.slotID;
    const moduleID = req.params.moduleID;

    if (!slotID || !moduleID) {
        return next(createAppError("Missing slot or module", 400));
    }

    try {
        const result = await pool.query(
            `SELECT 1 FROM modules
             WHERE slot_id = $1 AND module_id = $2`,
            [slotID, moduleID]
        );

        if (result.rowCount === 0) {
            return next(createAppError("Module not found", 404));
        }

        next();
    } catch (error) {
        next(error);
    }
}

export const requireOwnOrganization = async (req, res, next) => {
    const organizationID = req.params.organizationID;
    const userOrganizationID = req.user?.organizationID;

    if (!organizationID || !userOrganizationID) {
        return next(createAppError("Missing organization", 400));
    }

    if (req.user.authorizationLevel === 3) {
        return next();
    }

    try {
        const result = await pool.query(
            `SELECT 1 FROM organizations
             WHERE organization_id = $1 AND organization_id = $2`,
            [organizationID, userOrganizationID]
        );

        if (result.rowCount === 0) {
            return next(createAppError("Organization not found", 404));
        }
        next();
    } catch (error) {
        next(error);
    }
};

export const requireEventUnlocked = async (req, res, next) => {
    const eventID = req.params.eventID;
    if (!eventID) {
        return next(createAppError("Missing eventID", 400));
    }
    try {
        const result = await pool.query(
            `SELECT is_locked FROM events
             WHERE event_id = $1`,
            [eventID]
        );

        if (result.rowCount === 0) {
            return next(createAppError("Event not found", 404));
        }
        if (result.rows[0].is_locked) {
            return next(createAppError("Event is locked", 400));
        }
        next();
    } catch (error) {
        next(error);
    }
};


