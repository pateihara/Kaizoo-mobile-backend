import jwt from "jsonwebtoken";
const ACCESS_TOKEN_SECRET = process.env.ACCESS_TOKEN_SECRET;
export function requireAuth(req, res, next) {
    const hdr = req.headers.authorization || "";
    const [, token] = hdr.split(" "); // "Bearer <token>"
    if (!token)
        return res.status(401).json({ error: "missing_token" });
    try {
        const payload = jwt.verify(token, ACCESS_TOKEN_SECRET, { algorithms: ["HS256"] });
        if (!payload?.sub)
            return res.status(401).json({ error: "invalid_token" });
        req.userId = String(payload.sub);
        next();
    }
    catch (err) {
        return res.status(401).json({ error: "invalid_token" });
    }
}
