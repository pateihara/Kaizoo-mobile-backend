import { verifyAccess } from "../utils/jwt.js";
export function requireAuth(req, res, next) {
    const hdr = req.headers.authorization || "";
    const [, token] = hdr.split(" "); // "Bearer <token>"
    if (!token)
        return res.status(401).json({ error: "missing_token" });
    try {
        const { sub } = verifyAccess(token);
        req.userId = sub;
        next();
    }
    catch {
        return res.status(401).json({ error: "invalid_token" });
    }
}
