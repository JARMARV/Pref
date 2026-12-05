// Wraps async route handlers to catch errors and pass them to error middleware
export const asyncHandler = (fn) => (req, res, next) => {
    Promise.resolve()
        .then(() => fn(req, res, next))
        .catch(next);
};
