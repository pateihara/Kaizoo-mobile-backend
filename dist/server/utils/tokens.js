import jwt from "jsonwebtoken";
import crypto from "crypto";
const ACCESS_SECRET = (process.env.JWT_ACCESS_SECRET ?? "");
// string | number (ex.: "15m")
const ACCESS_TTL = process.env.ACCESS_TOKEN_TTL ?? "15m";
export function signAccessToken(user) {
    const payload = { sub: user.id, email: user.email };
    const opts = { expiresIn: ACCESS_TTL };
    return jwt.sign(payload, ACCESS_SECRET, opts);
}
// refresh opaco (random); guardamos SÓ o hash no banco
export function newRefreshTokenRaw() {
    return crypto.randomBytes(48).toString("hex");
}
export function hashToken(t) {
    return crypto.createHash("sha256").update(t).digest("hex");
}
