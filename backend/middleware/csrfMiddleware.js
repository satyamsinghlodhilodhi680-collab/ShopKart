const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

function getAllowedOrigins() {
  const configuredOrigins = process.env.FRONTEND_ORIGINS || "http://localhost:5173";
  return new Set(
    configuredOrigins
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean)
  );
}

function csrfProtection(req, res, next) {
  if (SAFE_METHODS.has(req.method) || !req.path.startsWith("/api/")) {
    return next();
  }

  const origin = req.get("origin");
  const allowedOrigins = getAllowedOrigins();

  if (origin && allowedOrigins.has(origin)) {
    return next();
  }

  if (!origin && !req.cookies?.token) {
    return next();
  }

  return res.status(403).json({
    success: false,
    message: "Request origin was not authorized.",
  });
}

module.exports = { csrfProtection, getAllowedOrigins };
