
import jwt from "jsonwebtoken";
import { timingSafeEqual } from "crypto";

const safeCompare = (provided, expected) => {
  if (typeof provided !== "string" || typeof expected !== "string") {
    return false;
  }

  const providedBuffer = Buffer.from(provided);
  const expectedBuffer = Buffer.from(expected);

  if (providedBuffer.length !== expectedBuffer.length) {
    return false;
  }

  return timingSafeEqual(providedBuffer, expectedBuffer);
};

export const loginOrganizer = (req, res) => {
  try {
    const { username, password } = req.body;

    const configuredUsername = process.env.ORGANIZER_USERNAME;
    const configuredPassword = process.env.ORGANIZER_PASSWORD;
    const jwtSecret = process.env.JWT_SECRET;

    if (!configuredUsername || !configuredPassword || !jwtSecret) {
      console.error("Organizer authentication environment is incomplete.");

      return res.status(500).json({
        success: false,
        message: "Organizer authentication is not configured.",
      });
    }

    const validUsername = safeCompare(username, configuredUsername);
    const validPassword = safeCompare(password, configuredPassword);

    if (!validUsername || !validPassword) {
      return res.status(401).json({
        success: false,
        message: "Invalid username or password.",
      });
    }

    const token = jwt.sign(
      {
        role: "ORGANIZER",
        username: configuredUsername,
      },
      jwtSecret,
      { expiresIn: "8h" }
    );

    return res.status(200).json({
      success: true,
      message: "Organizer login successful.",
      token,
      organizer: {
        username: configuredUsername,
        role: "ORGANIZER",
      },
    });
  } catch (error) {
    console.error("Organizer login error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to complete organizer login.",
    });
  }
};

export const organizerAuthMiddleware = (req, res, next) => {
  try {
    const authorization = req.headers.authorization;

    if (!authorization?.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Organizer authentication required.",
      });
    }

    const token = authorization.split(" ")[1];

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (
      decoded.role !== "ORGANIZER" ||
      decoded.username !== process.env.ORGANIZER_USERNAME
    ) {
      return res.status(403).json({
        success: false,
        message: "Organizer access denied.",
      });
    }

    req.organizer = {
      username: decoded.username,
      role: decoded.role,
    };

    next();
  } catch {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired organizer session.",
    });
  }
};
