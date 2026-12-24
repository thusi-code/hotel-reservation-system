function authConfig(env) {
  const {
    JWT_SECRET: secret,
    FRONTEND_ORIGIN: origin,
    NODE_ENV: mode
  } = env;

  if (!["development", "test", "production"].includes(mode))
    throw Error("Invalid NODE_ENV");

  if (!/^[a-f0-9]{64}$/i.test(secret || "") || new Set(secret).size < 10) {
    throw Error("JWT_SECRET must be 32 random bytes encoded as hex");
  }

  const secure = mode === "production";

  if (
    !URL.canParse(origin) ||
    new URL(origin).origin !== origin ||
    !/^https?:\/\//.test(origin) ||
    (secure && !origin.startsWith("https://"))
  ) {
    throw Error("Invalid FRONTEND_ORIGIN");
  }

  return {
    secret,
    origin,
    cookie: {
      httpOnly: true,
      sameSite: "strict",
      path: "/api",
      secure
    }
  };
}

module.exports = authConfig;