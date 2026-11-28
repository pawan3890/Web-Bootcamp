import jwt from "jsonwebtoken";

export default function auth(req, res, next) {
  const [type, token] = (req.headers.authorization ?? "").split(" ");

  if (type !== "Bearer" || !token) {
    return res.status(401).json({ message: "Please log in" });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
    req.userId = payload.userId;
  } catch {
    return res.status(401).json({ message: "Invalid or expired token" });
  }

  next();
}
